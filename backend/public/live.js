const catalog=[]
const tabs=[['home','house','მთავარი','Home','Главная'],['places','map-pin','ადგილები','Places','Места'],['search','search','ძებნა','Search','Поиск'],['community','heart','ფიდი','Feed','Лента'],['calendar','calendar','პაემნები','Dates','Даты'],['profile','user','პროფილი','Profile','Профиль']]
function createLive(){
 let venues=[],ideas=[],all=[],loading=true,failed=false,request=0
 const local=()=>accounts.local()||tr('მხოლოდ ამ მოწყობილობაზე','On this device only','Только на этом устройстве')
 function load(){
  let d={}
  try{d=JSON.parse(localStorage.getItem('wamoLive1'))||{}}catch{}
  return {lang:initialLanguage(d.lang),theme:d.theme==='light'?'light':'dark',
   name:typeof d.name==='string'?d.name:'',couple:d.couple||'',scores:d.scores||{},
   saved:Array.isArray(d.saved)?d.saved:[],dates:Array.isArray(d.dates)?d.dates:[]}
 }
 const path=x=>(x.venue_id?'date/':'business/')+x.id
 const venue=x=>x.venue_id?venues.find(v=>v.id===x.venue_id):x
 const name=x=>safe(x.title||x.name)
 const photo=x=>x.image||({'Café Stamba':'coffee','Funicular Restaurant':'dinner','Fabrika Tbilisi':'friends'}[x.name]||'evening')
 const image=x=>x.photo_size?`<img alt="" src="/api/${x.venue_id?"ideas":"venues"}/${x.id}/photo">`:x.photo_size===0?'<img alt="" src="/assets/logo.svg">':pic(/^[a-z]+$/.test(photo(x))?photo(x):'evening')
 const summary=x=>`<small>${x.venue_id?stopCount(x.stops.length)+' · '+mins(x.minutes)+(x.budget==null?'':' · ≈ ₾'+x.budget+' / 2'):safe(x.city)+' · '+safe(x.category)}</small>`
 const status=x=>x.venue_id?tr('პაემნის იდეა','Date idea','Идея свидания'):x.partner?tr('წამოს პარტნიორი','Wamo partner','Партнёр Wamo'):tr('დამოუკიდებელი ჩანაწერი','Independent listing','Независимая запись')
 const favorite=x=>btn(icon('heart'),`liveWamo.like('${x.id}')`,'circle save '+(db.saved.includes(x.id)?'liked':''))
 const amount=x=>x.budget!=null?'₾'+Number(x.budget):''
 const promo=x=>!x.stops&&discount(x)?'<span class="cut">'+icon('tag')+' −'+discount(x)+'%</span>':''
 const arrow=()=>'<span class="arrow">'+icon('arrow-up-right')+'</span>'
 const caption=x=>x.stops?mins(x.minutes):safe(x.category)
 const tile=x=>`<div class="live-tile">${link(path(x),'<div class="scene">'+image(x)+promo(x)+'<span>'+icon(x.stops?'clock':'map-pin')+caption(x)+'</span></div><article><b>'+name(x)+'</b><div class="between"><strong>'+(amount(x)||safe(x.city)||stopCount(x.stops?.length||0))+'</strong>'+arrow()+'</div></article>','card')}${favorite(x)}</div>`
 const blank=(i,h,t)=>'<section class="nothing"><span>'+icon(i)+'</span><b>'+h+'</b><p>'+t+'</p></section>'
 const empty=()=>blank('search','შედეგი ვერ მოიძებნა','შეცვალე ძებნის პირობები')
 const cards=xs=>xs.length?'<div class="grid">'+xs.map(tile).join('')+'</div>':empty()
 const rowCard=(x,i)=>link(path(x),(i!=null?'<small>'+(i+1)+'</small>':'')+image(x)+'<div><b>'+name(x)+'</b><small>'+caption(x)+'</small><strong>'+(amount(x)||safe(x.city)||'')+(discount(x)?' −'+discount(x)+'%':'')+'</strong></div>'+arrow(),'story-row rank')
 const heroCard=x=>`<div class="slide">${link(path(x),image(x)+'<div class="between"><span class="hero-kicker">'+(discount(x)?'დღის შეთავაზება':x.stops?'დღის იდეა':'აღმოაჩინე ადგილი')+'</span>'+promo(x)+'</div><div class="hero-info"><h1>'+name(x)+'</h1>'+summary(x)+'</div><div class="between"><strong>'+(amount(x)||safe(x.city)||'')+'</strong><span class="see">ნახვა '+icon('arrow-right')+'</span></div>','hero')}</div>`
 const section=(text,url,kicker='აღმოაჩინე')=>'<div class="between section"><div><small class="kicker">'+kicker+'</small><h2>'+text+'</h2></div>'+link(url,'ყველა '+icon('arrow-right'),'pink')+'</div>'
 const strip=xs=>'<div class="scroll photo-strip">'+xs.map(tile).join('')+'</div>'
 function home(){
  const sale=venues.filter(discount).sort((a,b)=>discount(b)-discount(a))
  const focus=[...new Set([...ideas,...sale,...venues])].slice(0,5)
  const date=new Date(),months='იანვარი თებერვალი მარტი აპრილი მაისი ივნისი ივლისი აგვისტო სექტემბერი ოქტომბერი ნოემბერი დეკემბერი'.split(' ')
  const weekday='კვირა ორშაბათი სამშაბათი ოთხშაბათი ხუთშაბათი პარასკევი შაბათი'.split(' ')[date.getDay()]
  return '<div class="intro"><small class="kicker">'+date.getDate()+' '+months[date.getMonth()]+' · '+weekday+'</small><h1>რა ვქნათ დღეს?</h1><p>იპოვე იდეალური პაემანი ერთად 💗</p></div>'+
   nextDates(1)+(focus.length?'<div class="feature"><div class="rail">'+focus.map(heroCard).join('')+'</div></div>':'')+
   '<div class="duet">'+link('random',icon('dices')+'<b>შემირჩიე პაემანი</b><span>მითხარი ბიუჯეტი და განწყობა, დანარჩენი მე მომანდე.</span>')+
   link('ai-planner',icon('sparkles')+'<b>დღის დამგეგმავი</b><span>შეადგინე შენი გეგმა — აირჩიე ადგილები და დრო.</span>')+'</div>'+
   '<div class="scroll topics">'+[['feed','sparkles','ყველა'],['places','map-pin','ადგილები'],['deals','tag','ფასდაკლებები'],['favorites','heart','რჩეული'],['map','map','რუკა']].map(([p,i,t])=>link(p,icon(i)+t)).join('')+'</div>'+
   (sale.length?section('რჩეული შეთავაზებები','deals','შემოთავაზებები')+strip(sale):'')+
   (ideas.length?section('ახლა პოპულარული','feed','ტოპ იდეები')+strip(ideas.slice(0,6)):'')+
   (db.saved.length?section('შენახული იდეები','favorites','შენი არჩევანი')+all.filter(x=>db.saved.includes(x.id)).slice(0,4).map(rowCard).join(''):'')+
   section('ადგილები','places','აღმოაჩინე')+cards(venues.slice(0,6))+
   '<small>ფოტოები საილუსტრაციოა</small>'+entry('map','map','რუკაზე ნახვა')+
   section('წყვილების ისტორიები','community','საზოგადოება')+'<div id="story-preview"></div>'+
   (sale.length?section('ფასდაკლებები','deals','ყველა შეთავაზება')+sale.map(rowCard).join(''):'')+buildDay()
 }
 function smallHead(t,sub=''){
  return '<div class="tiny-head">'+backBtn()+'<div><b>'+t+'</b><small>'+sub+'</small></div></div>'
 }
 function headline(k,t,sub='',action=''){
  return '<div class="between intro"><div><small class="kicker">'+k+'</small><h1>'+t+'</h1>'+(sub?'<p>'+sub+'</p>':'')+'</div>'+action+'</div>'
 }
 const dice=()=>link('random',icon('dices')+'<span>შემირჩიე პაემანი</span>','roll')
 function top(){
  const sub={'business-panel':['ბიზნესის პანელი','განაცხადები და მათი სტატუსი'],couple:['წყვილის ანგარიში','საერთო გეგმები და მოგონებები'],random:['🎲 შემირჩიე პაემანი','მითხარი პრეფერენციები — მე შევარჩევ'],'ai-planner':['✨ პაემნის დამგეგმავი','მომიყევი რა გინდა — შევადგინოთ გეგმა'],games:['თამაშები','ითამაშე ინტერნეტის გარეშეც'],assistant:['ასისტენტი','აღმოაჩინე ახალი იდეები'],notifications:['შეტყობინებები','შენი სიახლეები ერთ სივრცეში'],archive:['არქივი','შენი შენახული მოგონებები'],suggest:['ბიზნესის დამატება','უფასო განაცხადი'],subscription:['ჩემი გამოწერა','სტატუსი, გეგმები და გადახდები'],map:['📍 რუკა',venues.length+' ადგილი რუკაზე']}
  if(sub[page])return smallHead(...sub[page])
  return head()
 }
 function gamesHub(){
  return [['snake','🐍','გველეშაპი','კლასიკური გველი'],['marble','🔮','მარმარილოს გზა','შეაგროვე ოქროს ბურთები']].map(([k,emoji,t,d])=>box('<span>'+emoji+'</span><div><b>'+t+'</b><p>'+d+'</p><small>🏆 რეკორდი: '+(db.scores['games/'+k]||0)+'</small></div>'+link('games/'+k,icon('play')+' თამაში','play-btn'),'game-tile')).join('')+entry('games','download','ოფლაინ რეჟიმი').replace('#games','/offline/')
 }

 const mapLink=v=>`<a class="entry" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([v.name,v.address,v.city,'Georgia'].join(', '))}" target="_blank" rel="noopener noreferrer">${icon('map-pin')} ${safe(v.address)}, ${safe(v.city)} ↗</a>`
 const cats=()=>['',...new Set(venues.map(v=>v.category))]

 const discount=v=>Math.max(0,...(v.offers||[]).map(o=>Number(o.discount)))
 const moods=()=>[...new Set(ideas.map(x=>x.guide?.mood).filter(Boolean))]
 const cities=()=>[...new Set(venues.map(v=>v.city))]
 const matches=(x,key)=>!key||x.guide?.mood===key||(!x.stops&&ideas.some(i=>i.guide?.mood===key&&i.stops.some(s=>s.venue_id===x.id)))
 function options(key,label,values){
  return `<select aria-label="${label}" onchange="liveWamo.facet('${key}',this.value)"><option value="">${label}</option>${values.map(v=>`<option ${filters[key]===v?'selected':''}>${safe(v)}</option>`).join('')}</select>`
 }
 function refine(){
  return '<div class="refine">'+options('city','ქალაქი',cities())+options('mood','განწყობა',moods())+
   options('sort','დალაგება',['სახელით','ფასდაკლებით',...(['feed','search'].includes(page)?['ფასით','ხანგრძლივობით']:[])])+'</div>'+
   '<div class="scroll">'+[['grid','layout-grid','ბადე'],['list','list','სია'],['map','map','რუკა']].map(([v,i,t])=>btn(icon(i)+t,"liveWamo.facet('layout','"+v+"')",layout()===v?'selected':'')).join('')+
   btn(icon('rotate-ccw')+' გასუფთავება','liveWamo.clear()')+'</div>'
 }
 function layout(){return filters.layout||(page==='map'?'map':'grid')}
 function result(){
  let xs=page==='feed'?ideas:page==='places'||page==='map'||page==='deals'?venues:all
  const terms=(filters.q||'').toLowerCase().trim().split(/\s+/)
  xs=xs.filter(x=>{
   const stops=x.stops||[],vs=stops.length?stops.map(venue):[x]
   const haystack=[x.title,x.description,...Object.values(x.guide||{}),...stops.map(s=>s.activity),...vs.flatMap(v=>[v.name,v.category,v.city,v.address,...v.offers.map(o=>o.title)])].join(' ').toLowerCase()
   return terms.every(q=>haystack.includes(q))&&vs.some(v=>(!filters.cat||v.category===filters.cat)&&(!filters.city||v.city===filters.city))&&
    matches(x,filters.mood)&&(page!=='deals'||discount(x)>0)&&
    (!filters.maxCost||(x.budget!=null&&x.budget<=+filters.maxCost))&&(!filters.maxTime||x.minutes<=+filters.maxTime)&&
    (!filters.minStops||stops.length>=+filters.minStops)
  })
  if(filters.sort==='სახელით')xs.sort((a,b)=>name(a).localeCompare(name(b),'ka'))
  if(filters.sort==='ფასით')xs.sort((a,b)=>(a.budget??Infinity)-(b.budget??Infinity))
  if(filters.sort==='ხანგრძლივობით')xs.sort((a,b)=>(a.minutes??Infinity)-(b.minutes??Infinity))
  const best=x=>x.stops?Math.max(...x.stops.map(s=>discount(venue(s)))):discount(x)
  if(filters.sort==='ფასდაკლებით')xs.sort((a,b)=>best(b)-best(a))
  if(!xs.length)return empty()
  if(layout()==='map'){
   const vs=[...new Set(xs.flatMap(x=>x.stops?x.stops.map(venue):[x]))]
   return '<div id="map-frame"><button class="map-start" onclick="liveWamo.mapAt(\''+vs[0].id+'\')">'+icon('map-pin')+' რუკის გახსნა · '+safe(vs[0].city)+'</button></div>'+vs.map(v=>box(link(path(v),'<b>'+name(v)+'</b>')+mapLink(v)+btn(icon('map')+' რუკაზე ნახვა',"liveWamo.mapAt('"+v.id+"')"))).join('')
  }
  if(page==='deals')return xs.flatMap(v=>v.offers.map(o=>offer(v,o))).join('')
  if(layout()==='list')return xs.map(x=>link(path(x),image(x)+'<div><b>'+name(x)+'</b>'+summary(x)+'</div>'+icon('chevron-right'),'story-row')).join('')
  return '<div class="between section"><b>შედეგები</b><small>'+xs.length+' შედეგი</small></div>'+cards(xs)
 }
 const upcoming=()=>[...db.dates,...couples.dates.map(d=>d.plan)].filter(e=>!e.done&&e.when>=stamp().slice(0,16)).sort((a,b)=>a.when.localeCompare(b.when))
 function nextDates(count){
  return upcoming().slice(0,count).map(e=>link('calendar',icon('calendar-days')+'<div><small>'+safe(e.when.replace('T',' '))+'</small><b>'+safe(e.heading||all.find(x=>x.id===e.key)?.name||'პაემანი')+'</b></div>'+icon('chevron-right'),'story-row next-date')).join('')
 }
 function notices(){
  const offers=venues.flatMap(v=>v.offers.map(o=>offer(v,o)))
  const notice=(p,i,t,d)=>link(p,'<span>'+icon(i)+'</span><div><b>'+t+'</b><p>'+d+'</p></div>','notice')
  return (nextDates(10)||notice('feed','calendar-heart','დაგეგმე პაემანი','აღმოაჩინე იდეები და დაამატე კალენდარში'))+
   notice('favorites','heart','შენი ფავორიტები',db.saved.length+' შენახული იდეა და ადგილი')+
   notice('deals','ticket-percent','წამოს შეთავაზებები',offers.length?offers.length+' მოქმედი შეთავაზება':'ახალი ფასდაკლებები აქ გამოჩნდება')+offers.join('')
 }
 function progress(){
  const done=db.dates.filter(x=>x.done),rated=done.filter(x=>Number.isInteger(x.rating)&&x.rating>=1&&x.rating<=5)
  return stats([[db.saved.length,'რჩეული'],[done.length,'დასრულებული'],[rated.length?(rated.reduce((n,e)=>n+Number(e.rating),0)/rated.length).toFixed(1)+' ★':'—','საშუალო შეფასება']])+(page==='profile'&&done.length?box(icon('award')+' '+(done.length>=10?'პაემნების ექსპერტი':done.length>=3?'მკვლევარი':'პირველი პაემანი')):'')
 }
 function finish(e,i){
  return '<div class="story-actions">'+btn(icon(e.done?'rotate-ccw':'check-circle')+(e.done?'გეგმებში დაბრუნება':'დასრულება'),'liveWamo.complete('+i+')')+
   (e.done?'<div class="rating">'+[1,2,3,4,5].map(n=>'<button aria-label="'+n+' ვარსკვლავი" class="'+(n<=e.rating?'rated':'')+'" onclick="liveWamo.complete('+i+','+n+')">'+icon('star')+'</button>').join('')+'</div>':'')+'</div>'
 }
 function planner(){
  return ''+
   box(`<form id="route-plan" onsubmit="event.preventDefault();liveWamo.buildRoute(this)">
   <textarea name="wishes" maxlength="300" placeholder="მაგ: ხვალ საღამოს მინდა რომანტიკული პაემანი 150 ლარის ფარგლებში"></textarea>
   <div class="prompts">${['რომანტიკული საღამო','იაფი პაემანი 60 ლარამდე','გასეირნება და ყავა'].map((t,i)=>`<button type="button" onclick="this.form.wishes.value=this.textContent;this.form.budget.value='${[150,60,''][i]}'">${t}</button>`).join('')}</div><details><summary>პირობების შერჩევა</summary>
   <label>ქალაქი<select name="city">${cities().map(x=>'<option>'+safe(x)+'</option>').join('')}</select></label>
   <label>განწყობა<select name="mood"><option value="">ყველა</option>${moods().map(x=>'<option>'+safe(x)+'</option>').join('')}</select></label>
   <label>გაჩერებები<select name="count">${[3,4,5,2,1].map(n=>'<option '+(n===Math.min(3,venues.length)?'selected':'')+'>'+n+'</option>').join('')}</select></label>
   ${input('budget','მაქსიმალური ბიუჯეტი ორისთვის (₾)','number','',false)}
   ${input('minutes','მაქსიმალური დრო (წუთი)','number','',false)}
   </details><button class="cta">${icon("wand-sparkles")} დაგეგმე</button></form>`)+
   '<div id="route-answer">'+blank('sparkles','შეიყვანე იდეა','შეარჩიე განწყობა, დრო და ბიუჯეტი.')+'</div>'+buildDay()+entry('assistant','messages-square','წამოს ასისტენტი')
 }
 let proposed
 function buildRoute(form){
  const f=Object.fromEntries(new FormData(form)),count=Number(f.count)
  const cap=f.wishes.match(/(\d+)\s*(?:₾|ლარ)/)
  if(!f.budget&&cap)f.budget=cap[1]
  const keywords=f.wishes.trim().toLowerCase().split(/\s+/).filter(w=>w.length>2&&!/^\d/.test(w))
  const wanted=x=>!keywords.length||keywords.some(k=>[x.title,x.name,x.description,x.category,x.guide?.mood,...(x.stops||[]).flatMap(s=>[s.activity,venue(s).name,venue(s).category])].join(' ').toLowerCase().includes(k))
  const pool=ideas.filter(x=>wanted(x)&&matches(x,f.mood)&&x.stops.every(s=>venue(s).city===f.city))
  const fits=stops=>(!f.budget||stops.every(s=>s.budget!=null)&&stops.reduce((a,s)=>a+s.budget,0)<=+f.budget)&&
    (!f.minutes||stops.reduce((a,s)=>a+s.minutes+s.travel,0)<=+f.minutes)
  const picked=pool.find(x=>x.stops.length===count&&fits(x.stops))
  const stops=picked?[...picked.stops]:[]
  if(!picked){
   const choices=pool.flatMap(x=>x.stops)
   if(!f.mood&&!f.budget)for(const v of venues.filter(v=>wanted(v)&&v.city===f.city))choices.push({venue_id:v.id,activity:'ვიზიტი · '+v.name,minutes:60,budget:null})
   for(const s of choices.sort((a,b)=>(a.budget??Infinity)-(b.budget??Infinity))){
    if(stops.length>=count)break
    if(stops.some(x=>x.venue_id===s.venue_id))continue
    const next={...s,travel:stops.length?15:0}
    if(fits([...stops,next]))stops.push(next)
   }
  }
  proposed=stops
  const target=$('#route-answer')
  if(stops.length!==count)form.querySelector('details').open=true
  target.innerHTML=stops.length===count?box('<h2>'+safe(picked?.title||f.city)+'</h2><small>'+(picked?'კატალოგის გეგმა':'დრო სავარაუდოა. გადაამოწმე მარშრუტი და სამუშაო საათები.')+'</small>'+
   timeline(stops,'10:00')+btn('შეცვლა და შენახვა','liveWamo.useRoute()','cta')):box('ამ პირობებით საკმარისი ადგილები ვერ მოიძებნა. შეცვალე ბიუჯეტი ან გაჩერებების რაოდენობა.')
  icons();target.scrollIntoView({block:'start'})
 }
 function assistant(){
  return '<div id="advice"></div><div id="catalog-chat">'+box(icon('sparkles')+'<h2>გამარჯობა! რით დაგეხმარო?</h2><p>მოძებნე ადგილი, აქტივობა ან იდეა კატალოგში.</p><div class="prompts">'+
   ['რომანტიკული პაემანი','გასეირნება','კაფე'].map(t=>btn(t,"liveWamo.prompt(this.textContent)")).join('')+'</div>','bot-hello')+
   '<div id="answer"></div><form id="chat-line" onsubmit="event.preventDefault();liveWamo.ask(this)"><input name="q" placeholder="მომწერე შეტყობინება…" required aria-label="შეტყობინება"><button class="circle accent-btn" aria-label="გაგზავნა">'+icon('send')+'</button></form></div>'
 }
 function dateFilters(){
  return `<div class="day-values">${[['maxCost',tr('მაქს. ₾ / 2','Max ₾ / 2','До ₾ / 2')],['maxTime',tr('მაქს. წუთი','Max min','До минут')],['minStops',tr('მინ. ადგილები','Min stops','Мин. мест')]].map(([k,label])=>`<label>${label}<input type="number" min="0" value="${safe(filters[k])}" oninput="liveWamo.limit('${k}',this.value)"></label>`).join('')}</div>`+
  buildDay()
 }
 const buildDay=()=>btn(icon('plus')+tr('შექმენი პაემანი','Build a date','Создать свидание'),'liveWamo.custom()','primary')
 function browse(){
  const t={deals:'წამოს შეთავაზებები',places:'ადგილები',search:'ძებნა',feed:tr('პაემნის იდეები','Date ideas','Идеи свиданий'),map:'რუკა'}[page]
  return (page==='places'?headline('აღმოაჩინე ადგილები','სად წავიდეთ?','რესტორნები, კაფეები, ბუნება, კულტურა და სხვა'):page==='search'?headline('აღმოაჩინე',t):page==='map'||page==='deals'?'':title(t))+`<div class="search">${icon('search')}<input type="search" aria-label="ძებნა" placeholder="მოძებნე ადგილი, იდეა, მისამართი…" value="${safe(filters.q)}" oninput="liveWamo.search(this.value)"></div>`+
  `<div class="scroll">${cats().map((c,i)=>btn(safe(c||'ყველა'),`liveWamo.category(${i})`,(filters.cat||'')===c?'selected':'')).join('')}</div>`+
  (page==='search'?'<details class="fold"><summary>ფილტრები</summary>'+refine()+'</details>':refine())+(page==='feed'?dateFilters():page==='search'?'<details><summary>ბიუჯეტი და დრო</summary>'+dateFilters()+'</details>':'')+
  (page==='feed'&&!ideas.length?box(tr('პირველი იდეები მალე გამოჩნდება.','Date ideas are coming soon.','Скоро здесь появятся идеи.')+entry('places','map-pin','ადგილები')):`<div id="results">${result()}</div>`)+
  (page==='search'?'<div id="story-preview"></div>'+entry('deals','tag','წამოს შეთავაზებები')+entry('random','dices','შემირჩიე პაემანი')+entry('ai-planner','sparkles','დაგეგმე'):'')
 }
 const offer=(v,o)=>box(`<strong class="gold">−${o.discount}% · ${safe(o.title)}</strong><p>${safe(o.terms)}</p><small>${o.starts_on} — ${o.ends_on}</small>`+link(path(v),name(v)+' →','pink'))

const stopCount=n=>n===1?tr("1 გაჩერება","1 stop","1 место"):n+tr(' გაჩერება',' stops',' мест')
 const mins=n=>Math.floor(n/60)?Math.floor(n/60)+tr(' სთ ',' h ',' ч ')+(n%60?mins(n%60):''):n+tr(' წთ',' min',' мин')
 const money=n=>n==null?tr('ფასი უცნობია','Price unknown','Цена неизвестна'):'≈ ₾'+n
 function timeline(stops,start){
  let elapsed=0
  return `<div class="journey">${stops.map((s,i)=>{
   const v=venue(s)
   elapsed+=s.travel
   const from=dayTime(start,elapsed)
   elapsed+=s.minutes
   return (s.travel?`<small class="transfer">${icon('route')} ${mins(s.travel)} · ${tr('გზა','Transfer','В пути')}</small>`:'')+
    box(`<div class="between"><b class="pink">${from} – ${dayTime(start,elapsed)}</b><small>${money(s.budget)}</small></div>`+
    (v?link(path(v),image(v)+`<b>${i+1}. ${name(v)}</b>${icon('chevron-right')}`,'stop-place'):`<p>${tr('ადგილი მიუწვდომელია','Place unavailable','Место недоступно')}</p>`)+
    `<p class="live-description">${safe(s.activity)}</p>`+(v?mapLink(v):''))
  }).join('')}</div>`
 }
 function detail(){
  const x=all.find(i=>i.id===id)
  if(!x)return backBtn()+empty()+entry('feed','heart','იდეები')
  const route=x.stops||[],g=x.guide||{}
  const photos=[x,...new Set(route.map(venue).filter(v=>v.photo_size))]
  const photoIndex=photos[filters.slide]?filters.slide:0
  const hero=`<div class="hero cover">${image(photos[photoIndex])}<div class="between top">${backBtn()}<div class="row">${favorite(x)}${btn(icon("share-2"),"liveWamo.share()","circle")}</div></div><div><small>${safe(g.mood)||status(x)}</small><h1>${name(x)}</h1>${summary(x)}</div></div>`+
   `<div class="scroll">${btn(icon('expand')+' '+(photoIndex+1)+' / '+photos.length,'liveWamo.zoom()')}${photos.length>1?photos.map((v,n)=>btn(image(v),`liveWamo.slide(${n})`,'day-thumb'+(photoIndex===n?' selected':''))).join(''):''}${photos[photoIndex].photo_size==null?`<small>${tr('საილუსტრაციო ფოტო','Illustrative image','Иллюстрация')}</small>`:''}</div>`
  const customize=btn(icon('sliders-horizontal')+tr('დაგეგმე შენი დღე','Customize your day','Настроить день'),`liveWamo.custom('${x.id}')`,'primary')
  const add=btn(icon('calendar-plus')+' კალენდარში დამატება',`liveWamo.plan('${x.id}')`,'cta')
  if(!route.length){
   const linked=ideas.filter(i=>i.stops.some(s=>s.venue_id===x.id))
   return hero+mapLink(x)+(x.hours?box(icon('clock')+' '+safe(x.hours)):'')+(x.phone?'<a class="entry" href="tel:'+safe(x.phone.replace(/[^+0-9]/g,''))+'">'+icon('phone')+' '+safe(x.phone)+'</a>':'')+`<a class="entry" href="${safe(x.source)}" rel="noopener noreferrer" target="_blank">${icon('external-link')} ${tr('ოფიციალური გვერდი','Official site','Официальный сайт')}</a>`+
    customize+x.offers.map(o=>offer(x,o)).join('')+
    `<h2>${tr('პაემნები ამ ადგილით','Dates with this stop','Свидания с этим местом')}</h2>`+
    (linked.length?cards(linked):entry('feed','heart',tr('ყველა პაემანი','Explore dates','Все свидания')))+add
  }
  const related=ideas.filter(y=>y.id!==x.id&&((g.mood&&g.mood===y.guide.mood)||y.stops.some(s=>route.some(r=>venue(r).category===venue(s).category)))).slice(0,4)
  const text=(label,value)=>value?`<h2>${label}</h2><p class="live-description">${safe(value)}</p>`:''
  return hero+`<div class="price"><div class="eyebrow">${tr('სავარაუდო ფასი ორისთვის','Estimated total for two','Ориентир на двоих')}</div><strong>${money(x.budget)}</strong></div>`+
   stats([[g.start||'10:00',tr('დასაწყისი','Start','Начало')],[mins(x.minutes),tr('ხანგრძლივობა','Duration','Длительность')],[route.length,tr('ადგილები','Stops','Места')]])+
   text('აღწერა',x.description)+text(tr('სირთულე','Difficulty','Сложность'),g.difficulty)+customize+
   `<h2>${tr('დღის გეგმა','Your itinerary','План дня')}</h2>`+timeline(route,g.start)+
   text('რა შედის',g.included)+text('რა წაიღოთ',g.bring)+text('საუკეთესო დრო',g.tips)+add+
   (related.length?'<h2>მსგავსი იდეები</h2>'+cards(related):'')+
   `<div class="between dock"><b>${money(x.budget)}</b>${customize}${btn(icon('calendar-plus'),`liveWamo.plan('${x.id}')`,'circle')}</div>`
 }
 function custom(key,index=-1,shared=null,seed=null){
  const old=shared?.plan||db.dates[index],x=all.find(i=>i.id===(old?.key||key))
  const when=old?.when||((filters.day||today())+'T'+(x?.guide?.start||'10:00'))
  modal(tr('დაგეგმე შენი დღე','Customize your day','Настроить день'),`<small>${shared?couples.label():local()}</small><form id="customDay">
   ${input('heading',tr('სათაური','Date title','Название'),'text',old?.heading||seed?.heading||x?.title||x?.name||'')}
   ${input('day',tr('თარიღი','Date','Дата'),'date',when.slice(0,10))}
   ${input('start',tr('დასაწყისი','Start','Начало'),'time',when.slice(11,16))}
   <div class="day-builder"></div>${input('note','შენიშვნა','text',old?.note,false)}<button class="cta">${shared?couples.label():"კალენდარში დამატება"}</button></form>`)
  const form=$('#customDay'),f=form.elements
  const read=dayEditor(form.querySelector('.day-builder'),venues,seed?.stops||old?.stops||x?.stops||(x?[{venue_id:x.id,activity:x.name}]:[]),f.start,undefined,tr)
  form.onsubmit=e=>{
   e.preventDefault()
   const stops=read()
   if(!f.heading.value.trim()||stops.some(s=>!s.activity))return toast(tr('შეავსეთ ველები','Enter a title and activity at each stop','Заполните поля'))
   const row={heading:f.heading.value.trim(),when:f.day.value+'T'+f.start.value,note:f.note.value,key:x?.id,stops}
   if(shared){
    const button=form.querySelector('.cta')
    button.disabled=true
    couples.run(shared.id?'edit':'add',{...shared,plan:row}).finally(()=>button.disabled=false)
   }else saveDate(row,index)
  }
 }
 function saveDate(row,i){
  if(i===-1)db.dates.push(row);else db.dates[i]={...db.dates[i],...row}
  db.dates.sort((a,b)=>a.when.localeCompare(b.when));save();sheet.close()
  if(page==='calendar'){filters.day=null;filters.past=!!row.done;paint(false)}else go('calendar')
 }
function plan(key,index=-1){
 const old=db.dates[index]
 if(old?.stops||(!key&&!old))return custom(key,index)
 if(!all.length)return go('places')
 modal('ჩემი პაემნები',`<small>${local()}</small><form onsubmit="event.preventDefault();liveWamo.schedule(this,${index})"><select name="place">${all.map(x=>`<option value="${x.id}" ${x.id===(old?.key||key)?'selected':''}>${name(x)}</option>`).join('')}</select>`+
  input('when','თარიღი და დრო','datetime-local',old?.when||((filters.day||today())+'T'+(ideas.find(i=>i.id===key)?.guide.start||'18:00')))+input('note','შენიშვნა','text',old?.note,false)+'<button class="cta">შენახვა</button></form>')
}
function sharedCalendar(){
 if(!couples.linked)return ''
 return box(`<div class="between"><h2>${icon('heart')} ${couples.label()}</h2>${btn(icon('refresh-cw'),'couples.refresh()','circle')}</div>`+
 btn(icon('plus')+tr('საერთო პაემანი','New shared date','Общее свидание'),"liveWamo.custom(null,-1,{})",'primary')+
 couples.dates.map(({plan:e},i)=>{
  if(filters.day&&!e.when.startsWith(filters.day))return ''
  return box(`<small>${safe(e.when.replace('T',' '))}</small><h2>${safe(e.heading)}</h2>`+timeline(e.stops,e.when.slice(11,16))+
   `<p>${safe(e.note)}</p>`+btn(icon('pencil'),`liveWamo.custom(null,-1,couples.dates[${i}])`)+btn(icon('trash-2'),`couples.remove(${i})`))
 }).join(''))
}
function budgetSummary(){
 const planned=db.dates.filter(e=>!e.done&&e.stops?.length&&(!filters.day||e.when.startsWith(filters.day)))
 if(!planned.length)return ''
 const stops=planned.flatMap(e=>e.stops)
 const known=stops.filter(s=>s.budget!=null)
 return box('<small>დაგეგმილი პაემნების სავარაუდო ბიუჯეტი ორისთვის</small><h2>'+ (known.length?'₾'+known.reduce((a,s)=>a+s.budget,0):'ფასი უცნობია')+'</h2>'+(known.length!==stops.length?'<small>უცნობი ფასები ჯამში არ შედის</small>':''))
}
function diary(){
 const completed=db.dates.filter(d=>d.done).length
 const past=!!filters.past
 const total=db.dates.length+couples.dates.length
 const bar=headline('კალენდარი','ჩემი პაემნები',(total-completed)+' დაგეგმილი · '+completed+' დასრულებული',btn(icon('plus'),'liveWamo.plan()','circle accent-btn'))+
 '<div class="segments">'+[false,true].map((x,i)=>btn(i?'დასრულებული':'დაგეგმილი',"liveWamo.stage("+x+")",past===x?'chosen':'')).join('')+'</div>'
 if(!total)return bar+blank('calendar-heart','ჯერ არ გაქვს დაგეგმილი პაემანი','აირჩიე იდეა ან შექმენი საკუთარი გეგმა')+sharedCalendar()+entry('feed','heart','პაემნის იდეები')
 return bar+month([...db.dates.filter(d=>!!d.done===past),...(past?[]:couples.dates.map(d=>d.plan))])+(past?progress():budgetSummary()+sharedCalendar())+
 (couples.linked?'<h2>'+tr('პირადი','Private','Личное')+'</h2>':'')+
  db.dates.map((e,i)=>{
   if(!!e.done!==past)return ''
   if(filters.day&&!e.when.startsWith(filters.day))return ''
   const x=all.find(item=>item.id===e.key)
   return box(`<small>${safe(e.when.replace('T',' '))}</small>`+(e.heading?`<h2>${safe(e.heading)}</h2>`:x?entry(path(x),'heart',name(x)):tr('აღარ არის ხელმისაწვდომი','No longer listed','Недоступно'))+
   (e.stops?timeline(e.stops,e.when.slice(11,16)):'')+`<p>${safe(e.note)}</p>`+finish(e,i)+btn(icon('pencil'),`liveWamo.plan(null,${i})`)+btn(icon('trash-2'),`liveWamo.remove(${i})`)+(couples.linked?btn(icon('heart')+tr('ასლის გაზიარება','Share a copy','Поделиться копией'),`liveWamo.shareCopy(${i})`):''))
  }).join('')+(!db.dates.length?entry('places','map-pin','ადგილები'):'')
}
function menu(){
 return `<aside id="main-menu" hidden>${link('home','<img src="assets/logo.svg" alt="">წამო','brand')}${[...tabs,['feed','sparkles','პაემნის იდეები'],['suggest','store','ადგილის დამატება'],['business-panel','briefcase','ბიზნესის პანელი'],['couple','heart','წყვილის ანგარიში'],['deals','tag','წამოს შეთავაზებები'],['random','dices','შემირჩიე პაემანი'],['map','map','რუკა'],['favorites','bookmark','ფავორიტები'],['games','gamepad-2','თამაშები'],['subscription','crown','ჩემი გამოწერა'],['settings','settings','პარამეტრები']].map(([p,i,t,e,r])=>drawerItem(p,i,e?tr(t,e,r):t)).join('')}<a href="/manage">${icon('shield')} ${tr('მართვა','Manage','Управление')}</a></aside>`
}
function profileLive(){
 return `<div class="profile-space">${accounts.panel()}${progress()}
 <div class="partner-area">${couples.panel()}</div>
 <div class="person-menu">${entry('archive','images','ჩემი არქივი')}${entry('subscription','crown','ჩემი გამოწერა')}${entry('games','gamepad-2','თამაშები')}
 ${entry('settings','settings',tr('პარამეტრები','Settings','Настройки'))}
 ${entry('onboarding','sparkles','წამო')}
 <a class="entry" href="/manage">${icon('shield')}<b class="grow">${tr('მართვა','Manage','Управление')}</b>${icon('chevron-right')}</a></div>
 <section class="appearance"><div><h2>ლოგო</h2><div class="row">${[0,35,295].map((deg,i)=>'<button class="circle" aria-label="'+['ვარდისფერი','ოქროსფერი','იისფერი'][i]+'" onclick="liveWamo.logo('+deg+')"><img width="28" height="28" src="/assets/logo.svg" alt="" style="filter:hue-rotate('+deg+'deg)"></button>').join('')}</div></div><div><h2>${tr('ენა','Language','Язык')}</h2>${languages()}</div>
 <div><h2>${tr('თემა','Theme','Тема')}</h2>${themes()}</div></section></div>`
}
async function folders(){
 const target=$('#saved-folders')
 const items=all.filter(x=>db.saved.includes(x.id))
 if(!items.length){target.innerHTML=blank('heart','ჯერ არაფერი გაქვს შენახული','შეინახე პაემნის იდეები და ადგილები')+entry('feed','heart','იპოვე იდეა');icons();return}
 let map
 try{map=new Map((await stories.call('folders')).map(row=>[row.item,row.folder]))}
 catch{target.innerHTML=cards(items);icons();return}
 if(!target.isConnected)return
 const names=[...new Set(items.map(x=>map.get(x.id)).filter(Boolean))]
 if(!names.includes(filters.folder))filters.folder=''
 target.innerHTML=options('folder','ყველა საქაღალდე',names)+items.filter(x=>!filters.folder||map.get(x.id)===filters.folder).map(x=>
 '<div class="folder-line">'+link(path(x),image(x)+'<div><b>'+name(x)+'</b><small>'+safe(map.get(x.id)||'საქაღალდის გარეშე')+'</small></div>','story-row')+
 '<button aria-label="საქაღალდე" data-item="'+x.id+'" class="circle">'+icon('folder-pen')+'</button>'+favorite(x)+'</div>').join('')
 target.querySelectorAll('[data-item]').forEach(el=>el.onclick=()=>{
  const item=el.dataset.item
  modal('საქაღალდე','<form id="folder-form"><label>სახელი<input maxlength="60" name="folder" list="folder-names" value="'+safe(map.get(item))+'"></label><datalist id="folder-names">'+names.map(n=>'<option value="'+safe(n)+'"></option>').join('')+'</datalist><small>საქაღალდიდან ამოსაღებად სახელი წაშალე.</small><button class="cta">შენახვა</button></form>')
  $('#folder-form').onsubmit=async e=>{
   e.preventDefault()
   const folder=e.currentTarget.elements.folder.value.trim()
   try{await stories.call('folders',{item,folder});filters.folder=folder;paint(false)}catch{toast('ვერ შეინახა')}
  }
 })
 icons()
}
const priceBands=['₾0–50','₾50–100','₾100–200','₾200+']
const durationBands=['1 საათი','2–3 საათი','ნახევარი დღე','სრული დღე']
const moodBands=['💗 რომანტიკა','🌄 თავგადასავალი','🌿 მშვიდი','🤩 სახალისო','🍷 ლუქსი','🎉 აქტიური','📖 სასწავლო','🌙 ღამე']
function choices(k,t,list){
 return box('<b>'+t+'</b><div class="choice-grid">'+list.map((v,i)=>btn(safe(v),"liveWamo.facet('"+k+"',"+(filters[k]===i?'null':i)+")",filters[k]===i?'chosen':'')).join('')+'</div>','choice-panel')
}
function pick(){
 return choices('price','ბიუჯეტი',priceBands)+choices('vibe','განწყობა',moodBands)+choices('time','დრო',durationBands)+
 btn(icon('dices')+' შემირჩიე პაემანი','liveWamo.pick()','cta')+
 '<div id="match">'+blank('heart','მონიშნე სასურველი პირობები','შეგიძლია რამდენიმე ველი ცარიელი დატოვო')+'</div>'+buildDay()
}
function surprise(){
 const range=[[0,50],[50,100],[100,200],[200,Infinity]][filters.price]
 const time=[[0,60],[61,180],[181,360],[361,Infinity]][filters.time]
 const mood=['რომანტ','თავგადას','მშვიდ','სახალის','ლუქს','აქტიურ','სწავლ','ღამე'][filters.vibe]
 const pool=(ideas.length?ideas:venues).filter(x=>(!range||x.budget!=null&&x.budget>=range[0]&&x.budget<=range[1])&&
  (!time||x.minutes>=time[0]&&x.minutes<=time[1])&&(!mood||[x.guide?.mood,x.description,x.category,x.title].join(' ').includes(mood)))
 const available=pool.length>1?pool.filter(x=>x.id!==filters.last):pool
 const x=available[Math.floor(Math.random()*available.length)]
 filters.last=x?.id
 $('#match').innerHTML=x?box(tile(x)+btn('კალენდარში დამატება',"liveWamo.plan('"+x.id+"')",'cta')):empty()
 icons();$('#match').scrollIntoView({block:'nearest'})
}
function offersPage(){
 const list=venues.filter(v=>discount(v)>0).sort((a,b)=>discount(b)-discount(a))
 const sales=list.flatMap(v=>v.offers.map(o=>({v,o}))).filter(({o})=>o.discount>=(filters.percent||0))
 return headline('წამო გამოცდილებისთვის','ფასდაკლებები','ექსკლუზიური ფასდაკლებები პაემნებზე')+
 stats([[list.reduce((n,v)=>n+v.offers.length,0),'აქტიური შეთავაზება'],[discount(list[0]||{})+'%','მაქს. ფასდაკლება'],[list.length,'ადგილი']])+
 '<div class="scroll topics">'+[0,10,20,30].map(n=>btn(n?n+'%+':'ყველა',"liveWamo.facet('percent',"+n+")",(filters.percent||0)===n?'selected':'')).join('')+'</div>'+
 (sales.length?heroCard(sales[0].v)+'<div class="between section"><b>ყველა შეთავაზება</b><small>'+sales.length+' შედეგი</small></div>'+sales.map(({v,o})=>link(path(v),image(v)+'<div><b>'+safe(o.title)+'</b><small>'+name(v)+'</small><strong>−'+o.discount+'%</strong></div>'+arrow(),'story-row rank')).join(''):blank('ticket-percent','ამჟამად შეთავაზებები არ არის','აქ გამოჩნდება დადასტურებული ფასდაკლებები.'))+
 '<details><summary>დამატებითი ფილტრები</summary>'+browse()+'</details>'
}

const screens={
 'business-panel':()=>box('<b>ბიზნესის დამატება უფასოა</b><p>ინფორმაციას გამოქვეყნებამდე გადავამოწმებთ. ფასდაკლება ცალკე დასტურდება.</p>','biz-info')+'<div id="stories"></div>'+link('suggest',icon('plus')+' ბიზნესის დამატება','cta'),
 couple:()=>couples.panel()+(couples.linked?entry('together','images','საერთო მოგონებები'):''),
 'for-business':stories.page,ideas:browse,community:stories.page,archive:stories.page,together:stories.page,post:stories.page,suggest:stories.page,
 subscription:()=>membership.page(),
 home,places:browse,search:browse,map:browse,feed:browse,date:detail,business:detail,
 random:pick,'ai-planner':planner,assistant,calendar:diary,profile:profileLive,settings:accounts.settings,
 favorites:()=>headline('შენახული','ჩემი ფავორიტები',db.saved.length+' შენახული',btn(icon('plus'),'go("search")'.replaceAll('"',"'"),'circle'))+'<div id="saved-folders">იტვირთება…</div>',
 deals:offersPage,
 notifications:notices,
 games:gamesHub,'games/snake':()=>gamePage(),'games/marble':()=>gamePage(),
 onboarding:()=>welcome(),intro:()=>welcome(),setup:()=>welcome(),
 admin:()=>'<a class="cta" href="/manage">Manage</a>'
}
function paint(reset=true){
 const route=location.hash.slice(1),[first,key]=route.split('/')
 if(stopGame)stopGame()
 sheet.close()
 page=Object.hasOwn(screens,route)?route:Object.hasOwn(screens,first)?first:'home'
 if(page==='for-business')page='suggest'
 if(page==='ideas')page='feed'
 id=key
 if(reset){restoreRoute();seen.push(page)}
 document.documentElement.className=db.theme
 document.documentElement.lang=['ka','en','ru'][db.lang]
 const gate=loading?'<main><img class="portrait" src="/assets/logo.svg" alt="Wamo"></main>':accounts.gate()
 if(gate){app.innerHTML=gate;icons();scrollTo(0,0);return}
 const standalone=['onboarding','intro','setup'].includes(page)
 const body=failed?box(btn(tr('სცადე ხელახლა','Retry','Повторить'),'liveWamo.sync()')):loading?box(tr('იტვირთება…','Loading…','Загрузка…')):screens[page]()
 app.innerHTML=standalone?body:'<main data-page="'+page+'">'+top()+body+'</main>'+navigation()+(!['date','business','games/snake','games/marble','random','subscription','suggest'].includes(page)?dice():'')
 enhance();icons()
 const hue=Number(localStorage.getItem('wamoHue'))
 for(const img of document.querySelectorAll('header .brand img'))img.style.filter='hue-rotate('+hue+'deg)'
 if($('#saved-folders'))folders()
 if($('#advice'))stories.advice()
 if($('#stories'))stories.mount()
 if($('#story-preview'))stories.preview($('#story-preview'),filters.q||'')
 if(page==='subscription')membership.mount(true)
 if($('canvas'))previewGame()
 for(const el of app.querySelectorAll('button:not([aria-label])'))if(!el.textContent.trim())el.ariaLabel=el.querySelector('svg')?.getAttribute('data-lucide')||'Wamo'
 if(reset)scrollTo(0,routeY)
}
async function sync(){
 if(!accounts.ready){loading=false;if(!sheet.open)paint(false);return}
 const n=++request
 try{
  const get=async url=>{const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error();return r.json()}
  const [vs,xs]=await Promise.all([get('/api/venues'),get('/api/ideas')])
  if(n!==request)return
  venues=vs;ideas=xs.filter(x=>x.stops.every(s=>venue(s)));all=[...ideas,...venues];failed=false
 }catch{if(n!==request)return;failed=true}
 const first=!currentPath&&loading
 loading=false
 if(!sheet.open)paint(first)
}
let searchTimer
let pull
window.addEventListener('touchstart',e=>{
 pull=!sheet.open&&scrollY<=0&&accounts.ready&&e.touches.length===1&&['home','places','search','community','feed','favorites','archive','deals','map','notifications'].includes(page)&&!e.target.closest('input,textarea,select,.scroll,.rail')?e.touches[0]:null
},{passive:true})
window.addEventListener('touchend',e=>{
 const end=e.changedTouches[0]
 if(pull&&end&&end.clientY-pull.clientY>100&&Math.abs(end.clientX-pull.clientX)<45&&!sheet.open&&scrollY<=0){toast('განახლება…');sync()}
 pull=null
},{passive:true})
return {custom,logo(n){localStorage.setItem('wamoHue',n);paint(false)},buildRoute,useRoute(){custom(null,-1,null,{heading:'ჩვენი დღე',stops:proposed})},
prompt(q){const form=$('#chat-line');form.elements.q.value=q;this.ask(form)},
ask(form){
 const words=form.elements.q.value.toLowerCase().trim().split(/\s+/)
 const list=all.map(x=>{const text=[x.title,x.name,x.category,x.description,x.address,x.city,x.guide?.mood,...(x.stops||[]).map(s=>s.activity+' '+venue(s).name)].join(' ').toLowerCase()
 return {x,score:words.filter(w=>text.includes(w)).length}}).filter(k=>k.score).sort((a,b)=>b.score-a.score)
 $('#answer').innerHTML=box(safe(form.elements.q.value),'chat-question')+cards(list.slice(0,6).map(k=>k.x))+entry('ai-planner','sparkles','დღის დამგეგმავი');icons();$('#answer').scrollIntoView({block:'start'})
},
stage(v){filters.past=v;filters.day=null;paint(false)},complete(i,n){const e=db.dates[i];if(n)e.rating=n;else{e.done=!e.done;delete e.rating}save();paint(false)},
facet(k,v){filters[k]=v;paint(false)},
mapAt(key){
 const v=venues.find(x=>x.id===key),target=$('#map-frame')
 target.innerHTML='<iframe title="რუკა" referrerpolicy="no-referrer" src="https://maps.google.com/maps?output=embed&amp;q='+encodeURIComponent([v.name,v.address,v.city,'Georgia'].join(', '))+'"></iframe>'
 target.scrollIntoView({block:'center'})
},
shareCopy(i){
 const e=db.dates[i],x=all.find(v=>v.id===e.key)
 if(confirm(tr('გააზიარო ასლი შენიშვნებით?','Share a copy including the notes and all stops?','Поделиться копией с заметками?')))
 couples.run('add',{plan:{heading:e.heading||x?.title||x?.name||'Date',when:e.when,note:e.note||'',stops:e.stops||x?.stops||(x?[{venue_id:x.id,activity:x.name,minutes:60,travel:0,budget:null}]:[])}})
},async share(){
 const url=location.origin+location.pathname+'#'+path(all.find(x=>x.id===id))
 try{
  if(navigator.share)await navigator.share({title:'Wamo',url})
  else {await navigator.clipboard.writeText(url);toast(tr('ბმული დაკოპირდა','Link copied','Ссылка скопирована'))}
 }catch(e){if(e.name!=='AbortError')modal('Wamo','<p class="live-description">'+safe(url)+'</p>')}
},slide(n){filters.slide=n;paint(false)},zoom(){modal('',`<img class="day-zoom" src="${safe($('.cover img').src)}" alt="">`)},
limit(k,v){filters[k]=v;this.search(filters.q||'')},clear(){filters={};paint(false)},load,render:paint,menu,plan,sync,start(){paint();accounts.init().catch(()=>accounts.error()).finally(sync)
 window.addEventListener('focus',()=>{if(!loading&&!sheet.open&&page==='home'&&!$('.welcome-card'))sync()})
 document.addEventListener('visibilitychange',()=>{if(!$('.welcome-card')&&page!=='home'&&!document.hidden&&!sheet.open&&!$('form'))sync()})
 window.addEventListener('pageshow',e=>{if(e.persisted)sync()})
},like(key){const i=db.saved.indexOf(key);if(i<0)db.saved.push(key);else db.saved.splice(i,1);save();if($('#match .save')){$('#match .save').classList.toggle('liked',i<0);return}paint(false)},category(i){filters.cat=cats()[i];paint(false)},
search(q){filters.q=q;if(!$('#results'))return;$('#results').innerHTML=result();enhance();icons()
 if(page==='search'){clearTimeout(searchTimer);const old=$('#story-preview'),target=old.cloneNode(false);old.replaceWith(target);searchTimer=setTimeout(()=>{if(target.isConnected)stories.preview(target,q)},350)}},
schedule(form,i){
 const data=new FormData(form),row={key:data.get('place'),when:data.get('when'),note:data.get('note')}
 const date=ideas.find(x=>x.id===row.key)
 if(date){row.heading=date.title;row.stops=date.stops}
 saveDate(row,i)
},remove(i){if(confirm(localText('წაშლა')+'?')){db.dates.splice(i,1);save();paint(false)}},
pick:surprise}
}
const liveWamo=createLive()
