const catalog=[]
const tabs=[['home','house','მთავარი','Home','Главная'],['places','map-pin','ადგილები','Places','Места'],['search','search','ძებნა','Search','Поиск'],['feed','heart','იდეები','Ideas','Идеи'],['calendar','calendar','პაემნები','Dates','Даты'],['profile','user','პროფილი','Profile','Профиль']]
function createLive(){
 let venues=[],ideas=[],all=[],loading=true,failed=false,request=0
 const local=()=>tr('მხოლოდ ამ მოწყობილობაზე','On this device only','Только на этом устройстве')
 function load(){
  let d={}
  try{d=JSON.parse(localStorage.getItem('wamoLive1'))||{}}catch{}
  return {lang:[0,1,2].includes(d.lang)?d.lang:0,theme:d.theme==='light'?'light':'dark',
   name:typeof d.name==='string'?d.name:'',couple:d.couple||'',scores:d.scores||{},
   saved:Array.isArray(d.saved)?d.saved:[],dates:Array.isArray(d.dates)?d.dates:[]}
 }
 const path=x=>(x.venue_id?'date/':'business/')+x.id
 const venue=x=>x.venue_id?venues.find(v=>v.id===x.venue_id):x
 const name=x=>safe(x.title||x.name)
 const photo=x=>x.image||({'Café Stamba':'coffee','Funicular Restaurant':'dinner','Fabrika Tbilisi':'friends'}[x.name]||'evening')
 const image=x=>x.photo_size?`<img alt="" src="/api/${x.venue_id?"ideas":"venues"}/${x.id}/photo">`:x.photo_size===0?'<img alt="" src="/assets/logo.svg">':pic(/^[a-z]+$/.test(photo(x))?photo(x):'evening')
 const summary=x=>`<small>${x.venue_id?name(venue(x))+' · '+x.minutes+tr(' წთ',' min',' мин')+(x.budget==null?'':' · ≈ ₾'+x.budget+' / 2'):safe(x.city)+' · '+safe(x.category)}</small>`
 const status=x=>x.venue_id?tr('პაემნის იდეა','Date idea','Идея свидания'):x.partner?tr('წამოს პარტნიორი','Wamo partner','Партнёр Wamo'):tr('დამოუკიდებელი ჩანაწერი','Independent listing','Независимая запись')
 const favorite=x=>btn(icon('heart'),`liveWamo.like('${x.id}')`,'circle save '+(db.saved.includes(x.id)?'liked':''))
 const tile=x=>`<div class="live-tile">${link(path(x),image(x)+`<article><b>${name(x)}</b>${summary(x)}</article>`,'card')}${favorite(x)}</div>`
 const empty=()=>box(tr('შედეგი ვერ მოიძებნა','No matches','Ничего не найдено'))
 const cards=xs=>xs.length?`<div class="grid">${xs.map(tile).join('')}</div>`:empty()
 const heroCard=x=>`<div class="slide">${link(path(x),image(x)+`<span class="badge">${status(x)}</span>${summary(x)}<h1>${name(x)}</h1>`,'hero')}${favorite(x)}</div>`
 const section=(text,url)=>`<div class="between section"><h2>${text}</h2>${link(url,'ყველა →','pink')}</div>`
 function home(){
  const focus=all.slice(0,4)
  return `<div class="between greet"><div><small>წამო${db.name?' · '+safe(db.name):''}</small><h1>სად წავიდეთ?</h1></div>${round('favorites','bookmark','ფავორიტები')}</div>`+
   (focus.length?`<div class="feature"><div class="rail">${focus.map(heroCard).join('')}</div><div class="dots">${focus.map((_,i)=>`<i class="${i?'':'current'}"></i>`).join('')}</div></div>`:empty())+
   `<div class="quick">${[['random','dices','სიურპრიზი'],['ai-planner','sparkles','დაგეგმე'],['deals','ticket-percent','აქციები'],['map','map','რუკა']].map(([p,i,t])=>link(p,icon(i)+t)).join('')}</div>`+
   (ideas.length?section(tr('პაემნის იდეები','Date ideas','Идеи свиданий'),'feed')+cards(ideas.slice(0,4)):'')+
   section('ადგილები','places')+cards(venues.slice(0,6))+`<small>${tr('ფოტოები საილუსტრაციოა','Images are illustrative','Фото для иллюстрации')}</small>`
 }
 const mapLink=v=>`<a class="entry" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([v.name,v.address,v.city,'Georgia'].join(', '))}" target="_blank" rel="noopener noreferrer">${icon('map-pin')} ${safe(v.address)}, ${safe(v.city)} ↗</a>`
 const cats=()=>['',...new Set(venues.map(v=>v.category))]
 function result(){
  let xs=page==='feed'?ideas:page==='places'||page==='map'?venues:all
  const q=(filters.q||'').trim().toLocaleLowerCase()
  xs=xs.filter(x=>[x.title,x.description,venue(x).name,venue(x).category,venue(x).address,venue(x).city].join(' ').toLocaleLowerCase().includes(q)&&(!filters.cat||filters.cat===venue(x).category))
  return page==='map'?xs.map(v=>box(link(path(v),`<b>${name(v)}</b>`)+mapLink(v))).join('')||empty():cards(xs)
 }
 function browse(){
  const t={places:'ადგილები',search:'ძებნა',feed:tr('პაემნის იდეები','Date ideas','Идеи свиданий'),map:'რუკა'}[page]
  return title(t)+`<div class="search">${icon('search')}<input type="search" aria-label="ძებნა" placeholder="${t}" value="${safe(filters.q)}" oninput="liveWamo.search(this.value)"></div>`+
  `<div class="scroll">${cats().map((c,i)=>btn(safe(c||'ყველა'),`liveWamo.category(${i})`,(filters.cat||'')===c?'selected':'')).join('')}</div>`+
  (page==='feed'&&!ideas.length?box(tr('პირველი იდეები მალე გამოჩნდება.','Date ideas are coming soon.','Скоро здесь появятся идеи.')+entry('places','map-pin','ადგილები')):`<div id="results">${result()}</div>`)+
  (page==='search'?entry('deals','tag','წამოს შეთავაზებები')+entry('random','dices','შემირჩიე პაემანი')+entry('ai-planner','sparkles','დაგეგმე'):'')
 }
 const offer=(v,o)=>box(`<strong class="gold">−${o.discount}% · ${safe(o.title)}</strong><p>${safe(o.terms)}</p><small>${o.starts_on} — ${o.ends_on}</small>`+link(path(v),name(v)+' →','pink'))
 function detail(){
  const x=all.find(i=>i.id===id)
  if(!x)return backBtn()+empty()+entry('places','map-pin','ადგილები')
  const v=venue(x)
  return `<div class="hero cover">${image(x)}<div class="between top">${backBtn()}${favorite(x)}</div><div><small>${status(x)}</small><h1>${name(x)}</h1>${summary(x)}</div></div>`+
   (x.photo_size!=null?'':`<small>${tr('საილუსტრაციო ფოტო','Illustrative image','Иллюстрация')}</small>`)+
   (x.venue_id?box(`<p class="live-description">${safe(x.description)}</p>`+entry(path(v),'store',name(v))):'')+
   mapLink(v)+`<a class="entry" href="${safe(v.source)}" rel="noopener noreferrer" target="_blank">${icon('external-link')} ${tr('ოფიციალური გვერდი','Official site','Официальный сайт')}</a>`+
   btn(icon('calendar-plus')+' კალენდარში დამატება',`liveWamo.plan('${x.id}')`,'cta')+
   (!x.venue_id?v.offers.map(o=>offer(v,o)).join('')+ideas.filter(i=>i.venue_id===v.id).map(i=>entry(path(i),'heart',name(i))).join(''):'')
 }

function plan(key,index=-1){
 const old=db.dates[index]
 if(!all.length)return go('places')
 modal('ჩემი პაემნები',`<small>${local()}</small><form onsubmit="event.preventDefault();liveWamo.schedule(this,${index})"><select name="place">${all.map(x=>`<option value="${x.id}" ${x.id===(old?.key||key)?'selected':''}>${name(x)}</option>`).join('')}</select>`+
  input('when','თარიღი და დრო','datetime-local',old?.when||((filters.day||today())+'T18:00'))+input('note','შენიშვნა','text',old?.note,false)+'<button class="cta">შენახვა</button></form>')
}
function diary(){
 return title('ჩემი პაემნები',local())+btn(icon('plus')+' დამატება','liveWamo.plan()','primary')+month()+
  db.dates.map((e,i)=>{
   if(filters.day&&!e.when.startsWith(filters.day))return ''
   const x=all.find(item=>item.id===e.key)
   return box(`<small>${safe(e.when.replace('T',' '))}</small>`+(x?entry(path(x),'heart',name(x)):tr('აღარ არის ხელმისაწვდომი','No longer listed','Недоступно'))+
   `<p>${safe(e.note)}</p>`+btn(icon('pencil'),`liveWamo.plan(null,${i})`)+btn(icon('trash-2'),`liveWamo.remove(${i})`))
  }).join('')+(!db.dates.length?entry('places','map-pin','ადგილები'):'')
}
function menu(){
 return `<aside id="main-menu" hidden>${link('home','<img src="assets/logo.svg" alt="">წამო','brand')}${[...tabs,['deals','tag','წამოს შეთავაზებები'],['random','dices','შემირჩიე პაემანი'],['map','map','რუკა'],['favorites','bookmark','ფავორიტები'],['games','gamepad-2','თამაშები'],['settings','settings','პარამეტრები']].map(([p,i,t,e,r])=>drawerItem(p,i,e?tr(t,e,r):t)).join('')}<a href="/manage">${icon('shield')} ${tr('მართვა','Manage','Управление')}</a></aside>`
}
function profileLive(){
 return title(safe(db.name||tr('პროფილი','Profile','Профиль')),local())+
 box(`<form onsubmit="event.preventDefault();pref('name',this.elements.nickname.value.trim())">${input('nickname','სახელი','text',db.name,false)}<button>შენახვა</button></form>`)+
 entry('favorites','bookmark','ფავორიტები')+entry('calendar','calendar','ჩემი პაემნები')+entry('games','gamepad-2','თამაშები')+box(languages()+themes())+
 entry('onboarding','sparkles','წამო')+`<a class="entry" href="/manage">${icon('shield')} ${tr('მართვა','Manage','Управление')}</a>`
}
function pick(){
 return title(page==='random'?'შემირჩიე პაემანი':'დაგეგმე',tr('შეარჩიე გამოქვეყნებული იდეა ან ადგილი.','Choose a published idea or venue.','Выберите идею или место.'))+
 `<form onsubmit="event.preventDefault();liveWamo.pick(this)">${input('budget',tr('ბიუჯეტი ორისთვის ₾','Budget for two ₾','Бюджет на двоих ₾'),'number','',false)}${input('duration',tr('წუთი','Minutes','Минуты'),'number','',false)}<button class="cta">${icon('dices')} ${tr('შემირჩიე','Choose for me','Подобрать')}</button></form><div id="match"></div>`
}
const screens={
 home,places:browse,search:browse,map:browse,feed:browse,date:detail,business:detail,
 random:pick,'ai-planner':pick,assistant:pick,calendar:diary,profile:profileLive,settings:profileLive,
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
 const standalone=['onboarding','intro','setup'].includes(page)
 const body=failed?box(btn(tr('სცადე ხელახლა','Retry','Повторить'),'liveWamo.sync()')):loading?box(tr('იტვირთება…','Loading…','Загрузка…')):screens[page]()
 app.innerHTML=standalone?body:'<main data-page="'+page+'">'+head()+body+'</main>'+navigation()
 enhance();icons()
 if($('canvas'))previewGame()
 for(const el of app.querySelectorAll('button:not([aria-label])'))if(!el.textContent.trim())el.ariaLabel=el.querySelector('svg')?.getAttribute('data-lucide')||'Wamo'
 if(reset)scrollTo(0,routeY)
}
async function sync(){
 const n=++request
 try{
  const get=async url=>{const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error();return r.json()}
  const [vs,xs]=await Promise.all([get('/api/venues'),get('/api/ideas')])
  if(n!==request)return
  venues=vs;ideas=xs.filter(x=>venue(x));all=[...ideas,...venues];failed=false
 }catch{if(n!==request)return;failed=true}
 const first=!currentPath&&loading
 loading=false
 if(!sheet.open)paint(first)
}
return {load,render:paint,menu,plan,sync,start(){paint();sync()
 window.addEventListener('focus',()=>{if(!loading&&!sheet.open&&page==='home')sync()})
 document.addEventListener('visibilitychange',()=>{if(page!=='home'&&!document.hidden&&!sheet.open&&!$('form'))sync()})
 window.addEventListener('pageshow',e=>{if(e.persisted)sync()})
},like(key){const i=db.saved.indexOf(key);if(i<0)db.saved.push(key);else db.saved.splice(i,1);save();if($('#match .save')){$('#match .save').classList.toggle('liked',i<0);return}paint(false)},category(i){filters.cat=cats()[i];paint(false)},
search(q){filters.q=q;$('#results').innerHTML=result();enhance();icons()},
schedule(form,i){
 const data=new FormData(form),row={key:data.get('place'),when:data.get('when'),note:data.get('note')}
 if(i===-1)db.dates.push(row);else db.dates[i]=row
 db.dates.sort((a,b)=>a.when.localeCompare(b.when));save();sheet.close()
 if(page==='calendar'){filters.day=null;paint(false)}else go('calendar')
},remove(i){if(confirm(localText('წაშლა')+'?')){db.dates.splice(i,1);save();paint(false)}},
pick(form){
 const {budget,duration}=Object.fromEntries(new FormData(form))
 const pool=all.filter(x=>(!budget||(x.budget!=null&&x.budget<=Number(budget)))&&(!duration||x.minutes<=Number(duration)))
 const available=pool.length>1?pool.filter(x=>x.id!==filters.last):pool
 const x=available[Math.floor(Math.random()*available.length)]
 filters.last=x?.id
 $('#match').innerHTML=x?box(tile(x)+btn('კალენდარში დამატება',`liveWamo.plan('${x.id}')`,'cta')):empty()
 icons();translateUI($('#match'))
}}
}
const liveWamo=createLive()
