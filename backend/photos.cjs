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
function routes(api,admin,db,uuid,fail){
 for(const table of ['venues','ideas']){
  const path='/'+table+'/:id/photo'
  const visible=table==='venues'?'wamo.directory':'wamo.public_dates'
  const read=privateMode=>async(req,res)=>{
   const {rows}=await db.query(`SELECT t.photo FROM wamo.${table} t WHERE t.id=$1
    AND octet_length(t.photo)>0 ${privateMode?'':'AND t.published AND EXISTS (SELECT 1 FROM '+visible+' d WHERE d.id=t.id)'}`,[uuid(req.params.id)])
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
