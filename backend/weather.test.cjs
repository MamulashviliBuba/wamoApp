const test=require('node:test')
const assert=require('node:assert/strict')
const forecast=require('./weather.cjs')
test('Tbilisi forecast cache, hourly changes and outages',async()=>{
 const start=Date.UTC(2026,11,29,9)
 let now=start,calls=0
 const time=i=>new Date(start+i*3600000).toISOString()
 const timeseries=['rain','snow','fair_day','cloudy','clearsky_night','cloudy','fair_day'].map((symbol_code,i)=>({
  time:time(i),data:{instant:{details:{air_temperature:8.6,wind_speed:i===3?11:1}},next_1_hours:{summary:{symbol_code}}}
 }))
 const read=forecast(async(url,{headers})=>{
  calls++
  if(calls===1)return Response.json({properties:{meta:{updated_at:time(0)},timeseries}},{headers:{expires:time(1),'last-modified':time(0)}})
  if(calls===2&&headers['If-Modified-Since']===time(0))return new Response(null,{status:304})
  throw Error('offline')
 },()=>now)
 const [a,b]=await Promise.all([read(),read()])
 assert.deepEqual(a,b)
 assert.deepEqual(a.hours.map(x=>x.condition),['rain','snow','sun','wind','night','cloud'])
 assert.equal(a.hours[0].temp,9)
 assert.equal((await read()).hours[0].wind,4)
 assert.equal(calls,1)
 now+=3600000
 assert.equal((await read()).hours[0].condition,'snow')
 assert.equal(calls,2)
 now+=14*3600000
 assert.deepEqual(await read(),{hours:[]})
})
