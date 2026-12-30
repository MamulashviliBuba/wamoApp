const venueHours=(()=>{
 const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tbilisi',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
 const days=['mon','tue','wed','thu','fri','sat','sun']
 const minutes=t=>Number(t.split(':')[0])*60+Number(t.split(':')[1])
 const format=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
 function parse(raw){
  if(!raw?.trim())return null
  const week=Array(7).fill(null)
  const parts=raw.toLowerCase().replace(/[–—]/g,'-').split(';')
  for(const part of parts){
   const match=part.trim().match(/^([a-z]{3})(?:\s*-\s*([a-z]{3}))?\s+(.+)$/)
   let start=0,end=6,value=part.trim()
   if(match){
    start=days.indexOf(match[1]);end=days.indexOf(match[2]||match[1]);value=match[3]
    if(start<0||end<0)return null
   }else if(parts.length!==1)return null
   const ranges=[]
   if(value==='24/7')ranges.push([0,1440])
   else if(!['closed','დაკეტილია','закрыто'].includes(value)){
    for(const interval of value.split(',')){
     const times=interval.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)\s*-\s*((?:[01]?\d|2[0-3]):[0-5]\d|24:00)$/)
     if(!times)return null
     const a=Number(times[1])*60+Number(times[2]),b=minutes(times[3])
     if(a===b)return null
     ranges.push([a,b<a?b+1440:b])
    }
   }
   for(let i=start;;i=(i+1)%7){
    if(week[i])return null
    week[i]=ranges
    if(i===end)break
   }
  }
  return week.every(Boolean)?week:null
 }
 function read(raw,now=new Date()){
  const week=parse(raw)
  if(!week)return null
  const {weekday,hour,minute}=Object.fromEntries(clock.formatToParts(now).map(p=>[p.type,p.value]))
  const today=days.indexOf(weekday.toLowerCase()),time=Number(hour)*60+Number(minute)
  const overnight=week[(today+6)%7].find(([,b])=>time+1440<b)
  const active=!!overnight||week[today].some(([a,b])=>time>=a&&time<b)
  const labels=week.map(day=>day.map(([a,b])=>a===0&&b===1440?'24/7':format(a)+'–'+format(b>1440?b-1440:b)).join(', '))
  return {active,today,labels,carry:overnight?format(overnight[0])+"–"+format(overnight[1]-1440):null}
 }
 // Check continuous coverage, including split shifts and overnight intervals.
 function covers(week,day,start,duration){
  if(!week)return false
  let cursor=start
  for(let offset=-1;offset<=Math.floor((start+duration)/1440);offset++){
   const intervals=week[(day+offset+7)%7].slice().sort((a,b)=>a[0]-b[0])
   for(const [a,b] of intervals){
    if(offset*1440+a>cursor)return false
    cursor=Math.max(cursor,offset*1440+b)
    if(cursor>=start+duration)return true
   }
  }
  return false
 }
 return {read,parse,covers}
})()
if(typeof module!=='undefined')module.exports=venueHours
