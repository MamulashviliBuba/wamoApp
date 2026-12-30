const jpeg=require('jpeg-js')
// NULL uses the stock cover, empty bytes use the Wamo placeholder.
function picture(b,fail){
 if(b.photo==null)return null
 if(b.photo==='')return Buffer.alloc(0)
 try{
  const raw=Buffer.from(b.photo,'base64')
  if(raw.length<=600000 && raw[0]===255 && raw[1]===216){
   const decoded=jpeg.decode(raw,{maxResolutionInMP:2,maxMemoryUsageInMB:64,tolerantDecoding:false})
   const data=jpeg.encode({width:decoded.width,height:decoded.height,data:decoded.data},83).data
   if(data.length<=600000)return data
  }
 }catch{}
 fail(400,'Invalid or oversized photo. Please choose a smaller image.')
}
function routes(api,admin,db,uuid,fail,premium){
 const gallery='/venues/:id/gallery'
 const readGallery=adminMode=>async(req,res)=>{
  const {rows}=await db.query(`SELECT g.photo FROM wamo.venue_photos g
   WHERE g.venue_id=$1 AND g.id=$2 ${adminMode?'':'AND EXISTS(SELECT 1 FROM wamo.directory d WHERE d.id=g.venue_id)'}`,
   [uuid(req.params.id),uuid(req.params.photo)])
  if(!rows.length)fail(404,'Photo unavailable')
  return res.type('image/jpeg').send(rows[0].photo)
 }
 api.get('/api'+gallery+'/:photo',readGallery(false))
 admin.get(gallery+'/:photo',readGallery(true))
 admin.post(gallery,{bodyLimit:840000},async req=>{
  const photo=picture(req.body||{},fail)
  if(!photo?.length)fail(400,'Choose a photo')
  const {rows}=await db.query(`INSERT INTO wamo.venue_photos(venue_id,photo)
   SELECT id,$2 FROM wamo.venues WHERE id=$1 AND NOT archived RETURNING id`,[uuid(req.params.id),photo])
  return rows[0]||fail(404,'Unknown venue')
 })
 admin.delete(gallery+'/:photo',async req=>{
  const {rows}=await db.query('DELETE FROM wamo.venue_photos WHERE venue_id=$1 AND id=$2 RETURNING id',
   [uuid(req.params.id),uuid(req.params.photo)])
  return rows[0]||fail(404,'Photo unavailable')
 })
 for(const table of ['venues','ideas']){
  const path='/'+table+'/:id/photo'
  const visible=table==='venues'?'wamo.directory':'wamo.public_dates'
  const read=privateMode=>async(req,res)=>{
   if(!privateMode&&table==='ideas'&&!await premium(req,res))fail(403,'Premium required')
   const {rows}=await db.query(`SELECT t.photo FROM wamo.${table} t WHERE t.id=$1
    AND octet_length(t.photo)>0 ${!privateMode&&table==='ideas'?"AND t.guide->>'incognito' IS DISTINCT FROM 'true'":""} ${privateMode?'':'AND t.published AND EXISTS (SELECT 1 FROM '+visible+' d WHERE d.id=t.id)'}`,[uuid(req.params.id)])
   if(!rows.length)fail(404,'Photo unavailable')
   return res.type('image/jpeg').send(rows[0].photo)
  }
  api.get('/api'+path,read(false))
  admin.get(path,read(true))
  for(const action of ['archive','restore']){
   admin.post('/'+table+'/:id/'+action,async req=>{
    const result=await db.query(`UPDATE wamo.${table} SET archived=$2,published=false,updated_at=now()
     WHERE id=$1 AND archived<>$2 RETURNING id`,[uuid(req.params.id),action==='archive'])
    return result.rows[0]||fail(404,'Entry unavailable')
   })
  }
 }
}
module.exports={picture,routes}
