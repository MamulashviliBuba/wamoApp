const recoverable='s.owner=$1 AND s.expires_at>statement_timestamp()'
const visible=`s.expires_at IS NULL AND (s.owner=$1 OR s.audience='public' OR (s.audience='pair' AND EXISTS(
 SELECT 1 FROM wamo.members m JOIN wamo.members a USING(pair)
 WHERE m.owner=$1 AND a.owner=s.owner AND m.pair=s.pair)))`
const replyLikes='(SELECT count(*)::int FROM wamo.reply_likes l WHERE l.reply=c.id)'
const fields=`s.id,
 (SELECT NULLIF(trim(p.data->>'name'),'') FROM wamo.profiles p WHERE p.owner=s.owner AND p.is_public AND s.audience='public') AS author_name,
 EXISTS(SELECT 1 FROM wamo.profiles p WHERE p.owner=s.owner AND p.is_public AND s.audience='public' AND octet_length(p.avatar)>0) AS author_has_photo,
 EXISTS(SELECT 1 FROM wamo.story_saves WHERE owner=$1 AND story=s.id) AS saved,
 EXISTS(SELECT 1 FROM wamo.story_follows WHERE owner=$1 AND author=s.owner) AS following,
 (SELECT d.name FROM wamo.directory d WHERE d.id=s.venue_id) AS venue_name,
 (SELECT d.id FROM wamo.directory d WHERE d.id=s.venue_id) AS venue_id,s.created,s.audience,s.body,s.photo IS NOT NULL AS photo,s.owner=$1 AS mine,
 (SELECT count(*)::int FROM wamo.reactions WHERE story=s.id) AS likes,
 EXISTS(SELECT 1 FROM wamo.reactions WHERE story=s.id AND owner=$1) AS liked,
 (SELECT count(*)::int FROM wamo.replies WHERE story=s.id) AS comments,
 (SELECT json_build_object('id',c.id,'body',c.body,'likes',${replyLikes})
  FROM wamo.replies c WHERE c.story=s.id
  ORDER BY ${replyLikes} DESC,c.created DESC,c.id LIMIT 1) AS top_reply`
const purgeExpired=db=>db.query('DELETE FROM wamo.stories WHERE expires_at<=statement_timestamp()')
exports.purgeExpired=purgeExpired
exports.routes=(api,db,fail,user,guard)=>api.register(async a=>{
 let timer
 a.addHook('onListen',async()=>{
  const sweep=()=>purgeExpired(db).catch(err=>a.log.error(err,'Story expiry failed'))
  timer=setInterval(sweep,60000)
  timer.unref()
  await sweep()
 })
 a.addHook('onClose',async()=>clearInterval(timer))
 a.addHook('preHandler',async(req,res)=>{
  if(req.method!=='GET')guard(req)
  req.viewer=(await user(req,res))?.id
  if(!req.viewer)fail(401,'ავტორიზაცია აუცილებელია')
 })
 const rows=async(q,...values)=>(await db.query(q,values)).rows
 function str(value,n){
  if(typeof value!=='string'||!value.trim()||value.length>n)fail(400,'შეამოწმე ველები')
  return value.trim()
 }
 const ok=result=>result[0]||fail(404,'ჩანაწერი მიუწვდომელია')
 async function list(r){
  const {view,q='',offset=0}=r.query
  const nearby=r.method==='POST'
  const ids=nearby?r.body?.venues:[]
  if(!Array.isArray(ids)||ids.length>500||ids.some(id=>typeof id!=='string'||!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)))fail(400,'Invalid venues')
  const mode=nearby?'nearby':view||'public'
  return rows(`WITH feed AS (SELECT ${fields},s.expires_at FROM wamo.stories s
   WHERE ((${visible}) OR ($2='archive' AND ${recoverable}))
   AND (CASE $2 WHEN 'archive' THEN s.owner=$1 WHEN 'pair' THEN s.audience='pair' AND s.pair=(SELECT pair FROM wamo.members WHERE owner=$1) ELSE s.audience='public' END)
   AND ($2<>'nearby' OR s.venue_id=ANY($5::uuid[])))
   SELECT feed.*,
    (SELECT json_agg(preview ORDER BY preview.likes DESC,preview.created DESC,preview.id)
     FROM (SELECT c.id,c.body,c.created,c.owner=$1 AS mine,${replyLikes} AS likes,
       CASE WHEN p.is_public OR c.owner=$1 THEN p.data->>'name' END AS name,
       coalesce((p.is_public OR c.owner=$1) AND octet_length(p.avatar)>0,false) AS photo
      FROM wamo.replies c LEFT JOIN wamo.profiles p ON p.owner=c.owner
      WHERE c.story=feed.id ORDER BY likes DESC,c.created DESC,c.id LIMIT 4) preview) AS preview_replies
    FROM feed WHERE ($2<>'saved' OR saved) AND ($2<>'following' OR following)
   AND ($2<>'nearby' OR venue_id IS NOT NULL)
   AND strpos(lower(body||' '||coalesce(venue_name,'')),lower($3))>0
   ORDER BY CASE WHEN $2='archive' THEN expires_at END DESC NULLS LAST,
    CASE WHEN $2='nearby' THEN array_position($5::uuid[],venue_id) END,
    CASE WHEN $2='popular' THEN likes END DESC,
    CASE WHEN $2='all' THEN greatest(created,(SELECT max(created) FROM wamo.replies WHERE story=feed.id)) END DESC,
    created DESC,id LIMIT 13 OFFSET $4`,r.viewer,mode,String(q).slice(0,150),Math.max(0,Number(offset)|0),ids)
 }
 a.get('/stories',list)
 a.get('/calendar/memories/:day',async r=>{
  const {day}=r.params
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||day.startsWith('0000')||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)fail(400,'Invalid day')
  return rows(`SELECT s.id,s.body,s.photo IS NOT NULL AS photo FROM wamo.stories s
   WHERE ${visible} AND (s.owner=$1 OR s.audience='pair')
   AND s.created >= ($2::date::timestamp AT TIME ZONE 'Asia/Tbilisi')
   AND s.created < (($2::date+1)::timestamp AT TIME ZONE 'Asia/Tbilisi')
   ORDER BY s.created,s.id`,r.viewer,day)
 })
 a.post('/stories/nearby',list)
 for(const kind of ['save','follow']){
  const follow=kind==='follow',table=follow?'story_follows':'story_saves',column=follow?'author':'story'
  a.post('/stories/:id/'+kind,async r=>{
   if(r.body?.viewer!==undefined&&r.body.viewer!==r.viewer)fail(403,'Account changed')
   if(typeof r.body?.active!=='boolean')fail(400,'Invalid selection')
   const target=ok(await rows(`SELECT ${follow?'owner':'id'} AS key FROM wamo.stories WHERE id=$1 AND audience='public'`,r.params.id))
   if(follow&&target.key===r.viewer)fail(400,'Cannot follow yourself')
   await rows(r.body.active?`INSERT INTO wamo.${table}(owner,${column}) VALUES($1,$2) ON CONFLICT DO NOTHING`:`DELETE FROM wamo.${table} WHERE owner=$1 AND ${column}=$2`,r.viewer,target.key)
   return {active:r.body.active}
  })
 }
 a.get('/stories/:id',async r=>{
  const post=ok(await rows(`SELECT ${fields} FROM wamo.stories s WHERE ${visible} AND s.id=$2`,r.viewer,r.params.id))
  if(!post.mine&&post.audience==='public'){
   const [profile]=await rows(`SELECT p.avatar FROM wamo.profiles p JOIN wamo.stories s ON p.owner=s.owner
    WHERE s.id=$1 AND s.audience='public' AND p.is_public`,post.id)
   if(profile?.avatar?.length)post.author_photo='data:image/jpeg;base64,'+profile.avatar.toString('base64')
  }
  post.replies=await rows(`SELECT c.id,c.body,c.created,c.owner=$1 AS mine,c.owner=s.owner AS author,
   CASE WHEN p.is_public OR c.owner=$1 THEN p.data->>'name' END AS name,
   coalesce((p.is_public OR c.owner=$1) AND octet_length(p.avatar)>0,false) AS photo,
   ${replyLikes} AS likes,EXISTS(SELECT 1 FROM wamo.reply_likes l WHERE l.reply=c.id AND l.owner=$1) AS liked
   FROM wamo.replies c JOIN wamo.stories s ON s.id=c.story LEFT JOIN wamo.profiles p ON p.owner=c.owner WHERE ${visible} AND s.id=$2 ORDER BY likes DESC,c.created DESC,c.id LIMIT 100`,r.viewer,post.id)
  return post
 })
 a.get('/stories/:id/avatar',async(r,res)=>{
  const {avatar}=ok(await rows(`SELECT p.avatar FROM wamo.stories s JOIN wamo.profiles p ON p.owner=s.owner
   WHERE s.id=$1 AND s.audience='public' AND p.is_public AND octet_length(p.avatar)>0`,r.params.id))
  return res.type('image/jpeg').send(avatar)
 })
 a.get('/stories/:id/photo',async(r,res)=>{
  const {photo}=ok(await rows(`SELECT photo FROM wamo.stories s WHERE ((${visible}) OR (${recoverable})) AND s.id=$2 AND photo IS NOT NULL`,r.viewer,r.params.id))
  return res.type('image/jpeg').send(photo)
 })
 a.post('/stories',{bodyLimit:850000},async r=>{
  const {body,audience,photo}=r.body||{}
  if(!['private','pair','public'].includes(audience))fail(400,'აირჩიე ხილვადობა')
  if(r.body.venue_id&&!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(r.body.venue_id))fail(400,'Invalid venue')
  const image=photo?require('./photos.cjs').picture({photo},fail):null
  return ok(await rows(`INSERT INTO wamo.stories(owner,audience,body,photo,pair,venue_id)
   SELECT $1,$2,$3,$4,CASE WHEN $2='pair' THEN (SELECT pair FROM wamo.members WHERE owner=$1) END,$5
   WHERE ($5::uuid IS NULL OR EXISTS(SELECT 1 FROM wamo.directory WHERE id=$5)) AND ($2<>'pair' OR EXISTS(SELECT 1 FROM wamo.members WHERE owner=$1))
    AND (SELECT count(*) FROM wamo.stories WHERE owner=$1 AND created>now()-interval '24 hours')<20 RETURNING id`,r.viewer,audience,str(body,1500),image,r.body.venue_id||null))
 })
 a.post('/stories/:id/react',async r=>{
  const args=[r.viewer,r.params.id]
  if(r.body?.like===true)await rows(`INSERT INTO wamo.reactions SELECT id,$1 FROM wamo.stories s WHERE ${visible} AND s.id=$2 ON CONFLICT DO NOTHING`,...args)
  else await rows('DELETE FROM wamo.reactions WHERE owner=$1 AND story=$2',...args)
  return {ok:true}
 })
 a.post('/stories/:id/reply',async r=>ok(await rows(`INSERT INTO wamo.replies(owner,story,body)
  SELECT $1,s.id,$3 FROM wamo.stories s WHERE ${visible} AND s.id=$2 AND
  (SELECT count(*) FROM wamo.replies WHERE owner=$1 AND created>now()-interval '1 minute')<10 RETURNING id`,r.viewer,r.params.id,str(r.body?.body,500))))
 a.get('/replies/:id/profile',async r=>ok(await rows(`SELECT p.data->>'name' AS name,coalesce(octet_length(p.avatar)>0,false) AS photo
   FROM wamo.replies c JOIN wamo.stories s ON s.id=c.story JOIN wamo.profiles p ON p.owner=c.owner
   WHERE c.id=$2 AND ${visible} AND p.is_public`,r.viewer,r.params.id)))
 a.get('/replies/:id/avatar',async(r,res)=>{
  const {avatar}=ok(await rows(`SELECT p.avatar FROM wamo.replies c
   JOIN wamo.stories s ON s.id=c.story JOIN wamo.profiles p ON p.owner=c.owner
   WHERE c.id=$2 AND ${visible} AND (c.owner=$1 OR p.is_public) AND octet_length(p.avatar)>0`,r.viewer,r.params.id))
  return res.type('image/jpeg').send(avatar)
 })
 a.post('/replies/:id/react',async r=>{
  if(typeof r.body?.like!=='boolean')fail(400,'Invalid reaction')
  const args=[r.viewer,r.params.id]
  const allowed=`SELECT c.id FROM wamo.replies c JOIN wamo.stories s ON s.id=c.story WHERE ${visible} AND c.id=$2`
  if(r.body.like)await rows(`INSERT INTO wamo.reply_likes(reply,owner) SELECT id,$1 FROM (${allowed}) a ON CONFLICT DO NOTHING`,...args)
  else await rows(`DELETE FROM wamo.reply_likes WHERE owner=$1 AND reply IN (${allowed})`,...args)
  return ok(await rows(`SELECT ${replyLikes} AS likes,EXISTS(SELECT 1 FROM wamo.reply_likes l WHERE l.reply=c.id AND l.owner=$1) AS liked FROM (${allowed}) c`,...args))
 })
 // Private visibility also protects archived media on older readers during deployment.
 const trash=async r=>ok(await rows(`UPDATE wamo.stories SET prior_audience=audience,audience='private',
  expires_at=statement_timestamp()+interval '720 hours'
  WHERE owner=$1 AND id=$2 AND expires_at IS NULL RETURNING id,expires_at`,r.viewer,r.params.id))
 a.delete('/stories/:id',trash)
 a.post('/stories/:id/trash',trash)
 a.post('/stories/:id/restore',async r=>ok(await rows(`UPDATE wamo.stories s
  SET audience=prior_audience,prior_audience=NULL,expires_at=NULL
  WHERE ${recoverable} AND id=$2 RETURNING id`,r.viewer,r.params.id)))
 a.delete('/stories/:id/permanent',async r=>ok(await rows(`DELETE FROM wamo.stories s
  WHERE ${recoverable} AND id=$2 RETURNING id`,r.viewer,r.params.id)))
 a.delete('/replies/:id',async r=>ok(await rows('DELETE FROM wamo.replies WHERE owner=$1 AND id=$2 RETURNING id',r.viewer,r.params.id)))
 a.get('/folders',r=>rows('SELECT item,folder FROM wamo.saved_folders WHERE owner=$1',r.viewer))
 a.post('/folders',async r=>{
  const {item,folder}=r.body||{}
  if(folder==='')await rows('DELETE FROM wamo.saved_folders WHERE owner=$1 AND item=$2',r.viewer,item)
  else ok(await rows(`INSERT INTO wamo.saved_folders(owner,item,folder)
   SELECT $1,$2,$3 WHERE EXISTS(SELECT 1 FROM wamo.directory WHERE id=$2) OR EXISTS(SELECT 1 FROM wamo.public_dates WHERE id=$2)
   ON CONFLICT(owner,item) DO UPDATE SET folder=excluded.folder RETURNING item`,r.viewer,item,str(folder,60)))
  return {ok:true}
 })
 a.get('/suggestions',r=>rows('SELECT name,status FROM wamo.suggestions WHERE owner=$1 ORDER BY created DESC LIMIT 20',r.viewer))
 a.post('/suggestions',{bodyLimit:850000},async r=>ok(await rows(`INSERT INTO wamo.suggestions(owner,name,address,contact,photo) SELECT $1,$2,$3,$4,$5
  WHERE (SELECT count(*) FROM wamo.suggestions WHERE owner=$1 AND created>now()-interval '24 hours')<5 RETURNING id`,
  r.viewer,str(r.body?.name,120),str(r.body?.address,250),str(r.body?.contact,200),require('./photos.cjs').picture(r.body,fail))))
},{prefix:'/api'})
exports.admin=(a,db,fail)=>{
 a.get('/review',async()=>{
  const list=async q=>(await db.query(q)).rows
  return {suggestions:await list("SELECT id,name,address,contact,photo IS NOT NULL AS photo FROM wamo.suggestions WHERE status='pending' ORDER BY created LIMIT 100"),
   stories:await list("SELECT id,body,photo IS NOT NULL AS photo FROM wamo.stories WHERE audience='public' ORDER BY created DESC LIMIT 100"),
   replies:await list("SELECT c.id,c.body FROM wamo.replies c JOIN wamo.stories s ON c.story=s.id WHERE audience='public' ORDER BY c.created DESC LIMIT 100")}
 })
 a.get('/review/:kind/:id/photo',async(r,res)=>{
  const {kind,id}=r.params
  const sql=kind==='suggestions'?"SELECT photo FROM wamo.suggestions WHERE id=$1 AND status='pending'":"SELECT photo FROM wamo.stories WHERE id=$1 AND audience='public'"
  const photo=(await db.query(sql,[id])).rows[0]?.photo
  if(!photo)fail(404,'ფოტო მიუწვდომელია')
  return res.type('image/jpeg').send(photo)
 })
 a.post('/review',async r=>{
  const {kind,id,status}=r.body||{}
  if(kind==='suggestions'&&['approved','declined'].includes(status))await db.query("UPDATE wamo.suggestions SET status=$1 WHERE id=$2 AND status='pending'",[status,id])
  else if(kind==='stories')await db.query("DELETE FROM wamo.stories WHERE id=$1 AND audience='public'",[id])
  else if(kind==='replies')await db.query("DELETE FROM wamo.replies c USING wamo.stories s WHERE c.story=s.id AND s.audience='public' AND c.id=$1",[id])
  else fail(400,'შეამოწმე ველები')
  return {ok:true}
 })
}
