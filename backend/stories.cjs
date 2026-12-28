const visible=`(s.owner=$1 OR s.audience='public' OR (s.audience='pair' AND EXISTS(
 SELECT 1 FROM wamo.members m JOIN wamo.members a USING(pair)
 WHERE m.owner=$1 AND a.owner=s.owner AND m.pair=s.pair)))`
const fields=`s.id,
 (SELECT NULLIF(trim(p.data->>'name'),'') FROM wamo.profiles p WHERE p.owner=s.owner AND p.is_public AND s.audience='public') AS author_name,
 EXISTS(SELECT 1 FROM wamo.story_saves WHERE owner=$1 AND story=s.id) AS saved,
 EXISTS(SELECT 1 FROM wamo.story_follows WHERE owner=$1 AND author=s.owner) AS following,
 (SELECT d.name FROM wamo.directory d WHERE d.id=s.venue_id) AS venue_name,
 (SELECT d.id FROM wamo.directory d WHERE d.id=s.venue_id) AS venue_id,s.created,s.audience,s.body,s.photo IS NOT NULL AS photo,s.owner=$1 AS mine,
 (SELECT count(*)::int FROM wamo.reactions WHERE story=s.id) AS likes,
 EXISTS(SELECT 1 FROM wamo.reactions WHERE story=s.id AND owner=$1) AS liked,
 (SELECT count(*)::int FROM wamo.replies WHERE story=s.id) AS comments`
exports.routes=(api,db,fail,user,guard)=>api.register(async a=>{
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
  return rows(`WITH feed AS (SELECT ${fields} FROM wamo.stories s WHERE ${visible}
   AND (CASE $2 WHEN 'archive' THEN s.owner=$1 WHEN 'pair' THEN s.audience='pair' AND s.pair=(SELECT pair FROM wamo.members WHERE owner=$1) ELSE s.audience='public' END)
   AND ($2<>'nearby' OR s.venue_id=ANY($5::uuid[])))
   SELECT * FROM feed WHERE ($2<>'saved' OR saved) AND ($2<>'following' OR following)
   AND ($2<>'nearby' OR venue_id IS NOT NULL)
   AND strpos(lower(body||' '||coalesce(venue_name,'')),lower($3))>0
   ORDER BY CASE WHEN $2='nearby' THEN array_position($5::uuid[],venue_id) END,
    CASE WHEN $2='popular' THEN likes+comments END DESC,
    CASE WHEN $2='all' THEN greatest(created,(SELECT max(created) FROM wamo.replies WHERE story=feed.id)) END DESC,
    created DESC,id LIMIT 13 OFFSET $4`,r.viewer,mode,String(q).slice(0,150),Math.max(0,Number(offset)|0),ids)
 }
 a.get('/stories',list)
 a.post('/stories/nearby',list)
 for(const kind of ['save','follow']){
  const follow=kind==='follow',table=follow?'story_follows':'story_saves',column=follow?'author':'story'
  a.post('/stories/:id/'+kind,async r=>{
   if(typeof r.body?.active!=='boolean')fail(400,'Invalid selection')
   const target=ok(await rows(`SELECT ${follow?'owner':'id'} AS key FROM wamo.stories WHERE id=$1 AND audience='public'`,r.params.id))
   if(follow&&target.key===r.viewer)fail(400,'Cannot follow yourself')
   await rows(r.body.active?`INSERT INTO wamo.${table}(owner,${column}) VALUES($1,$2) ON CONFLICT DO NOTHING`:`DELETE FROM wamo.${table} WHERE owner=$1 AND ${column}=$2`,r.viewer,target.key)
   return {active:r.body.active}
  })
 }
 a.get('/stories/:id',async r=>{
  const post=ok(await rows(`SELECT ${fields} FROM wamo.stories s WHERE ${visible} AND s.id=$2`,r.viewer,r.params.id))
  post.replies=await rows(`SELECT c.id,c.body,c.created,c.owner=$1 AS mine,c.owner=s.owner AS author
   FROM wamo.replies c JOIN wamo.stories s ON s.id=c.story WHERE ${visible} AND s.id=$2 ORDER BY c.created DESC LIMIT 100`,r.viewer,post.id)
  return post
 })
 a.get('/stories/:id/photo',async(r,res)=>{
  const {photo}=ok(await rows(`SELECT photo FROM wamo.stories s WHERE ${visible} AND s.id=$2 AND photo IS NOT NULL`,r.viewer,r.params.id))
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
 a.delete('/stories/:id',async r=>ok(await rows('DELETE FROM wamo.stories WHERE owner=$1 AND id=$2 RETURNING id',r.viewer,r.params.id)))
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
