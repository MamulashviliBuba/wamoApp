const catalog=[]
const tabs=[['home','house','მთავარი','Home','Главная'],['places','map-pin','ადგილები','Places','Места'],['search','search','ძებნა','Search','Поиск'],['feed','heart','იდეები','Ideas','Идеи'],['calendar','calendar','პაემნები','Dates','Даты'],['profile','user','პროფილი','Profile','Профиль']]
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
 const tile=x=>`<div class="live-tile">${link(path(x),image(x)+`<article><b>${name(x)}</b>${summary(x)}</article>`,'card')}${favorite(x)}</div>`
 const empty=()=>box(tr('შედეგი ვერ მოიძებნა','No matches','Ничего не найдено'))
 const cards=xs=>xs.length?`<div class="grid">${xs.map(tile).join('')}</div>`:empty()
 const heroCard=x=>`<div class="slide">${link(path(x),image(x)+`<span class="badge">${status(x)}</span>${summary(x)}<h1>${name(x)}</h1>`,'hero')}${favorite(x)}</div>`
 const section=(text,url)=>`<div class="between section"><h2>${text}</h2>${link(url,'ყველა →','pink')}</div>`
 function home(){
  const focus=(ideas.length?ideas:venues).slice(0,4)
  return `<div class="between greet"><div><small>წამო${db.name?' · '+safe(db.name):''}</small><h1>სად წავიდეთ?</h1></div>${round('favorites','bookmark','ფავორიტები')}</div>`+
   (focus.length?`<div class="feature"><div class="rail">${focus.map(heroCard).join('')}</div><div class="dots">${focus.map((_,i)=>`<i class="${i?'':'current'}"></i>`).join('')}</div></div>`:empty())+
   `<div class="quick">${[['random','dices','სიურპრიზი'],['ai-planner','sparkles','დაგეგმე'],['deals','ticket-percent','აქციები'],['map','map','რუკა']].map(([p,i,t])=>link(p,icon(i)+t)).join('')}</div>`+
   buildDay()+(ideas.length?section(tr('პაემნის იდეები','Date ideas','Идеи свиданий'),'feed')+cards(ideas.slice(0,4)):'')+
   section('ადგილები','places')+cards(venues.slice(0,6))+`<small>${tr('ფოტოები საილუსტრაციოა','Images are illustrative','Фото для иллюстрации')}</small>`
 }
 const mapLink=v=>`<a class="entry" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([v.name,v.address,v.city,'Georgia'].join(', '))}" target="_blank" rel="noopener noreferrer">${icon('map-pin')} ${safe(v.address)}, ${safe(v.city)} ↗</a>`
 const cats=()=>['',...new Set(venues.map(v=>v.category))]

function result(){
  let xs=page==='feed'?ideas:page==='places'||page==='map'?venues:all
  const terms=(filters.q||'').toLowerCase().trim().split(/\s+/)
  xs=xs.filter(x=>{
   const stops=x.stops||[],vs=stops.length?stops.map(venue):[x]
   const haystack=[x.title,x.description,...Object.values(x.guide||{}),...stops.map(s=>s.activity),...vs.flatMap(v=>[v.name,v.category,v.city,v.address])].join(' ').toLowerCase()
   return terms.every(q=>haystack.includes(q))&&(!filters.cat||vs.some(v=>v.category===filters.cat))&&
    (!filters.maxCost||(x.budget!=null&&x.budget<=+filters.maxCost))&&(!filters.maxTime||x.minutes<=+filters.maxTime)&&
    (!filters.minStops||stops.length>=+filters.minStops)
  })
  return page==='map'?xs.map(v=>box(link(path(v),`<b>${name(v)}</b>`)+mapLink(v))).join('')||empty():cards(xs)
 }
 function dateFilters(){
  return `<div class="day-values">${[['maxCost',tr('მაქს. ₾ / 2','Max ₾ / 2','До ₾ / 2')],['maxTime',tr('მაქს. წუთი','Max min','До минут')],['minStops',tr('მინ. ადგილები','Min stops','Мин. мест')]].map(([k,label])=>`<label>${label}<input type="number" min="0" value="${safe(filters[k])}" oninput="liveWamo.limit('${k}',this.value)"></label>`).join('')}</div>`+
  btn(tr('გასუფთავება','Reset filters','Сбросить'),'liveWamo.clear()')+buildDay()
 }
 const buildDay=()=>btn(icon('plus')+tr('შექმენი პაემანი','Build a date','Создать свидание'),'liveWamo.custom()','primary')
 function browse(){
  const t={places:'ადგილები',search:'ძებნა',feed:tr('პაემნის იდეები','Date ideas','Идеи свиданий'),map:'რუკა'}[page]
  return title(t)+`<div class="search">${icon('search')}<input type="search" aria-label="ძებნა" placeholder="${t}" value="${safe(filters.q)}" oninput="liveWamo.search(this.value)"></div>`+
  `<div class="scroll">${cats().map((c,i)=>btn(safe(c||'ყველა'),`liveWamo.category(${i})`,(filters.cat||'')===c?'selected':'')).join('')}</div>`+
  (page==='feed'||page==='search'?dateFilters():'')+
  (page==='feed'&&!ideas.length?box(tr('პირველი იდეები მალე გამოჩნდება.','Date ideas are coming soon.','Скоро здесь появятся идеи.')+entry('places','map-pin','ადგილები')):`<div id="results">${result()}</div>`)+
  (page==='search'?entry('deals','tag','წამოს შეთავაზებები')+entry('random','dices','შემირჩიე პაემანი')+entry('ai-planner','sparkles','დაგეგმე'):'')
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
   return hero+mapLink(x)+`<a class="entry" href="${safe(x.source)}" rel="noopener noreferrer" target="_blank">${icon('external-link')} ${tr('ოფიციალური გვერდი','Official site','Официальный сайт')}</a>`+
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
 function custom(key,index=-1,shared=null){
  const old=shared?.plan||db.dates[index],x=all.find(i=>i.id===(old?.key||key))
  const when=old?.when||((filters.day||today())+'T'+(x?.guide?.start||'10:00'))
  modal(tr('დაგეგმე შენი დღე','Customize your day','Настроить день'),`<small>${shared?couples.label():local()}</small><form id="customDay">
   ${input('heading',tr('სათაური','Date title','Название'),'text',old?.heading||x?.title||x?.name||'')}
   ${input('day',tr('თარიღი','Date','Дата'),'date',when.slice(0,10))}
   ${input('start',tr('დასაწყისი','Start','Начало'),'time',when.slice(11,16))}
   <div class="day-builder"></div>${input('note','შენიშვნა','text',old?.note,false)}<button class="cta">${shared?couples.label():"კალენდარში დამატება"}</button></form>`)
  const form=$('#customDay'),f=form.elements
  const read=dayEditor(form.querySelector('.day-builder'),venues,old?.stops||x?.stops||(x?[{venue_id:x.id,activity:x.name}]:[]),f.start,undefined,tr)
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
  if(i===-1)db.dates.push(row);else db.dates[i]=row
  db.dates.sort((a,b)=>a.when.localeCompare(b.when));save();sheet.close()
  if(page==='calendar'){filters.day=null;paint(false)}else go('calendar')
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
function diary(){
 return title('ჩემი პაემნები',local())+btn(icon('plus')+' დამატება','liveWamo.plan()','primary')+month([...db.dates,...couples.dates.map(d=>d.plan)])+sharedCalendar()+
 (couples.linked?'<h2>'+tr('პირადი','Private','Личное')+'</h2>':'')+
  db.dates.map((e,i)=>{
   if(filters.day&&!e.when.startsWith(filters.day))return ''
   const x=all.find(item=>item.id===e.key)
   return box(`<small>${safe(e.when.replace('T',' '))}</small>`+(e.heading?`<h2>${safe(e.heading)}</h2>`:x?entry(path(x),'heart',name(x)):tr('აღარ არის ხელმისაწვდომი','No longer listed','Недоступно'))+
   (e.stops?timeline(e.stops,e.when.slice(11,16)):'')+`<p>${safe(e.note)}</p>`+btn(icon('pencil'),`liveWamo.plan(null,${i})`)+btn(icon('trash-2'),`liveWamo.remove(${i})`)+(couples.linked?btn(icon('heart')+tr('ასლის გაზიარება','Share a copy','Поделиться копией'),`liveWamo.shareCopy(${i})`):''))
  }).join('')+(!db.dates.length?entry('places','map-pin','ადგილები'):'')
}
function menu(){
 return `<aside id="main-menu" hidden>${link('home','<img src="assets/logo.svg" alt="">წამო','brand')}${[...tabs,['deals','tag','წამოს შეთავაზებები'],['random','dices','შემირჩიე პაემანი'],['map','map','რუკა'],['favorites','bookmark','ფავორიტები'],['games','gamepad-2','თამაშები'],['subscription','crown','ჩემი გამოწერა'],['settings','settings','პარამეტრები']].map(([p,i,t,e,r])=>drawerItem(p,i,e?tr(t,e,r):t)).join('')}<a href="/manage">${icon('shield')} ${tr('მართვა','Manage','Управление')}</a></aside>`
}
function profileLive(){
 return `<div class="profile-space">${accounts.panel()}
 <div class="partner-area">${couples.panel()}</div>
 <div class="person-menu">${entry('games','gamepad-2','თამაშები')}
 ${entry('settings','settings',tr('პარამეტრები','Settings','Настройки'))}
 ${entry('onboarding','sparkles','წამო')}
 <a class="entry" href="/manage">${icon('shield')}<b class="grow">${tr('მართვა','Manage','Управление')}</b>${icon('chevron-right')}</a></div>
 <section class="appearance"><div><h2>${tr('ენა','Language','Язык')}</h2>${languages()}</div>
 <div><h2>${tr('თემა','Theme','Тема')}</h2>${themes()}</div></section></div>`
}
function pick(){
 if(!ideas.length)return title(tr('დაგეგმე შენი დღე','Plan your day','План на день'))+buildDay()+cards(venues)
 return buildDay()+title(page==='random'?'შემირჩიე პაემანი':'დაგეგმე',tr('შეარჩიე პაემანი.','Choose a date.','Выберите свидание.'))+
 `<form onsubmit="event.preventDefault();liveWamo.pick(this)">${input('budget',tr('ბიუჯეტი ორისთვის ₾','Budget for two ₾','Бюджет на двоих ₾'),'number','',false)}${input('duration',tr('წუთი','Minutes','Минуты'),'number','',false)}<button class="cta">${icon('dices')} ${tr('შემირჩიე','Choose for me','Подобрать')}</button></form><div id="match"></div>`
}
const screens={
 subscription:()=>membership.page(),
 home,places:browse,search:browse,map:browse,feed:browse,date:detail,business:detail,
 random:pick,'ai-planner':pick,assistant:pick,calendar:diary,profile:profileLive,settings:accounts.settings,
 favorites:()=>title('ფავორიტები',local())+cards(all.filter(x=>db.saved.includes(x.id))),
 deals:()=>title('წამოს შეთავაზებები')+(venues.flatMap(v=>v.offers.map(o=>offer(v,o))).join('')||box(tr('ამჟამად აქტიური ფასდაკლება არ არის.','No active discounts yet.','Пока нет активных скидок.'))),
 notifications:()=>title('შეტყობინებები')+entry('calendar','calendar','ჩემი პაემნები')+entry('deals','tag','წამოს შეთავაზებები'),
 games:()=>pages.games(),'games/snake':()=>gamePage(),'games/marble':()=>gamePage(),
 onboarding:()=>welcome(),intro:()=>welcome(),setup:()=>welcome(),
 admin:()=>'<a class="cta" href="/manage">Manage</a>'
}
function paint(reset=true){
 const route=location.hash.slice(1),[first,key]=route.split('/')
 if(stopGame)stopGame()
 sheet.close()
 page=Object.hasOwn(screens,route)?route:Object.hasOwn(screens,first)?first:'home'
 id=key
 if(reset){restoreRoute();seen.push(page)}
 document.documentElement.className=db.theme
 document.documentElement.lang=['ka','en','ru'][db.lang]
 const gate=loading?'<main><img class="portrait" src="/assets/logo.svg" alt="Wamo"></main>':accounts.gate()
 if(gate){app.innerHTML=gate;icons();scrollTo(0,0);return}
 const standalone=['onboarding','intro','setup'].includes(page)
 const body=failed?box(btn(tr('სცადე ხელახლა','Retry','Повторить'),'liveWamo.sync()')):loading?box(tr('იტვირთება…','Loading…','Загрузка…')):screens[page]()
 app.innerHTML=standalone?body:'<main data-page="'+page+'">'+head()+body+'</main>'+navigation()
 enhance();icons()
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
return {custom,shareCopy(i){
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
search(q){filters.q=q;if(!$('#results'))return;$('#results').innerHTML=result();enhance();icons()},
schedule(form,i){
 const data=new FormData(form),row={key:data.get('place'),when:data.get('when'),note:data.get('note')}
 const date=ideas.find(x=>x.id===row.key)
 if(date){row.heading=date.title;row.stops=date.stops}
 saveDate(row,i)
},remove(i){if(confirm(localText('წაშლა')+'?')){db.dates.splice(i,1);save();paint(false)}},
pick(form){
 const {budget,duration}=Object.fromEntries(new FormData(form))
 const pool=ideas.filter(x=>(!budget||(x.budget!=null&&x.budget<=Number(budget)))&&(!duration||x.minutes<=Number(duration)))
 const available=pool.length>1?pool.filter(x=>x.id!==filters.last):pool
 const x=available[Math.floor(Math.random()*available.length)]
 filters.last=x?.id
 $('#match').innerHTML=x?box(tile(x)+btn('კალენდარში დამატება',`liveWamo.plan('${x.id}')`,'cta')):empty()
 icons();translateUI($('#match'))
}}
}
const liveWamo=createLive()
