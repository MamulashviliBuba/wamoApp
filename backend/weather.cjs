// One shared Tbilisi forecast. No customer coordinates are sent upstream.
const endpoint='https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=41.7151&lon=44.8271'
const hour=3600000
function condition(symbol,wind){
 if(/snow|sleet/.test(symbol))return 'snow'
 if(/rain|thunder/.test(symbol))return 'rain'
 if(wind>=10)return 'wind'
 if(/clearsky|fair/.test(symbol))return symbol.includes('night')?'night':'sun'
 return 'cloud'
}
function forecast(request=fetch,now=Date.now,center){
 const url=center?endpoint.split('?')[0]+'?lat='+center.latitude.toFixed(3)+'&lon='+center.longitude.toFixed(3):endpoint
 let entries=[],modified,expires=0,pending,updated
 async function refresh(){
  const headers={'User-Agent':'Wamo/1.0 https://wamoapp.onrender.com'}
  if(modified)headers['If-Modified-Since']=modified
  expires=now()+300000
  const response=await request(url,{headers,signal:AbortSignal.timeout(7000)})
  expires=Math.max(expires,Date.parse(response.headers.get('expires'))||0)
  if(response.status===304)return
  if(!response.ok)throw Error('Weather unavailable')
  const {properties}=await response.json()
  const rows=[]
  for(const {time,data} of properties.timeseries){
   const instant=data.instant?.details
   const symbol=data.next_1_hours?.summary?.symbol_code
   if(!symbol||!Number.isFinite(instant?.air_temperature)||!Number.isFinite(instant.wind_speed))continue
   rows.push({time,temp:Math.round(instant.air_temperature),wind:Math.round(instant.wind_speed*3.6),condition:condition(symbol,instant.wind_speed)})
  }
  if(!rows.length)throw Error('Missing hourly forecast')
  entries=rows
  modified=response.headers.get('last-modified')
  updated=properties.meta.updated_at
 }
 return async()=>{
  if(!pending&&now()>=expires)pending=refresh().catch(()=>{}).finally(()=>{pending=null})
  if(pending)await pending
  const start=now()
  const hours=entries.filter(row=>Date.parse(row.time)<=start+5*hour&&Date.parse(row.time)+hour>start)
  if(!hours.length||Date.parse(hours[0].time)>start||!Number.isFinite(Date.parse(updated))||start-Date.parse(updated)>12*hour)return {hours:[]}
  return {updated,hours}
 }
}
module.exports=forecast
