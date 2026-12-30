const hours=require('./public/hours.js')
const moods=require('./moods.json')
const forecast=require('./weather.cjs')
const zone=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tbilisi',month:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
function clock(date){
 const p=Object.fromEntries(zone.formatToParts(date).map(x=>[x.type,x.value]))
 return {day:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(p.weekday),minute:+p.hour*60 + +p.minute,
  winter:[12,1,2].includes(+p.month)&&(+p.hour>=18||+p.hour<8),time:p.hour+':'+p.minute}
}
function tags(v){
 const set=new Set(v.mood_tags||[])
 for(const m of moods)if(m.subcategories.includes(v.subcategory)||(!v.subcategory&&v.main_category===m.legacy_main_category&&m.legacy_categories?.includes((v.category||'').trim().toLowerCase())))set.add(m.name)
 return [...set]
}
function price(v){
 const sale=(v.offers||[]).map(o=>o.sale_price_for_two).filter(Number.isFinite)
 return sale.length?Math.min(...sale):v.price_for_two
}
function suitable(v,conditions,winter){
 if(v.environment==='outdoor'&&(winter||!conditions.length))return false
 if(!v.environment&&(winter||!conditions.length))return false
 for(const h of conditions){
  if(['rain','snow','wind'].includes(h.condition)||h.wind>=36){
   if(!v.environment||v.environment==='outdoor')return false
  }
  const rules=v.weather_suitability
  if(rules?.length){
   if(['rain','snow','wind','sun'].includes(h.condition)&&!rules.includes(h.condition))return false
   if(h.wind>=36&&!rules.includes('wind'))return false
  }
 }
 return true
}
// Minutes are editable suggestions, not venue-imposed minimums.
const stayByType=new Map([
 ['კაფეები',45],['ბარები',75],['კინო',120],['თეატრი და ოპერა',120],
 ['მუზეუმები და გალერეები',90],['სპა და მასაჟის ცენტრები',90],
 ['პანორამული ხედები და სათვალთვალო მოედნები',30],['პარკები და ბოტანიკური ბაღი',45]
])
const food='კვება და სასმელი რესტორნები'
const role=p=>p.v.subcategory||(p.category===food&&/^(restaurant|რესტორანი|რესტორნები)$/i.test(p.v.category)?'restaurant':'')
const complementary=[['restaurant','კაფეები'],['restaurant','ბარები'],['კაფეები','ბარები']]
function distinct(a,b){
 if(a.v.id===b.v.id)return false
 if(a.category!==b.category)return true
 return a.category===food&&role(a)!==role(b)&&complementary.some(pair=>pair.includes(role(a))&&pair.includes(role(b)))
}
function compatible(a,b){
 return distinct(a,b)&&a.moods.some(m=>b.moods.includes(m))
}
function gap(a,b){
 if(![a.latitude,a.longitude,b.latitude,b.longitude].every(Number.isFinite))return 0
 const rad=Math.PI/180
 const h=Math.sin((a.latitude-b.latitude)*rad/2)**2+Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin((a.longitude-b.longitude)*rad/2)**2
 return 12742*Math.asin(Math.sqrt(Math.min(1,h)))
}
function choose(venues,ideas,criteria,conditions=[],now=new Date(),rand=Math.random){
 const {city,count,mood,maxCost,maxTime,ids,ideaIds,last}=criteria
 const later=criteria.timing==='later'
 const recent=new Set(criteria.recent||[])
 const day=later?criteria.day:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tbilisi'}).format(now)
 const start=clock(now),limit=maxCost??Infinity
 if(later)start.time=criteria.start
 const cityRows=venues.filter(v=>v.city===city)
 const current=conditions.filter(h=>Date.parse(h.time)<=+now&&Date.parse(h.time)+3600000>+now)
 let hasOpen=false
 const open=new Map()
 for(const v of cityRows){
  const week=hours.parse(v.hours)
  if(!later&&!hours.covers(week,start.day,start.minute,1))continue
  hasOpen=true
  const space=criteria.space
  if(space&&v.environment!==space&&!(space!=='both'&&v.environment==='both'))continue
  if(!later&&!suitable(space==='outdoor'?{...v,environment:'outdoor'}:v,current,start.winter))continue
  open.set(v.id,{v,week,moods:tags(v),category:v.main_category||v.category,budget:price(v)})
 }
 const empty=reason=>({reason,stops:[]})
 if(!open.size)return empty(later||hasOpen?'filters':'closed')
 function fits(place,offset,length){
  if(later)return true
  if(!hours.covers(place.week,start.day,start.minute+offset,length))return false
  const from=now.getTime()+offset*60000,to=from+length*60000
  const weather=conditions.filter(h=>Date.parse(h.time)<to&&Date.parse(h.time)+3600000>from)
  const venue=criteria.space==='outdoor'?{...place.v,environment:'outdoor'}:place.v
  if(!suitable(venue,weather,clock(new Date(from)).winter||clock(new Date(to-1)).winter))return false
  if(!venue.environment||venue.environment==='outdoor'){
   let covered=from
   for(const h of weather){
    const hour=Date.parse(h.time)
    if(hour>covered)return false
    covered=Math.max(covered,hour+3600000)
   }
   if(covered<to)return false
  }
  return true
 }
 const swap=criteria.swap
 const matchesSlot=(id,i)=>!swap||(i===swap.index?!swap.ids.includes(id):swap.ids[i]===id)
 const options=[],allowed=new Set(ids),published=new Set(ideaIds)
 const priced=n=>Number.isFinite(n)&&n>=0
 const validCost=n=>priced(n)?n<=limit:count===1&&maxCost==null
 function record(stops,total,minutes,ideaId){
  const key=stops.map(s=>s.venue_id).sort().join(',')
  const places=stops.map(s=>open.get(s.venue_id).v)
  const km=places.slice(1).reduce((n,v,i)=>n+gap(places[i],v),0)
  const birthday=criteria.birthday===true&&places.some(v=>v.birthday_suitable)
  const weight=(birthday?6:1)*0.2**places.filter(v=>recent.has(v.id)).length/(1+km/5)
  options.push({weight,key,stops,total,minutes,ideaId,start:start.time,day,birthday,later})
 }
 for(const idea of ideas){
  if(!published.has(idea.id)||idea.stops.length!==count||!validCost(idea.budget)||idea.minutes>(maxTime??Infinity))continue
  const seen=[]
  let offset=0,previous
  const valid=idea.stops.every((s,i)=>{
   if(!matchesSlot(s.venue_id,i))return false
   const p=open.get(s.venue_id)
   if(!p||seen.some(x=>!distinct(x,p))||!validCost(s.budget))return false
   if(mood&&idea.guide?.mood!==mood&&!p.moods.includes(mood))return false
   const step={...p,budget:s.budget}
   if(previous&&!compatible(previous,step))return false
   seen.push(p);previous=step
   offset+=s.travel
   if(!fits(p,offset,s.minutes))return false
   offset+=s.minutes
   return true
  })
  const sum=idea.stops.every(s=>priced(s.budget))?Math.round(idea.stops.reduce((n,s)=>n+s.budget,0)*100)/100:idea.budget
  if(valid&&offset<=(maxTime??Infinity)&&validCost(sum))record(idea.stops,sum,idea.minutes,idea.id)
 }
 // Keep a transfer buffer internally. Candidate order is randomized only within the eligible pool.
 const cap=Math.floor(((maxTime??1440)-(count-1)*15)/count)
 const pool=[...open.values()].filter(p=>allowed.has(p.v.id)&&validCost(p.budget)&&(!mood||p.moods.includes(mood)))
 const cache=new Map()
 function duration(p,offset){
  const k=p.v.id+':'+offset
  if(cache.has(k))return cache.get(k)
  let n=Math.min(cap,stayByType.get(role(p))||60)
  while(n>=5&&!fits(p,offset,n))n-=5
  cache.set(k,n)
  return n
 }
 function extend(path,p,elapsed,cents){
  const travel=path.length?15:0,offset=elapsed+travel
  const cost=cents+Math.round((p.budget||0)*100)
  if(cost>Math.round(limit*100))return false
  const minutes=duration(p,offset)
  if(minutes<5)return false
  const steps=[...path,{venue_id:p.v.id,activity:p.v.name,minutes,travel,budget:p.budget??null}]
  if(steps.length===count){
   record(steps,priced(p.budget)?cost/100:null,offset+minutes)
   return true
  }
  if(swap&&swap.index!==steps.length){
   const next=locked[steps.length]
   return !!next&&compatible(p,next)&&(!path.length||distinct(open.get(path[0].venue_id),next))&&extend(steps,next,offset+minutes,cost)
  }
  if(count===3&&steps.length===2&&cost+p.minNext>Math.round(limit*100))return false
  for(const next of p.next){
   if(!matchesSlot(next.v.id,steps.length))continue
   if(path.length&&!distinct(open.get(path[0].venue_id),next))continue
   if(extend(steps,next,offset+minutes,cost)&&!swap)return true
  }
  return false
 }
 const locked=swap?.ids.map(id=>pool.find(p=>p.v.id===id))
 const sources=swap?(swap.index?[locked[swap.index-1]].filter(Boolean):[]):pool
 if(count>1)for(const p of sources){
  p.next=pool.filter(q=>compatible(p,q)&&Math.round((p.budget+q.budget)*100)<=Math.round(limit*100))
   .map(q=>({q,rank:rand()*(recent.has(q.v.id)?5:1)*(1+gap(p.v,q.v)/5)/(criteria.birthday&&q.v.birthday_suitable?6:1)}))
   .sort((a,b)=>a.rank-b.rank).map(x=>x.q)
  p.minNext=Math.min(...p.next.map(q=>Math.round(q.budget*100)))
 }
 if(cap>=5)for(const p of pool)if(matchesSlot(p.v.id,0))extend([],p,0,0)
 if(!options.length)return empty('filters')
 const fresh=options.filter(o=>o.key!==last)
 const choices=fresh.length?fresh:options
 let ticket=rand()*choices.reduce((sum,o)=>sum+o.weight,0)
 const {weight,...result}=choices.find(o=>(ticket-=o.weight)<0)||choices.at(-1)
 return result
}
function routes(api,db,tbilisi,fail,premium){
 const forecasts=new Map()
 api.post('/api/random-date',{bodyLimit:100000},async(req,res)=>{
  const b=req.body||{}
  const validIds=xs=>Array.isArray(xs)&&xs.length<=1000&&xs.every(id=>typeof id==='string'&&id.length<=36)
  if(typeof b.city!=='string'||!b.city.trim()||b.city.length>100||![1,2,3].includes(b.count)||
   !validIds(b.ids)||!validIds(b.ideaIds)||[b.maxCost,b.maxTime].some(n=>n!=null&&(!Number.isFinite(n)||n<0))||
   (b.mood!=null&&typeof b.mood!=='string'))fail(400,'Invalid date filters')
  if(![undefined,'now','later'].includes(b.timing)||![undefined,'','both','indoor','outdoor'].includes(b.space)||
    (b.recent!==undefined&&!validIds(b.recent))||(b.birthday!==undefined&&typeof b.birthday!=='boolean'))fail(400,'Invalid preferences')
  if(b.swap!==undefined&&(!validIds(b.swap?.ids)||b.swap.ids.length!==b.count||new Set(b.swap.ids).size!==b.count||
    !Number.isInteger(b.swap.index)||b.swap.index<0||b.swap.index>=b.count))fail(400,'Invalid replacement')
  if(b.timing==='later'){
   const date=new Date(b.day+'T00:00:00Z')
   if(typeof b.day!=='string'||typeof b.start!=='string'||b.day<new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tbilisi'}).format(new Date())||!Number.isFinite(+date)||date.toISOString().slice(0,10)!==b.day||!/^([01]\d|2[0-3]):[0-5]\d$/.test(b.start))fail(400,'Invalid schedule')
  }
  const {rows}=await db.query(`SELECT d.id,d.name,d.city,d.category,d.offers,v.main_category,v.subcategory,v.mood_tags,
   v.birthday_suitable,v.weather_suitability,v.environment,v.hours,v.price_for_two,v.latitude,v.longitude
   FROM wamo.directory d JOIN wamo.venues v ON d.id=v.id WHERE d.city=$1 ORDER BY d.name,d.id LIMIT 500`,[b.city])
  const ideas=b.ideaIds.length&&await premium(req,res)?(await db.query(`SELECT id,minutes,budget,stops,guide FROM wamo.public_dates WHERE guide->>'incognito' IS DISTINCT FROM 'true' AND id::text=ANY($1::text[])`,[b.ideaIds])).rows:[]
  if(b.timing==='later')return choose(rows,ideas,b)
  let provider
  if(['თბილისი','tbilisi','тбилиси'].includes(b.city.toLowerCase()))provider=tbilisi
  else{
   const center=rows.find(v=>Number.isFinite(v.latitude)&&Number.isFinite(v.longitude))
   if(center){
    if(!forecasts.has(b.city))forecasts.set(b.city,forecast(fetch,Date.now,center))
    provider=forecasts.get(b.city)
   }
  }
  const data=provider?await provider():{hours:[]}
  return choose(rows,ideas,b,data.hours)
 })
}
module.exports={routes,choose}
