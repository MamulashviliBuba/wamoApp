
function stamp(date=new Date()){return new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,16)}
const today=()=>stamp().slice(0,10)
function schedule(i=0,booking=false,index=-1){
 const x=db.dates[index]||{}
 modal(booking?'ჯავშნის მონახაზი':'ჩემი პაემნები',(booking?'<p>დემო · ბიზნესი ჯავშანს არ მიიღებს.</p>':'')+form(options('id',i)+input('when','თარიღი და დრო','datetime-local',x.when||((filters.day||today())+'T18:00'))+input('note','შენიშვნა','text',x.note,false)+selectField('reminder',['შეხსენება · დემო','15 min','1 h','24 h'],x.reminder),'plan:'+index,'კალენდარში დამატება'))
}
function month(calendarDates=db.dates,dayMenu=false,compact=false){
 if(dayMenu)filters.view=0
 const date=new Date(((dayMenu&&filters.monthStart)||filters.day||today())+'T12:00'),y=date.getFullYear(),m=date.getMonth(),offset=(new Date(y,m,1).getDay()+6)%7
 const start=filters.view===1?date.getDate()-(date.getDay()+6)%7:1-offset
 const count=filters.view===1?7:offset+new Date(y,m+1,0).getDate()
 const heading=compact?'':dayMenu?'<h1>'+tr('შენი კალენდარი','Your calendar','Твой календарь')+'</h1>':chips('view',['თვე','კვირა','დღის გეგმა'])
 return heading+(!dayMenu&&filters.view===2?'':box(`<div class="between">${btn(icon('chevron-left'),dayMenu?'liveWamo.browseMonth(-1)':'shiftMonth(-1)')}<b>${db.lang?date.toLocaleDateString(document.documentElement.lang,{month:'long',year:'numeric'}):'<span>'+'იანვარი თებერვალი მარტი აპრილი მაისი ივნისი ივლისი აგვისტო სექტემბერი ოქტომბერი ნოემბერი დეკემბერი'.split(' ')[m]+'</span> '+y}</b>${btn(icon('chevron-right'),dayMenu?'liveWamo.browseMonth(1)':'shiftMonth(1)')}</div><div class="week">`+
 Array.from({length:7},(_,i)=>`<small>${!db.lang?['ორ','სა','ოთ','ხუ','პა','შა','კვ'][i]:new Date(2024,0,i+1).toLocaleDateString(document.documentElement.lang,{weekday:'narrow'})}</small>`).join('')+
 Array.from({length:count},(_,j)=>{
 let d=new Date(y,m,start+j,12),day=stamp(d).slice(0,10)
 if(start+j<1&&filters.view!==1)return '<span></span>'
 const marked=calendarDates.some(x=>x.when.startsWith(day))
 return `<button class="${marked?'marked':''}" aria-label="${day}" aria-pressed="${filters.day===day}" ${day===today()?'aria-current="date"':''} onclick="filters.day='${day}';${dayMenu?"go('calendar/"+day+"')":'render(false)'}">${d.getDate()}</button>`
 }).join('')+'</div>')+(compact?'':btn('დღეს',dayMenu?'liveWamo.browseMonth(0)':'filters.day=today();render(false)'))+ (dayMenu?'':btn('ყველა','filters.day=null;render(false)')))
}
function shiftMonth(n){
 const d=new Date((filters.day||today())+'T12:00')
 if(filters.view===1)d.setDate(d.getDate()+7*n);else d.setMonth(d.getMonth()+n,1)
 filters.day=stamp(d).slice(0,10);render(false)
}
function countdown(){
 const next=db.dates.find(x=>new Date(x.when)>new Date())
 return next?box(`<small>${safe(next.when.replace('T',' '))} · ${Math.ceil((new Date(next.when)-Date.now())/3600000)} h</small>`+line(catalog[next.id])):''
}
const localPlanner={
 generate({prompt,budget,city,space,start,people,mood}){
 const max=Number(budget||prompt.replace(/\d{1,2}:\d{2}/g,'').match(/\d+/)?.[0]||150)
 const factor=Math.ceil((+people||2)/2)
 const chosen=cities.slice(1).find(x=>prompt.includes(x))||cities[+city||1]
 const pool=catalog.filter(d=>d.city===chosen&&advanced(d,{space}))
 const score=d=>Math.random()+3*Number(d.category===categories[mood])+2*Number(prompt.toLowerCase().includes(d.venue.toLowerCase()))+Number(/ბუნებ|nature|природ/i.test(prompt)&&outdoors(d))+Number(/რომანტ|romant|романт/i.test(prompt)&&d.category==='რომანტიკა')
 const sorted=pool.map(d=>[score(d),d]).sort((a,b)=>b[0]-a[0])
 let remaining=max,ids=[]
 for(const [,d] of sorted)if(ids.length<3&&d.price*factor<=remaining){remaining-=d.price*factor;ids.push(d.id)}
 return {ids,start:start||today()+'T16:00',max,factor,pool:pool.map(d=>d.id)}
 }
}
function stops(p){
 let t=+new Date(p.start)
 return p.ids.map(i=>{const d=catalog[i],when=stamp(new Date(t));t+=(minutes(d)+30)*60000;return {id:i,when,note:d.venue}})
}
function total(p,key='price'){return p.ids.reduce((s,i)=>s+catalog[i][key]*p.factor,0)}
function itinerary(p,edit=false){
 if(!p.ids.length)return box('გაზარდე ბიუჯეტი ან სცადე სხვა იდეა')
 return box(`<b>სულ ₾${total(p)}　·　−₾${total(p,'old')-total(p)}</b>`+stops(p).map(({id,when},j)=>`<small>${when.replace('T',' ')} · −${catalog[id].off}%</small>`+line(catalog[id])+
 (edit?`<div class="wrap">${btn(icon('repeat'),`revise(${j},1)`)}${j?btn(icon('arrow-up'),`revise(${j},2)`):''}${btn(icon('trash'),`revise(${j},3)`)}</div>`:btn('კალენდარში დამატება',`plan(${id})`))).join('')+
 (edit?btn('შენახვა','keepPlan()')+btn('კალენდარში დამატება','addStops()','cta'):''))
}
function revise(j,type){
 const p=db.current,a=p.ids
 if(type===1){
 const next=p.pool.find(i=>!a.includes(i)&&total(p)+(catalog[i].price-catalog[a[j]].price)*p.factor<=p.max)
 if(next==null)return toast('შედეგი ვერ მოიძებნა')
 a[j]=next
 }else if(type===2)[a[j-1],a[j]]=[a[j],a[j-1]]
 else a.splice(j,1)
 save();render(false)
}
function keepPlan(){db.plans.unshift(structuredClone(db.current));save();render(false)}
function addStops(){
 for(const x of stops(db.current))if(!db.dates.some(y=>y.when===x.when&&+y.id===x.id))db.dates.push(x)
 db.dates.sort((a,b)=>a.when.localeCompare(b.when));save();go('calendar')
}
function askLocal(obj){
 if(page==='assistant')db.chat.push({q:obj.prompt,p:localPlanner.generate({...obj,city:db.city})})
 else{db.preferences=obj;db.current=localPlanner.generate(obj)}
 save();render(false)
 const result=page==='assistant'?document.querySelector('textarea'):document.querySelector('main form + .box')
 result?.scrollIntoView({block:'center'})
}
function planning(){
 const c=page==='assistant',x=c?{}:db.preferences||{}
 return title(c?'AI ასისტენტი':'AI პაემნის დამგეგმავი','დემო · ადგილობრივი მაგალითი')+
 (c?db.chat.map(({q,p})=>box(safe(q),'on')+(/premium|პრემიუმ|подпис/i.test(q)?entry('subscription','crown','ჩემი გამოწერა'):itinerary(p))).join('')+btn('გასუფთავება',"pref('chat',[])"):'')+
 `<div class="scroll">${['რომანტიკული პაემანი 150 ლარამდე','იაფი პაემანი 70 ლარამდე','ბუნებაში აქტიური დღე ორისთვის'].map(t=>btn(t,"$('textarea').value=this.textContent;$('textarea').focus()")).join('')}</div>`+
 form(`<textarea name="prompt" required placeholder="დაწერე შეტყობინება...">${safe(x.prompt)}</textarea>`+(c?'':input('start','თარიღი და დრო','datetime-local',x.start||today()+'T16:00')+
 `<div class="row">${input('budget','ბიუჯეტი ₾','number',x.budget,false)}${input('people','ადამიანები','number',x.people||2).replace('min="0"','min="1" max="20"')}</div>`+
 selectField('city',cities,x.city||db.city||1,'ქალაქი')+selectField('mood',categories,x.mood,'განწყობა')+selectField('space',['ყველა','გარეთ','შიგნით'],x.space,'ადგილები')+'<small>₾ / 2　·　+30 min</small>'),'ask',c?'გაგზავნა':'დაგეგმე')+
 (!c&&db.current?itinerary(db.current,true):'')+(!c?db.plans.map((p,i)=>btn(safe(p.start.replace('T',' '))+' · ₾'+total(p),`pref('current',structuredClone(db.plans[${i}]))`)).join(''):'')
}

