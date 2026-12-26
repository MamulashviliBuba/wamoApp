const images=['coffee','dinner','park','rooftop','wine','concert','friends','evening','mountains','movie','boat','sea','spa','party']
module.exports=function ideas(api,admin,db,field,uuid,fail){
 api.get('/api/ideas',async()=> (await db.query(`SELECT i.id,i.venue_id,i.title,i.description,i.minutes,i.budget,i.image,octet_length(i.photo) photo_size
 FROM wamo.ideas i JOIN wamo.directory v ON v.id=i.venue_id WHERE i.published
 ORDER BY i.updated_at DESC,i.id`)).rows)
 admin.get('/ideas',async()=> (await db.query('SELECT id,venue_id,title,description,minutes,budget,image,published,archived,octet_length(photo) photo_size FROM wamo.ideas ORDER BY updated_at DESC')).rows)
 async function write(req){
  const b=req.body||{}
  if(!images.includes(b.image)||!Number.isInteger(b.minutes)||b.minutes<5||b.minutes>1440||
     !(b.budget===null||Number.isInteger(b.budget)&&b.budget>=0&&b.budget<=100000))fail(400,'Check the budget, duration and image')
  const photo=require('./photos.cjs').picture(b,fail)
  const args=[uuid(b.venue_id),field(b.title,150),field(b.description,3000),b.minutes,b.budget,b.image,b.published===true]
  const result=req.params.id?
   await db.query(`UPDATE wamo.ideas SET venue_id=$1,title=$2,description=$3,minutes=$4,budget=$5,image=$6,published=$7,photo=CASE WHEN $10 THEN $9 ELSE photo END,updated_at=now() WHERE id=$8 AND NOT archived RETURNING id`,[...args,uuid(req.params.id),photo,b.photo!==undefined]):
   await db.query(`INSERT INTO wamo.ideas(venue_id,title,description,minutes,budget,image,published,photo) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,[...args,photo])
  return result.rows[0]||fail(404,'Idea not found')
 }
 admin.post('/ideas',{bodyLimit:840000},write)
 admin.put('/ideas/:id',{bodyLimit:840000},write)
}
