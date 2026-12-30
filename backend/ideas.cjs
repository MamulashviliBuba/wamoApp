const images=['coffee','dinner','park','rooftop','wine','concert','friends','evening','mountains','movie','boat','sea','spa','party']
module.exports=function ideas(api,admin,db,field,uuid,fail,premium,guard){
 api.get('/api/ideas',async(req,res)=>{
  const owner=await premium(req,res)
  if(!owner)return req.query.collection?{access:false,ideas:[],surprises:[]}:[]
  const ideas=(await db.query(`SELECT id,venue_id,title,description,minutes,budget,image,stops,guide,photo_size
   FROM wamo.public_dates WHERE guide->>'incognito' IS DISTINCT FROM 'true' ORDER BY updated_at DESC,id`)).rows
  if(!req.query.collection)return ideas
  const surprises=(await db.query(`SELECT i.id,i.title,i.description,i.minutes,i.budget,i.image,d.city,
    jsonb_array_length(i.stops) AS count,true AS secret,
    jsonb_build_object('mood',i.guide->>'mood','start',i.guide->>'start','bring',i.guide->>'bring','tips',i.guide->>'tips','difficulty',i.guide->>'difficulty') AS guide,
    COALESCE((SELECT jsonb_agg(s.value ORDER BY s.n) FROM jsonb_array_elements(i.stops) WITH ORDINALITY s(value,n)
     WHERE s.n<=p.revealed),'[]'::jsonb) AS revealed
    FROM wamo.public_dates i JOIN wamo.directory d ON d.id=i.venue_id
    LEFT JOIN wamo.incognito_progress p ON p.idea_id=i.id AND p.revision=i.updated_at AND p.owner=$1
    WHERE i.guide->>'incognito'='true' ORDER BY i.updated_at DESC`,[owner])).rows
  return {access:true,ideas,surprises}
 })
 api.post('/api/incognito/:id/reveal',async(req,res)=>{
  guard(req)
  const owner=await premium(req,res)
  if(!owner)fail(403,'Premium required')
  const id=uuid(req.params.id)
  const row=(await db.query(`SELECT i.stops,i.updated_at::text AS revision,coalesce(p.revealed,0) AS n,
    d.latitude,d.longitude FROM wamo.public_dates i
    LEFT JOIN wamo.incognito_progress p ON p.idea_id=i.id AND p.revision=i.updated_at AND p.owner=$1
    LEFT JOIN wamo.venues d ON d.id=(i.stops->(p.revealed-1)->>'venue_id')::uuid
    WHERE i.id=$2 AND i.guide->>'incognito'='true'`,[owner,id])).rows[0]
  if(!row)fail(404,'Unavailable')
  const b=req.body||{},emergency=b.emergency===true&&b.confirmed===true
  if(!emergency){
   const {latitude,longitude,accuracy,timestamp}=b
   if(![latitude,longitude,accuracy,timestamp].every(Number.isFinite)||Math.abs(latitude)>90||Math.abs(longitude)>180||
    accuracy<0||accuracy>100||Math.abs(Date.now()-timestamp)>90000)fail(400,'Location required')
   if(b.previous!==row.n)fail(409,'Refresh progress')
   if(row.n&&row.n<row.stops.length){
    if(![row.latitude,row.longitude].every(Number.isFinite))fail(409,'Missing coordinates')
    const rad=Math.PI/180
    const h=Math.sin((latitude-row.latitude)*rad/2)**2+Math.cos(latitude*rad)*Math.cos(row.latitude*rad)*Math.sin((longitude-row.longitude)*rad/2)**2
    if(12742000*Math.asin(Math.sqrt(Math.min(1,h)))>150)fail(422,'Outside venue')
   }
  }
  const count=emergency?row.stops.length:Math.min(row.n+1,row.stops.length)
  const saved=await db.query(`INSERT INTO wamo.incognito_progress AS p(owner,idea_id,revision,revealed)
   SELECT $1,id,updated_at,$4 FROM wamo.public_dates WHERE id=$2 AND updated_at=$3::timestamptz
   ON CONFLICT(owner,idea_id) DO UPDATE SET revision=excluded.revision,
   revealed=CASE WHEN p.revision=excluded.revision THEN greatest(p.revealed,excluded.revealed) ELSE excluded.revealed END
   WHERE p.revision<=excluded.revision RETURNING revealed`,[owner,id,row.revision,count])
  if(!saved.rowCount)fail(409,'Refresh progress')
  return row.stops.slice(0,saved.rows[0].revealed)
 })
 admin.get('/ideas',async()=> (await db.query('SELECT id,venue_id,title,description,minutes,budget,image,published,stops,guide,archived,octet_length(photo) photo_size FROM wamo.ideas ORDER BY updated_at DESC')).rows)
 async function write(req){
  const b=req.body||{}
  const input=b.stops??[{...b,activity:b.description,travel:0}]
  if(!Array.isArray(input)||!input.length||input.length>20)fail(400,'Choose 1 to 20 stops')
  const stops=input.map((s,i)=>{
   const travel=i?s?.travel:0
   if(!s||!Number.isInteger(travel)||travel<0||travel>1440||!Number.isInteger(s.minutes)||s.minutes<5||
      !(s.budget===null||Number.isInteger(s.budget)&&s.budget>=0))fail(400,'Check each stop’s duration, transfer and cost')
   return {venue_id:uuid(s.venue_id).toLowerCase(),activity:field(s.activity,3000),minutes:s.minutes,travel,budget:s.budget}
  })
  const ids=[...new Set(stops.map(s=>s.venue_id))]
  const places=await db.query('SELECT id FROM wamo.venues WHERE id=ANY($1::uuid[]) AND NOT archived',[ids])
  if(places.rowCount!==ids.length)fail(400,'Replace unavailable places first')
  const guide=Object.fromEntries(['start','bring','included','tips','mood','difficulty'].map(k=>[k,field(b.guide?.[k],k==='mood'||k==='difficulty'?80:800,true)]))
  if(b.guide?.incognito===true){
   guide.incognito=true
   if(b.published&&stops.length>1){
    const required=[...new Set(stops.slice(0,-1).map(s=>s.venue_id))]
    if((await db.query('SELECT id FROM wamo.venues WHERE id=ANY($1::uuid[]) AND latitude IS NOT NULL AND longitude IS NOT NULL',[required])).rowCount!==required.length)fail(400,'Add venue coordinates before publishing')
   }
  }
  if(guide.start&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(guide.start))fail(400,'Check the starting time')
  b.venue_id=stops[0].venue_id
  b.minutes=stops.reduce((n,s)=>n+s.minutes+s.travel,0)
  b.budget=stops.some(s=>s.budget===null)?null:stops.reduce((n,s)=>n+s.budget,0)
  if(!images.includes(b.image)||!Number.isInteger(b.minutes)||b.minutes<5||b.minutes>1440||
     !(b.budget===null||Number.isInteger(b.budget)&&b.budget>=0&&b.budget<=100000))fail(400,'Check the budget, duration and image')
  const photo=require('./photos.cjs').picture(b,fail)
  const args=[uuid(b.venue_id),field(b.title,150),field(b.description,3000),b.minutes,b.budget,b.image,b.published===true]
  const result=req.params.id?
   await db.query(`UPDATE wamo.ideas SET stops=$11,guide=$12,venue_id=$1,title=$2,description=$3,minutes=$4,budget=$5,image=$6,published=$7,photo=CASE WHEN $10 THEN $9 ELSE photo END,updated_at=now() WHERE id=$8 AND NOT archived RETURNING id`,[...args,uuid(req.params.id),photo,b.photo!==undefined,JSON.stringify(stops),guide]):
   await db.query(`INSERT INTO wamo.ideas(venue_id,title,description,minutes,budget,image,published,photo,stops,guide) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,[...args,photo,JSON.stringify(stops),guide])
  return result.rows[0]||fail(404,'Idea not found')
 }
 admin.post('/ideas',{bodyLimit:1100000},write)
 admin.put('/ideas/:id',{bodyLimit:1100000},write)
}
