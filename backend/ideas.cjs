const images=['coffee','dinner','park','rooftop','wine','concert','friends','evening','mountains','movie','boat','sea','spa','party']
module.exports=function ideas(api,admin,db,field,uuid,fail){
 api.get('/api/ideas',async()=> (await db.query(`SELECT id,venue_id,title,description,minutes,budget,image,stops,guide,photo_size FROM wamo.public_dates ORDER BY updated_at DESC,id`)).rows)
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
