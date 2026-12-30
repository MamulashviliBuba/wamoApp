const catalog=[]
const tabs=[['home','house','მთავარი','Home','Главная'],['places','map-pin','ადგილები','Places','Места'],['search','search','ძებნა','Search','Поиск'],['community','heart','ლენტა','Feed','Лента'],['calendar','calendar','პაემნები','Dates','Даты'],['profile','user','პროფილი','Profile','Профиль']]
function createLive(){
 const studio=document.documentElement.hasAttribute('data-idea-studio')
 let ideaAccess=false,venues=[],surprises=[],ideas=[],categories=[],moodRules=[],all=[],loading=true,failed=false,request=0,nearestLocation=null
 const local=()=>accounts.local()||tr('მხოლოდ ამ მოწყობილობაზე','On this device only','Только на этом устройстве')
 function load(){
  if(studio)return {lang:0,theme:"dark",name:"Preview",scores:{},saved:[],dates:[]}
  let d={}
  try{d=JSON.parse(localStorage.getItem('wamoLive1'))||{}}catch{}
  return {lang:initialLanguage(d.lang),theme:d.theme==='light'?'light':'dark',
   name:typeof d.name==='string'?d.name:'',couple:d.couple||'',scores:d.scores||{},
   saved:Array.isArray(d.saved)?d.saved:[],dates:Array.isArray(d.dates)?d.dates:[]}
 }
 const path=x=>(x.secret?'incognito/':x.venue_id?'date/':'business/')+x.id
 const venue=x=>x.venue_id?venues.find(v=>v.id===x.venue_id):x
 const name=x=>safe(x.title||x.name)
 const photo=x=>x.image||({'Café Stamba':'coffee','Funicular Restaurant':'dinner','Fabrika Tbilisi':'friends'}[x.name]||'evening')
 const image=x=>x.photo_size?`<img alt="" src="/api/${x.venue_id?"ideas":"venues"}/${x.id}/photo${studio&&x.venue_id?"?studio=1":""}">`:x.photo_size===0?'<img alt="" src="/assets/logo.svg">':pic(/^[a-z]+$/.test(photo(x))?photo(x):'evening')
 const summary=x=>`<small>${x.venue_id?stopCount(x.stops.length)+' · '+mins(x.minutes)+(x.budget==null?'':' · ≈ ₾'+x.budget+' / 2'):safe(x.city)+' · '+safe(x.main_category||x.category)}</small>`
 const status=x=>x.venue_id?tr('პაემნის იდეა','Date idea','Идея свидания'):x.partner?tr('წამოს პარტნიორი','Wamo partner','Партнёр Wamo'):tr('დამოუკიდებელი ჩანაწერი','Independent listing','Независимая запись')
 const favorite=x=>btn(icon('heart'),`liveWamo.like('${x.id}')`,'circle save '+(db.saved.includes(x.id)?'liked':''))
 const amount=x=>x.budget!=null?'₾'+Number(x.budget):''
 const promo=x=>!x.stops&&discount(x)?'<span class="cut">'+icon('tag')+' −'+discount(x)+'%</span>':''
 const offerHasPrice=o=>Number.isFinite(o.original_price_for_two)&&Number.isFinite(o.sale_price_for_two)
 const pricedOffer=x=>(x.offers||[]).filter(offerHasPrice).reduce((best,o)=>!best||o.sale_price_for_two<best.sale_price_for_two?o:best,null)
 const placePrice=x=>pricedOffer(x)?.sale_price_for_two??(Number.isFinite(x.price_for_two)?x.price_for_two:null)
 const offerMoney=n=>'₾'+n.toLocaleString(['ka-GE','en-US','ru-RU'][db.lang],{minimumFractionDigits:2,maximumFractionDigits:2})
 const placeMoney=n=>`<span class="place-currency">₾</span><span class="place-digits">${offerMoney(n).slice(1)}</span>`
 const pricePreview=new URLSearchParams(location.search).get('pricePreview')==='1'
 const examplePrice=x=>pricePreview&&placePrice(x)===null&&!(x.offers||[]).length
 function placePricing(x,offer){
  const example=examplePrice(x)
  if(offer||example){
   const current=example?90:offer.sale_price_for_two,original=example?120:offer.original_price_for_two
   return `<div class="place-price"><div><strong>${placeMoney(current)}</strong></div><del>${offerMoney(original)}</del></div>`
  }
  if(Number.isFinite(x.price_for_two))return `<div class="place-price"><div><strong>≈ ${placeMoney(x.price_for_two)}</strong></div></div>`
  return `<div class="place-price"><small>${tr('ფასი უცნობია','Price unavailable','Цена неизвестна')}</small></div>`
 }
 const arrow=()=>'<span class="arrow">'+icon('arrow-up-right')+'</span>'
 const caption=x=>x.stops?mins(x.minutes):safe(x.main_category||x.category)
 const tile=exploreCard
 const blank=(i,h,t)=>'<section class="nothing"><span>'+icon(i)+'</span><b>'+h+'</b><p>'+t+'</p></section>'
 const empty=()=>blank('search','შედეგი ვერ მოიძებნა','შეცვალე ძებნის პირობები')
 const cards=xs=>xs.length?'<div class="grid">'+xs.map(tile).join('')+'</div>':empty()
 const rowCard=(x,i)=>link(path(x),(i!=null?'<small>'+(i+1)+'</small>':'')+image(x)+'<div><b>'+name(x)+'</b><small>'+caption(x)+'</small><strong>'+(amount(x)||safe(x.city)||'')+(discount(x)?' −'+discount(x)+'%':'')+'</strong></div>'+arrow(),'story-row rank')
 const heroCard=x=>`<div class="slide">${link(path(x),image(x)+'<div class="between"><span class="hero-kicker">'+(discount(x)?'დღის შეთავაზება':x.stops?'დღის იდეა':'აღმოაჩინე ადგილი')+'</span>'+promo(x)+'</div><div class="hero-info"><h1>'+name(x)+'</h1>'+summary(x)+'</div><div class="between"><strong>'+(amount(x)||safe(x.city)||'')+'</strong><span class="see">ნახვა '+icon('arrow-right')+'</span></div>','hero')}</div>`
 const section=(text,url,kicker='აღმოაჩინე')=>'<div class="between section"><div><small class="kicker">'+kicker+'</small><h2>'+text+'</h2></div>'+link(url,'ყველა '+icon('arrow-right'),'pink')+'</div>'
 const strip=xs=>'<div class="scroll photo-strip">'+xs.map(tile).join('')+'</div>'
 // Only public venue identifiers are kept in this tab. Notes stay in the private editor.
 let selection=[]
 const selectionKey=()=>'wamo-stops:'+accounts.viewer
 function restoreSelection(){
  try{
   const items=JSON.parse(sessionStorage.getItem(selectionKey())||'[]')
   if(Array.isArray(items))selection=[...new Set(items)].filter(k=>venues.some(v=>v.id===k)).slice(0,20)
  }catch{}
 }
 function remember(){
  try{sessionStorage.setItem(selectionKey(),JSON.stringify(selection))}catch{}
 }
 function addStop(x){
  const chosen=selection.includes(x.id)
  return `<button class="add-stop" data-stop="${x.id}" aria-pressed="${chosen}" onclick="liveWamo.toggleStop('${x.id}')">${icon(chosen?'check':'plus')}${chosen?tr('დამატებულია','Added','Добавлено'):tr('გეგმაში','Add to date','В план')}</button>`
 }
 function toggleStop(key){
  if(selection.includes(key))selection=selection.filter(k=>k!==key)
  else if(selection.length<20&&venues.some(x=>x.id===key))selection.push(key)
  else return toast(tr('მაქსიმუმ 20 გაჩერება','Maximum 20 stops','Максимум 20 мест'))
  remember()
  const v=venues.find(x=>x.id===key)
  for(const b of document.querySelectorAll('[data-stop]'))if(b.dataset.stop===key)b.outerHTML=addStop(v)
  const tray=$('#plan-tray')
  if(tray)tray.innerHTML=trayContent()
  icons()
 }
 function trayContent(){
  return selection.length?`<button onclick="liveWamo.openSelection()" class="tray-action">${icon('route')}<b>${stopCount(selection.length)}</b><span>${tr('გეგმის ნახვა','Review date','Мой план')}</span>${icon('chevron-right')}</button>`:''
 }
 function tray(){
  return ['home','search','places','favorites','business','map','random','deals','ai-planner','assistant'].includes(page)?'<div id="plan-tray">'+trayContent()+'</div>':''
 }
 function seedStops(vs){
  return vs.map((v,i)=>({venue_id:v.id,activity:v.name,minutes:60,travel:i?15:0,budget:null}))
 }
 function openSelection(){
  const vs=selection.map(k=>venues.find(x=>x.id===k)).filter(Boolean)
  if(!vs.length)return go('places')
  custom(null,-1,null,{heading:vs.map(x=>x.name).join(' → ').slice(0,130),stops:seedStops(vs),fromTray:true})
 }
 const categoryIcons=new Map([
  ['კვება და სასმელი რესტორნები','utensils'],['კულტურა და ხელოვნება','theater'],
  ['ბუნება და სეირნობა','trees'],['აქტიური და გასართობი','gamepad-2'],
  ['შემეცნებითი და შემოქმედებითი','palette'],['რელაქსი და მოულოდნელი ადგილები','flower-2']
 ])
 const moodIcons=new Map([
  ['რომანტიკული','heart'],['მყუდრო','sparkles'],['მხიარული','smile'],['აქტიური','zap'],
  ['აზარტული','dice-5'],['შემოქმედებითი','paintbrush'],['კულტურული','landmark'],
  ['თავისუფალი','wind'],['სპონტანური','shuffle'],['განსაკუთრებული','star']
 ])
 const shortCategories=new Map([
  ['კვება და სასმელი რესტორნები','კვება და სასმელი'],['კულტურა და ხელოვნება','კულტურა'],
  ['ბუნება და სეირნობა','ბუნება'],['აქტიური და გასართობი','გართობა'],
  ['შემეცნებითი და შემოქმედებითი','შემოქმედება'],['რელაქსი და მოულოდნელი ადგილები','რელაქსი']
 ])
 function placeTags(x,compact=false,showMood=!compact){
  const category=x.main_category||x.category||''
  const moods=!showMood?[]:moodRules.filter(rule=>venueMood(x,rule)).map(rule=>rule.name)
  const symbol=categoryIcons.get(category)||(/კვება|food|restaurant|café/i.test(category)?'utensils':'tags')
  const tag=(type,image,label,title=label)=>'<span class="place-'+type+'" title="'+safe(title)+'">'+icon(image)+'<span>'+safe(label)+'</span></span>'
  const mood=moods[0],extra=moods.length>1?' +'+(moods.length-1):''
  return '<div class="place-tags">'+(category?tag('category',symbol,compact?(shortCategories.get(category)||category):category,category):'')+
   (mood?tag('mood',moodIcons.get(mood)||'sparkles',mood+extra,moods.join(' · ')):'')+'</div>'
 }
 // Measure the rendered Georgian labels together so short labels keep their normal size.
 function fitTags(rows){
  for(const row of rows){row.style.removeProperty('--tag-size');row.style.removeProperty('--tag-scale')}
  const sizes=rows.map(row=>{
   const labels=[...row.querySelectorAll(':scope > span > span')]
   if(!labels.length)return
   const available=row.clientWidth-2
   const text=labels.reduce((n,label)=>n+label.getBoundingClientRect().width,0)
   const width=[...row.children].reduce((n,pill)=>n+pill.getBoundingClientRect().width,0)+parseFloat(getComputedStyle(row).columnGap)*(labels.length-1)
   if(width>available&&text)return Math.max(9,parseFloat(getComputedStyle(row).fontSize)*(1-(width-available)/text))
  })
  sizes.forEach((size,i)=>{if(size)rows[i].style.setProperty('--tag-size',size+'px')})
  // Condense only the longest combinations instead of shrinking below 9px.
  const scales=rows.map(row=>(row.clientWidth-1)/row.scrollWidth)
  scales.forEach((scale,i)=>{if(scale>0&&scale<1&&rows[i].scrollWidth>rows[i].clientWidth)rows[i].style.setProperty('--tag-scale',scale)})
 }
 const tagObserver=new ResizeObserver(entries=>fitTags(entries.map(e=>e.target)))
 function watchTags(){
  tagObserver.disconnect()
  const rows=[...app.querySelectorAll('#results .place-tile .place-tags')]
  rows.forEach(row=>tagObserver.observe(row))
  if(rows.length)document.fonts.ready.then(()=>{if(rows[0].isConnected)fitTags(rows)})
 }
 function exploreCard(x){
  if(page==='places'){
   const offer=pricedOffer(x),percent=offer?offer.discount:discount(x)||(examplePrice(x)?25:0),badge=percent?'<span class="cut">'+icon('tag')+'<span class="place-discount">−'+percent+'%</span></span>':''
   if(layout()==='list'){
    const priced=placePrice(x)!==null||examplePrice(x)
    return `<div class="place-row venue-list-card">
     <a href="#${path(x)}" class="venue-list-link">
      <div class="venue-thumb">${image(x)}${badge}</div>
      <div class="venue-summary">
       <b>${name(x)}</b>
       <small>${icon('map-pin')}${safe(x.city)}</small>
       ${priced?placePricing(x,offer):placeTags(x,true)}
      </div>
     </a>
     <div class="venue-actions-list">
      ${favorite(x)}
      ${addStop(x)}
     </div>
    </div>`
   }
   const priceLabel=examplePrice(x)?tr('მაგალითი ორისთვის','Example for two','Пример на двоих'):tr('ფასი ორისთვის','Price for two','Цена на двоих')
   return '<div class="live-tile place-tile"><a href="#'+path(x)+'" class="card" aria-label="'+name(x)+'"><div class="scene">'+image(x)+badge+'</div><article><div class="place-info"><b>'+name(x)+'</b><small class="place-city">'+icon('map-pin')+safe(x.city)+'</small></div>'+placeTags(x)+'<div class="place-basis">'+icon('users-round')+priceLabel+'</div></article></a>'+favorite(x)+'<div class="place-footer">'+placePricing(x,offer)+addStop(x)+'</div></div>'
  }
  return '<div class="live-tile">'+link(path(x),'<div class="scene">'+image(x)+promo(x)+'<span>'+icon(x.stops?'clock':'map-pin')+caption(x)+'</span></div><article><b>'+name(x)+'</b><small>'+(amount(x)||safe(x.city)||stopCount(x.stops?.length||0))+'</small></article>','card')+favorite(x)+(x.stops?'':addStop(x))+'</div>'
 }
 function featureCard(x){
  const tag=x.stops?tr('დღის იდეა','Date idea','Идея дня'):tr('აღმოაჩინე','Spotlight','Открытие')
  return `<div class="slide">${link(path(x),image(x)+'<div class="hero-line"><span>'+icon('sparkles')+tag+'</span>'+promo(x)+'</div><div class="feature-copy"><h1>'+name(x)+'</h1>'+summary(x)+'</div><div class="hero-line"><span class="hero-link">'+tr('დეტალები','Explore','Подробнее')+icon('arrow-up-right')+'</span></div>','hero')}${favorite(x)}</div>`
 }
 function home(){
  const focus=[...ideas,...venues].slice(0,5)
  const sale=venues.filter(discount).sort((a,b)=>discount(b)-discount(a))
  const shortcuts=[['places','map-pin',tr('ადგილები','Places','Места')],['feed','sparkles',tr('იდეები','Ideas','Идеи')],['deals','ticket-percent',tr('აქციები','Offers','Скидки')],['favorites','heart',tr('რჩეული','Saved','Избранное')]]
  const choices=venues.filter(x=>x.city===venues[0]?.city).slice(0,2)
  return '<div class="welcome-line"><div><small>'+tr('გამარჯობა','Hello','Привет')+(db.name?', '+safe(db.name.split(' ')[0]):'')+'</small><h1>'+tr('სად წავიდეთ?','Where to?','Куда пойдём?')+'</h1></div>'+round('map','map',tr('რუკა','Map','Карта'))+'</div>'+
   nextDates(1)+(focus.length?'<div class="feature"><div class="rail">'+focus.map(featureCard).join('')+'</div><div class="dots">'+focus.map((_,i)=>'<i class="'+(i?'':'current')+'"></i>').join('')+'</div></div>':'')+
   '<div class="launch">'+link('ai-planner',icon('route')+'<span>'+tr('დაგეგმე დღე','Plan a day','План дня')+'</span>')+link('random',icon('dices')+'<span>'+tr('სიურპრიზი','Surprise me','Сюрприз')+'</span>')+'</div>'+
   '<div class="shortcuts">'+shortcuts.map(([p,i,t])=>link(p,'<span>'+icon(i)+'</span>'+t)).join('')+'</div>'+
   (ideas.length?section(tr('პაემნის იდეები','Date ideas','Идеи свиданий'),'feed','')+strip(ideas.slice(0,6)):
   choices.length>1?sample(choices):'')+
   (sale.length?section('შეთავაზებები','deals','')+strip(sale):'')+
   section(tr('ადგილები','Places','Места'),'places','')+cards(venues.slice(0,4))+
   '<small class="photo-note">'+tr('ფოტოები საილუსტრაციოა','Images are illustrative','Фото для иллюстрации')+'</small>'+
   section(tr('ჩვენი ამბები','Our stories','Наши истории'),'community','')+'<div id="story-preview"></div>'
 }
 function sample(vs){
  return '<section class="sample"><div class="between"><h2>'+tr('ერთი დღე ორისთვის','A day for two','День вдвоём')+'</h2>'+icon('heart')+'</div>'+
   vs.map((v,i)=>link(path(v),image(v)+'<div><small>'+['16:00','17:15'][i]+'</small><b>'+name(v)+'</b></div>'+icon('chevron-right'),'sample-step')).join('')+
   '<p>'+tr('გეგმის ნიმუში · დრო სავარაუდოა','Sample itinerary · Times are estimates','Пример плана · Время примерное')+'</p>'+
   btn(icon('sliders-horizontal')+tr('მოირგე გეგმა','Customize date','Изменить план'),'liveWamo.sampleDay()','primary')+'</section>'
 }
 function sampleDay(){
  const vs=venues.filter(x=>x.city===venues[0]?.city).slice(0,2)
  custom(null,-1,null,{heading:tr('ერთი დღე ორისთვის','A day for two','День вдвоём'),start:'16:00',stops:seedStops(vs)})
 }

 function smallHead(t,sub=''){
  return '<div class="tiny-head">'+backBtn()+'<div><b>'+t+'</b><small>'+sub+'</small></div></div>'
 }
 function headline(k,t,sub='',action=''){
  return '<div class="between intro"><div><small class="kicker">'+k+'</small><h1>'+t+'</h1>'+(sub?'<p>'+sub+'</p>':'')+'</div>'+action+'</div>'
 }

 let forecast=null,weatherDue=0,weatherRequest,weatherTimer
 const weatherTitle=()=>tr('ამინდი','Weather','Погода')
 const weatherIcon=key=>icon(({sun:'sun',night:'moon',rain:'cloud-rain',snow:'snowflake',wind:'wind',cloud:'cloud'})[key]||'cloud')
 function weatherPanel(){
  const format=value=>new Date(value).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tbilisi'})
  const hourly=forecast?.hours||[]
  return (hourly.length?'<div class="hourly-weather">'+hourly.map((h,i)=>
   '<div><small>'+(i?format(h.time):tr('ახლა','Now','Сейчас'))+'</small>'+`<span class="forecast-icon" data-weather="${safe(h.condition)}">${weatherIcon(h.condition==="rain"?"cloud":h.condition)}</span>`+'<b>'+h.temp+'°C</b><small>'+h.wind+tr(' კმ/სთ',' km/h',' км/ч')+'</small></div>').join('')+
   '</div><div class="weather-credit"><span>'+tr('განახლდა','Updated','Обновлено')+' · '+format(forecast.updated)+' · '+tr('დამრგვალებული მონაცემები','Rounded forecast data','Округлённые данные')+'</span>':
   '<p>'+tr('ამინდის პროგნოზი დროებით მიუწვდომელია','Forecast temporarily unavailable','Прогноз временно недоступен')+'</p><div class="weather-credit">')+
   '<span><a href="https://www.met.no/en" target="_blank" rel="noopener">MET Norway</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></span></div>'
 }
 function mountWeather(){
  if(accounts.option('weather')){clearTimeout(weatherTimer);return}
  clearTimeout(weatherTimer)
  const row=$('header.live-header>.row:last-child')
  if(!row)return
  let button=row.querySelector('.top-weather')
  if(!button){
   button=document.createElement('button')
   button.type='button';button.className='top-weather'
   button.onclick=()=>modal(weatherTitle(),'<div id="weather-panel">'+weatherPanel()+'</div>')
   row.prepend(button)
  }
  const current=forecast?.hours?.[0]
  button.setAttribute('aria-label',weatherTitle()+(current?' '+current.temp+'°C':''))
  button.innerHTML=weatherIcon(current?.condition)+'<span>'+(current?current.temp+'°':'–°')+'</span>'
  const panel=$('#weather-panel')
  if(panel)panel.innerHTML=weatherPanel()
  icons()
  if(Date.now()>=weatherDue&&!weatherRequest){
   weatherRequest=fetch('/api/weather',{signal:AbortSignal.timeout(9500)}).then(r=>r.ok?r.json():null).catch(()=>null).then(data=>{
    forecast=data
    weatherDue=Date.now()+(data?.hours?.length?Math.min(900000,3600000-localNow().getTime()%3600000+1000):60000)
    weatherRequest=null;mountWeather()
   })
  }else if(!weatherRequest)weatherTimer=setTimeout(mountWeather,Math.max(100,weatherDue-Date.now()))
 }
 function top(){
  if(page==='couple'||page==='settings')return ''
  if(page==='date'||page==='incognito'){
   const x=(page==='date'?ideas:surprises).find(item=>item.id===id)
   return '<header class="spot-bar date-bar">'+backBtn()+(x?'<div><b>'+name(x)+'</b><small>'+safe(x.guide.mood||x.city||venue(x).city)+'</small></div><button type="button" class="circle" aria-label="გაზიარება" onclick="liveWamo.share()">'+icon('share-2')+'</button>':'')+'</header>'
  }
  if(page==='business'){
   const v=venues.find(item=>item.id===id)
   if(v)return `<header class="spot-bar">${backBtn()}<div><b>${name(v)}</b><small>${safe(v.subcategory||v.category)}</small></div>${btn(icon('share-2'),'liveWamo.share()','circle')}</header>`
  }
  if(page==='random')return '<header class="detail-heading shuffle-head">'+backBtn()+'<h1>'+tr('შემირჩიე პაემანი','Random date','Случайное свидание')+'</h1>'+btn(icon('rotate-ccw'),'liveWamo.resetPick()','circle')+'</header>'
  if(page==='calendar'&&calendarDay()){
   const date=new Date(id+'T12:00'),locale=['ka-GE','en-GB','ru-RU'][db.lang]
   const label=date.toLocaleDateString(locale,{day:'numeric',month:'long'})
   return `<header class="detail-heading day-head">
    <a class="circle" href="#calendar" aria-label="${tr('კალენდარი','Calendar','Календарь')}">${icon('arrow-left')}</a>
    <div><h1>${label}</h1><small>${date.toLocaleDateString(locale,{weekday:'long'})} · ${date.getFullYear()}</small></div>
   </header>`
  }
  if(page==='post')return '<header class="detail-heading">'+backBtn()+'<h1>'+tr('პოსტი','Post','Пост')+'</h1></header>'
  const sub={'business-panel':['ბიზნესის პანელი','განაცხადები და მათი სტატუსი'],assistant:['ასისტენტი','აღმოაჩინე ახალი იდეები'],notifications:['შეტყობინებები','შენი სიახლეები ერთ სივრცეში'],archive:['ჩემი არქივი'],suggest:['ბიზნესის დამატება','უფასო განაცხადი'],subscription:['ჩემი გამოწერა','სტატუსი, გეგმები და გადახდები']}
  if(page==='map')return '<div class="tiny-head nearby-head"><button class="circle map-back" aria-label="'+tr('უკან','Back','Назад')+'" onclick="liveWamo.mapBack(this)">'+icon('arrow-left')+'</button><h1>'+tr('რუკა','Map','Карта')+'</h1></div>'
  if(page==='nearby')return '<div class="tiny-head nearby-head">'+backBtn()+'<h1>'+nearTitle()+'</h1></div>'
  if(sub[page])return smallHead(...sub[page])
  return head()
 }
 function gamesHub(){
  return [['snake','🐍','გველეშაპი','კლასიკური გველი'],['marble','🔮','მარმარილოს გზა','შეაგროვე ოქროს ბურთები']].map(([k,emoji,t,d])=>box('<span>'+emoji+'</span><div><b>'+t+'</b><p>'+d+'</p><small>🏆 რეკორდი: '+(db.scores['games/'+k]||0)+'</small></div>'+link('games/'+k,icon('play')+' თამაში','play-btn'),'game-tile')).join('')+entry('games','download','ოფლაინ რეჟიმი').replace('#games','/offline/')
 }

 const mapLink=(v,compact=false)=>`<a class="entry" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([v.name,v.address,v.city,'Georgia'].join(', '))}" target="_blank" rel="noopener noreferrer">${icon('map-pin')} ${safe(v.address)}${compact?'':', '+safe(v.city)+' ↗'}</a>`
 const cats=()=>['',...new Set(venues.map(v=>v.category))]

 const discount=v=>Math.max(0,...(v.offers||[]).map(o=>Number(o.discount)))
 const moods=()=>[...new Set([...moodRules.map(m=>m.name),...[...ideas,...surprises].map(x=>x.guide?.mood).filter(Boolean)])]
 const cities=()=>[...new Set(venues.map(v=>v.city))]
 const placeCities=['თბილისი','ბათუმი','ქუთაისი','რუსთავი','გორი','ზუგდიდი','ფოთი','თელავი','მცხეთა','სიღნაღი','ბორჯომი','ახალციხე']
 const cityChoices=()=>[...new Set([...placeCities,...cities(),...surprises.map(x=>x.city)])]
 const venueMood=(v,rule)=>!!rule&&((v.mood_tags||[]).includes(rule.name)||rule.subcategories.includes(v.subcategory)||
  (!v.subcategory&&v.main_category===rule.legacy_main_category&&rule.legacy_categories?.includes((v.category||'').trim().toLowerCase())))
 const nearbyPage=()=>page==='map'||page==='nearby'
 const venuePage=()=>['places','search','deals'].includes(page)||nearbyPage()
 const matches=(x,key)=>!key||(venuePage()&&!x.stops?venueMood(x,moodRules.find(m=>m.name===key)):
  x.guide?.mood===key||(!x.stops&&venueMood(x,moodRules.find(m=>m.name===key)))||(!x.stops&&ideas.some(i=>i.guide?.mood===key&&i.stops.some(s=>s.venue_id===x.id))))
 function sortValue(v,sort,origin=nearestLocation){
  if(sort==='price_low'||sort==='price_high')return placePrice(v)
  if(sort==='nearest'){
   if(!origin||v.latitude==null||v.longitude==null)return null
   const rad=n=>n*Math.PI/180,lat1=rad(origin.latitude),lat2=rad(v.latitude)
   const h=Math.sin((lat2-lat1)/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin(rad(v.longitude-origin.longitude)/2)**2
   return 12742*Math.asin(Math.sqrt(Math.min(1,h)))
  }
  if(sort==='rating')return v.wamo_rating??v.rating??null
  const key={popular:'popularity_count',newest:'created_at'}[sort]
  if(!key||v[key]==null)return null
  const value=sort==='newest'?Date.parse(v[key]):v[key]
  return Number.isFinite(value)?value:null
 }
 function placeSorts(){
  const has=key=>venues.some(v=>v[key]!=null)
  return [
   ['popular',tr('პოპულარული','Popular','Популярные'),has('popularity_count')],
   ['newest',tr('უახლესი','Newest','Новые'),has('created_at')],
   ['rating',tr('რეიტინგით (მაღალიდან დაბალზე)','Rating (high to low)','Рейтинг (по убыванию)'),has('wamo_rating')||has('rating')],
   ['price_low',tr('ფასით (დაბლიდან მაღალზე)','Price (low to high)','Цена (по возрастанию)'),venues.some(v=>placePrice(v)!==null)],
   ['price_high',tr('ფასით (მაღლიდან დაბალზე)','Price (high to low)','Цена (по убыванию)'),venues.some(v=>placePrice(v)!==null)],
   ['nearest',tr('უახლოესი','Nearest','Ближайшие'),!!navigator.geolocation&&venues.some(v=>v.latitude!=null&&v.longitude!=null)]
  ]
 }
 function options(key,label,values){
  return `<select data-field="${key}" aria-label="${label}" onchange="liveWamo.facet('${key}',this.value)"><option value="">${label}</option>${values.map(v=>`<option value="${safe(v)}" ${filters[key]===v?'selected':''}>${safe(v)}</option>`).join('')}</select>`
 }
 function placeDropdown(key,label,values){
  const choices=[[ '',label,true],...(key==='sort'?placeSorts():values.map(value=>[value,value,true]))]
  const selected=choices.find(([value])=>value===(filters[key]||''))||choices[0]
  const focusValue=selected[2]?selected[0]:''
  return `<div class="filter-field"><span id="filter-label-${key}">${label}</span>
   <details class="filter-dropdown" data-filter="${key}" ontoggle="liveWamo.filterToggled(this)">
    <summary role="button" aria-expanded="false" aria-haspopup="menu" aria-controls="filter-menu-${key}" aria-label="${safe(selected[0]?label+': '+selected[1]:label)}" ${key==='sort'?'aria-describedby="sort-availability"':''} onclick="if(this.getAttribute('aria-disabled')==='true')event.preventDefault()">
     <span class="field-symbol" aria-hidden="true">${icon(({cat:'layers',city:'map-pin',mood:'sparkles',sort:'arrow-up-down'})[key]||'list')}</span><span class="filter-value">${safe(selected[1])}</span><span class="filter-chevron" aria-hidden="true">${icon('chevron-down')}</span>
    </summary>
    <div class="filter-menu" id="filter-menu-${key}" role="menu" aria-labelledby="filter-label-${key}">${choices.map(([value,text,available])=>`<button type="button" role="menuitemradio" aria-checked="${selected[0]===value}" data-value="${safe(value)}" tabindex="${focusValue===value?'0':'-1'}" ${available?'':'disabled'} onclick="liveWamo.chooseFilter(this)"><span>${safe(text)}</span><span class="filter-check" aria-hidden="true">${icon('check')}</span></button>`).join('')}</div>
   </details></div>`
 }
 function refine(){
   const fields=[
    ['cat',tr('კატეგორია','Category','Категория'),categories.map(c=>c.name)],
    ['mood',tr('განწყობა','Mood','Настроение'),moods()],
    ['city',tr('ქალაქი','City','Город'),cityChoices()],
    ['sort',tr('დალაგება','Sort by','Сортировка'),null]
   ]
   if(nearbyPage()||page==='deals')fields.pop()
   const views=[['grid','layout-grid',tr('ბადე','Grid','Плитка')],['list','list',tr('სია','List','Список')]]
   const currentSort=placeSorts().find(([value])=>value===filters.sort)
   return `<div class="filter-content">
    <div class="refine">${fields.map(([key,label,values])=>placeDropdown(key,label,values)).join('')}</div>
    ${nearbyPage()||page==='deals'?'':`${currentSort?`<p class="sort-current">${tr('დალაგება','Sort','Сортировка')}: <b>${safe(currentSort[1])}</b></p>`:''}
    <p class="sort-help" id="sort-availability">${tr('ფილტრაციის დროს მოცემულია სავარაუდო ფასი, რომელიც გათვლილია ორზე.','The price shown when filtering is an estimate for two people.','Указанная при фильтрации цена является примерной и рассчитана на двоих.')}</p>
    ${page==='search'?'':`<div class="filter-view-heading">${tr('ჩვენება','View','Вид')}</div>
    <div class="filter-views" role="group" aria-label="${tr('ჩვენება','View','Вид')}">${views.map(([value,i,label])=>`<button type="button" aria-pressed="${layout()===value}" onclick="liveWamo.facet('layout','${value}')">${icon(i)}<span>${label}</span></button>`).join('')}</div>`}`}
    ${catalogLimits()}
    <div class="filter-actions"><button type="button" class="filter-saved" aria-pressed="${!!filters.savedOnly}" onclick="liveWamo.facet('savedOnly',${!filters.savedOnly})">${icon('heart')}${tr('მხოლოდ რჩეული','Saved only','Только избранное')}</button>
    <button type="button" class="filter-reset" onclick="liveWamo.clear()">${icon('rotate-ccw')}${tr('გასუფთავება','Reset','Сбросить')}</button></div></div>`
 }
 let activeMap,mapLibrary
 function loadLeaflet(){
  if(!mapLibrary)mapLibrary=Promise.all(['css','js'].map(ext=>new Promise((resolve,reject)=>{
   const css=ext==='css',el=document.createElement(css?'link':'script')
   el.crossOrigin='anonymous'
   el.integrity='sha256-'+(css?'p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=':'20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=')
   if(css)el.rel='stylesheet'
   el.onload=resolve;el.onerror=reject
   el[css?'href':'src']='https://unpkg.com/leaflet@1.9.4/dist/leaflet.'+ext
   document.head.append(el)
  })))
  return mapLibrary
 }
 const hasPoint=v=>Number.isFinite(v.latitude)&&Number.isFinite(v.longitude)
 const nearTitle=()=>tr('შენთან ახლოს','Closest to You','Рядом с вами')
 let mapVenues=[],position=null,locatedAt=0,locating=false,locationProblem=''
 function nearbyMarkup(xs){
  mapVenues=xs
  return `<section id="nearby">${page==='map'?'<div class="between section"><b>'+nearTitle()+'</b>'+icon('navigation')+'</div>':''}<div id="nearby-list" aria-live="polite"></div></section>`
 }
 function showNearby(){
  const target=document.getElementById('nearby-list')
  if(!target)return
  paintDistancePins()
  if(!position){
   target.innerHTML=locationProblem?'<div class="location-state">'+locationProblem+btn(tr('ხელახლა ცდა','Retry','Повторить'),'liveWamo.locate(true)')+'</div>':'<p class="location-state">'+tr('მდებარეობის განსაზღვრა…','Finding your location…','Определяем ваше местоположение…')+'</p>'
   return
  }
  const sorted=mapVenues.filter(hasPoint).map(v=>({v,km:sortValue(v,'nearest',position)})).sort((a,b)=>a.km-b.km)
  const preview=page==='map'
  const rows=preview?sorted.slice(0,6):sorted
  const distance=km=>km<1?Math.round(km*1000)+tr(' მ',' m',' м'):km.toFixed(1)+tr(' კმ',' km',' км')
  target.innerHTML=rows.length?`<div class="map-rows">${rows.map(({v,km},i)=>`<div class="map-venue" style="--row:${Math.min(i,5)}" data-venue="${v.id}">
   <a href="#${path(v)}"><div class="near-photo">${image(v)}</div><span><b>${name(v)}</b><small>${safe(v.address||v.city)}</small></span></a>
   <a class="near-distance" href="#${path(v)}">${distance(km)}</a>
  </div>`).join('')}</div>`+(preview?link('nearby','<span>'+tr('მეტი ვარიანტის ნახვა','View More Options','Больше вариантов')+'</span>'+icon('arrow-right'),'near-more'):''):'<p class="location-state">'+tr('ადგილების კოორდინატები მიუწვდომელია','No venues with coordinates','Нет мест с координатами')+'</p>'
  icons()
 }
 function locate(retry=false){
  if(!document.getElementById('nearby-list'))return
  if(retry||Date.now()-locatedAt>60000)position=null
  if(!retry&&!position&&accounts.option('location')){document.getElementById('nearby-list').innerHTML=btn(icon('locate-fixed')+tr('ჩემი მდებარეობა','Use my location','Моя геопозиция'),'liveWamo.locate(true)');return}
  if(retry)locationProblem=''
  showNearby()
  if(position||locating||locationProblem)return
  locating=true
  const fail=e=>{
   locating=false
   locationProblem=e?.code===1?tr('ახლომდებარე ადგილების სანახავად დაუშვი მდებარეობაზე წვდომა.','Allow location access to see nearby places.','Разрешите доступ к геолокации.'):tr('მდებარეობა ვერ განისაზღვრა.','Location unavailable.','Не удалось определить местоположение.')
   showNearby()
  }
  if(!navigator.geolocation)return fail()
  navigator.geolocation.getCurrentPosition(({coords})=>{
   if(!hasPoint(coords))return fail()
   position={latitude:coords.latitude,longitude:coords.longitude}
   locatedAt=Date.now();locating=false;showNearby()
  },fail,{timeout:12000,maximumAge:30000})
 }
 const distanceBands=[
  {limit:1,color:'#169956',label:()=>tr('ახლოს','Close','Близко')},
  {limit:3,color:'#f6bd14',label:()=>tr('საშუალო','Medium','Средне')},
  {limit:Infinity,color:'#e03842',label:()=>tr('შორს','Far','Далеко')}
 ]
 function distanceLegend(){
  const unit=tr('კმ','km','км'),ranges=['≤ 1','1–3','> 3']
  return '<div class="distance-key" hidden>'+distanceBands.map((band,i)=>
   '<span style="--pin:'+band.color+'"><b>'+band.label()+'</b><small>'+ranges[i]+' '+unit+'</small></span>').join('')+'</div>'
 }
 function paintDistancePins(){
  if(page!=='nearby')return
  const key=document.querySelector('.distance-key')
  if(key)key.hidden=!position
  for(const v of mapVenues){
   const marker=pins.get(v.id)?.getElement()
   if(!marker)continue
   const km=position?sortValue(v,'nearest',position):null
   const band=km===null?null:distanceBands.find(b=>km<=b.limit)
   marker.style.setProperty('--pin',band?.color||'#747481')
   marker.title=band?v.name+' · '+band.label():v.name
   marker.setAttribute('aria-label',marker.title)
  }
 }
 function mapResults(xs){
  const expand=tr('რუკის გაშლა','Expand map','Развернуть карту')
  return `<div class="mini-host"><div id="venue-map" aria-label="OpenStreetMap"></div>
   <button class="map-expand" aria-label="${expand}" onclick="liveWamo.expandMap()">${icon('maximize-2')}</button></div>
   <dialog id="map-dialog" aria-label="OpenStreetMap"><button class="map-dismiss" aria-label="${tr('დახურვა','Close','Закрыть')}" onclick="this.closest('dialog').close()">${icon('x')}</button></dialog>
   ${page==="nearby"?distanceLegend():""}${nearbyMarkup(xs)}`
 }
 const pins=new Map()
 function expandMap(key){
  const dialog=document.getElementById('map-dialog'),map=activeMap
  if(!map||!dialog)return
  if(!dialog.open){
   const el=map.getContainer(),host=el.parentElement
   host.style.height=host.offsetHeight+'px'
   dialog.append(el)
   dialog.showModal()
   map.invalidateSize({animate:false})
   map.dragging.enable();map.touchZoom.enable();map.doubleClickZoom.enable();map.scrollWheelZoom.enable()
   dialog.onclose=()=>{
    if(!host.isConnected||map!==activeMap)return
    map.closePopup()
    host.prepend(el);host.style.height=''
    map.dragging.disable();map.touchZoom.disable();map.doubleClickZoom.disable();map.scrollWheelZoom.disable()
    map.invalidateSize({animate:false})
   }
  }
  const pin=pins.get(key)
  if(pin){
   map.setView(pin.getLatLng(),Math.max(map.getZoom(),16),{animate:false})
   pin.openPopup()
  }
 }
 function pinPreview(v){
  const more=tr('ვრცლად','More','Подробнее')
  return `<a class="pin-preview" href="#${path(v)}">${image(v)}<span><b>${name(v)}</b><div class="pin-tag-band">${placeTags(v,true,true)}</div><strong><span>${more}</span>${icon("arrow-right")}</strong></span></a>`
 }
 async function mountMap(){
  locate()
  if(activeMap){activeMap.remove();activeMap=null;pins.clear()}
  const el=document.getElementById('venue-map')
  if(!el)return
  try{await loadLeaflet()}catch{
   el.innerHTML='<a href="https://www.openstreetmap.org/" target="_blank" rel="noopener">OpenStreetMap ↗</a>';return
  }
  if(!el.isConnected)return
  const L=window.L,map=activeMap=L.map(el,{dragging:false,touchZoom:false,doubleClickZoom:false,scrollWheelZoom:false,attributionControl:false})
  map.on('click',()=>expandMap())
  map.on('popupopen',({popup})=>{
   const card=popup.getElement().querySelector('.pin-preview')
   if(!card)return
   icons()
   const fit=()=>{
    if(!card.isConnected)return
    fitTags([card.querySelector('.place-tags')])
    for(const label of card.querySelectorAll('b')){
     label.style.fontSize=''
     const size=parseFloat(getComputedStyle(label).fontSize)
     if(label.scrollWidth>label.clientWidth){
      const floor=15
      label.style.fontSize=Math.max(floor,size*(label.clientWidth-2)/label.scrollWidth)+'px'
     }
    }
   }
   fit()
   document.fonts.ready.then(fit)
  })
  L.control.attribution({prefix:false}).addTo(map)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,referrerPolicy:'origin',attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map)
  const points=[],results=mapVenues
  for(const v of results){
   if(!hasPoint(v))continue
   const point=[v.latitude,v.longitude]
   points.push(point)
   const pin=L.marker(point,{title:v.name,icon:L.divIcon({className:'wamo-marker',iconSize:[26,26],iconAnchor:[13,26]})}).addTo(map)
   pin.on('click',()=>expandMap())
   pin.bindPopup(()=>pinPreview(v),{minWidth:260,maxWidth:316,offset:[0,-25],autoPanPaddingTopLeft:[12,58],autoPanPaddingBottomRight:[12,24]})
   pins.set(v.id,pin)
  }
  if(points.length)map.fitBounds(points,{padding:[32,32],maxZoom:16})
  else if(results.every(v=>/თბილისი|Tbilisi|Тбилиси/i.test(v.city)))map.setView([41.704,44.792],12)
  else map.setView([42.1,43.5],6)
  paintDistancePins()
 }
 function layout(){return filters.layout||(page==='map'?'map':'grid')}
 function filteredResults(source){
  let xs=source||(page==='feed'?ideas:venuePage()?venues:all)
  if(filters.savedOnly)xs=xs.filter(x=>db.saved.includes(x.id))
  const terms=(filters.q||'').toLowerCase().trim().split(/\s+/)
  xs=xs.filter(x=>{
   const stops=x.stops||[],vs=stops.length?stops.map(venue):[x]
   const haystack=[x.title,x.description,...Object.values(x.guide||{}),...stops.map(s=>s.activity),...vs.flatMap(v=>[v.name,v.category,v.main_category,v.subcategory,v.city,v.address,...v.offers.map(o=>o.title)])].join(' ').toLowerCase()
   return terms.every(q=>haystack.includes(q))&&vs.some(v=>(!filters.cat||v.main_category===filters.cat)&&(!filters.city||v.city===filters.city))&&
    matches(x,filters.mood)&&(page!=='deals'||discount(x)>0)&&
    (filters.maxCost==null||filters.maxCost===''||((x.stops?x.budget:placePrice(x))!=null&&(x.stops?x.budget:placePrice(x))<=+filters.maxCost))&&(!x.stops||!filters.maxTime||x.minutes<=+filters.maxTime)&&
    (!filters.minStops||(!x.stops&&page!=='random')||(page==='random'?filters.count:stops.length)>=+filters.minStops)
  })
  return xs
 }
 function result(){
  if(page==='feed')return ideaResults()
  if(page==='deals')return saleResults()
  const xs=filteredResults()
  if(filters.sort==='სახელით')xs.sort((a,b)=>name(a).localeCompare(name(b),'ka'))
  if(filters.sort==='ფასით')xs.sort((a,b)=>(a.budget??Infinity)-(b.budget??Infinity))
  if(filters.sort==='ხანგრძლივობით')xs.sort((a,b)=>(a.minutes??Infinity)-(b.minutes??Infinity))
  const best=x=>x.stops?Math.max(...x.stops.map(s=>discount(venue(s)))):discount(x)
  if(filters.sort==='ფასდაკლებით')xs.sort((a,b)=>best(b)-best(a))
  if(!xs.length&&page!=='search')return empty()+btn(tr('გასუფთავება','Reset filters','Сбросить'),'liveWamo.clear()','primary')
  let sortNote=''
  if(['places','search'].includes(page)&&placeSorts().some(([value])=>value===filters.sort)){
   const direction=['popular','newest','rating','price_high'].includes(filters.sort)?-1:1
   xs.sort((a,b)=>{const av=sortValue(a,filters.sort),bv=sortValue(b,filters.sort);return av===null?(bv===null?0:1):bv===null?-1:direction*(av-bv)})
   const missing=xs.filter(x=>sortValue(x,filters.sort)===null).length
   if(missing)sortNote='<p class="sort-help">'+(missing===xs.length?tr('ამ ადგილებისთვის დასალაგებელი მონაცემები არ არის.','No sorting data is available for these places.','Для этих мест нет данных для сортировки.'):tr('მონაცემების გარეშე ადგილები ბოლოსაა.','Places without sorting data appear last.','Места без данных показаны в конце.'))+'</p>'
  }
  if(page==='search')return searchSections(xs)
  if(nearbyPage())return mapResults(xs)
  if(layout()==='map'){
   const vs=[...new Set(xs.flatMap(x=>x.stops?x.stops.map(venue):[x]))]
   return '<div id="map-frame"><button class="map-start" onclick="liveWamo.mapAt(\''+vs[0].id+'\')">'+icon('map-pin')+' რუკის გახსნა · '+safe(vs[0].city)+'</button></div>'+vs.map(v=>box(link(path(v),'<b>'+name(v)+'</b>')+mapLink(v)+btn(icon('map')+' რუკაზე ნახვა',"liveWamo.mapAt('"+v.id+"')"))).join('')
  }

  if(layout()==='list'&&page==='places')return sortNote+'<div class="between section"><b>შედეგი</b><small>'+xs.length+' შედეგი</small></div><div class="venue-list">'+xs.map(x=>exploreCard(x)).join('')+'</div>'
  if(layout()==='list')return sortNote+xs.map(x=>'<div class="place-row">'+rowCard(x)+(x.stops?'':addStop(x))+'</div>').join('')
  return sortNote+'<div class="between section"><b>'+(page==='places'?'შედეგი':'შედეგები')+'</b><small>'+xs.length+' შედეგი</small></div>'+cards(xs)
 }
 const upcoming=()=>[...db.dates,...couples.dates.map(d=>d.plan)].filter(e=>!e.done&&e.when>=stamp().slice(0,16)).sort((a,b)=>a.when.localeCompare(b.when))
 function nextDates(count){
  return upcoming().slice(0,count).map(e=>link('calendar',icon('calendar-days')+'<div><small>'+safe(e.when.replace('T',' '))+'</small><b>'+safe(e.heading||all.find(x=>x.id===e.key)?.name||'პაემანი')+'</b></div>'+icon('chevron-right'),'story-row next-date')).join('')
 }
 function notices(){
  const offers=venues.flatMap(v=>v.offers.map(o=>offer(v,o)))
  const notice=(p,i,t,d)=>link(p,'<span>'+icon(i)+'</span><div><b>'+t+'</b><p>'+d+'</p></div>','notice')
  const items=[]
  if(!accounts.option('dates'))items.push(nextDates(10)||notice('feed','calendar-heart','დაგეგმე პაემანი','აღმოაჩინე იდეები და დაამატე კალენდარში'))
  if(!accounts.option('saved'))items.push(notice('favorites','heart','შენი ფავორიტები',db.saved.length+' შენახული იდეა და ადგილი'))
  if(!accounts.option('offers'))items.push(notice('deals','ticket-percent','წამოს შეთავაზებები',offers.length?offers.length+' მოქმედი შეთავაზება':'ახალი ფასდაკლებები აქ გამოჩნდება'),offers.join(''))
  return items.join('')||box(entry('settings','bell-off',tr('შეტყობინებების ჩართვა','Enable notifications','Включить уведомления')))
 }
 function dateVenues(e){
  const ids=e.stops?.length?e.stops.map(s=>s.venue_id):[e.key]
  return [...new Set(ids)].map(key=>venues.find(v=>v.id===key)).filter(Boolean)
 }
 const savingRatings=new Set()
 function visitRating(e,key){
  const stars=e.visitRatings?.[key]??((e.stops?.length||0)<=1?e.rating:null)
  return Number.isInteger(stars)&&stars>=1&&stars<=5?stars:null
 }
 function venueStars(v,index=-1){
  const selected=index<0?v.my_rating:visitRating(db.dates[index],v.id)
  const label=tr('შენი შეფასება','Your rating','Ваша оценка')
  return '<div class="rating venue-stars" role="group" aria-label="'+label+' · '+name(v)+'">'+[1,2,3,4,5].map(n=>
   `<button type="button" aria-label="${n} / 5" aria-pressed="${n===selected}" class="${n<=selected?'rated':''}" onclick="liveWamo.rateVenue('${v.id}',${n},${index})">${icon('star')}</button>`).join('')+'</div>'
 }
 function venueScore(v){
  const count=v.rating_count||0
  return `<section class="venue-score">
   <div><b>${tr('შენი შეფასება','Your rating','Ваша оценка')}</b>
   <span>${count?icon('star')+v.wamo_rating.toFixed(1)+' <small>('+count+')</small>':tr('ჯერ შეუფასებელია','No ratings yet','Пока нет оценок')}</span></div>
   ${venueStars(v)}
  </section>`
 }
 async function rateVenue(key,stars,index=-1){
  const owner=accounts.viewer,v=venues.find(x=>x.id===key)
  const visit=index<0?null:db.dates[index]
  if(index>=0&&(!visit?.done||!dateVenues(visit).includes(v)))return
  if(!v||(visit?visitRating(visit,key):v.my_rating)===stars||savingRatings.has(key))return
  if(!owner||studio)return toast(tr('გაიარე ავტორიზაცია','Sign in to rate','Войдите для оценки'))
  savingRatings.add(key)
  try{
   const result=await stories.call('venues/'+key+'/rating',{owner,stars,source:visit?'calendar':'venue'},'PUT')
   if(accounts.viewer!==owner)return
   const current=venues.find(x=>x.id===key)
   if(current)Object.assign(current,result)
   if(visit&&db.dates.includes(visit)){
    visit.visitRatings={...visit.visitRatings,[key]:stars}
    save()
   }
   if(!sheet.open&&(page==='calendar'||page==='business'&&id===key))paint(false)
  }catch{
   toast(tr('შეფასება ვერ შეინახა','Could not save rating','Не удалось сохранить оценку'))
  }finally{savingRatings.delete(key)}
 }
 function progress(dates=db.dates){
  const done=dates.filter(x=>x.done),rated=done.flatMap(e=>dateVenues(e).map(v=>visitRating(e,v.id))).filter(Boolean)
  return stats([[done.length,tr('შეხვედრა','Completed','Встреч')],[new Set(done.flatMap(e=>e.stops?.map(s=>s.venue_id)||[e.key]).filter(Boolean)).size,tr('ადგილი','Places','Мест')],[rated.length?(rated.reduce((sum,stars)=>sum+stars,0)/rated.length).toFixed(1)+' ★':'—',tr('შეფასება','Rating','Оценка')]])+(page==='profile'&&done.length?box(icon('award')+' '+(done.length>=10?'პაემნების ექსპერტი':done.length>=3?'მკვლევარი':'პირველი პაემანი')):'')
 }
 async function exportDate(i){
  const e=db.dates[i]
  if(!e||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(e.when))return
  const start=new Date(e.when+':00+04:00')
  const duration=e.stops?.reduce((n,s)=>n+s.minutes+s.travel,0)||e.minutes||60
  const end=new Date(+start+duration*60000)
  const date=d=>d.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
  const clean=v=>String(v).replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,c=>'\\'+c)
  const label=e.heading||all.find(x=>x.id===e.key)?.name||'წამო'
  const locations=(e.stops||[]).map(venue).filter(Boolean).map(v=>v.name+', '+v.address)
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Wamo//Date//KA','BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@wamoapp.onrender.com',
   'DTSTAMP:'+date(new Date()),'DTSTART:'+date(start),'DTEND:'+date(end),'SUMMARY:'+clean(label),'LOCATION:'+clean(locations.join(' → ')),'END:VEVENT','END:VCALENDAR']
  const fold=s=>Array.from(s).reduce((out,c,k)=>out+(k&&k%18===0?'\r\n ':'')+c,'')
  const file=new File([lines.map(fold).join('\r\n')+'\r\n'],'Wamo-'+e.when.slice(0,10)+'.ics',{type:'text/calendar'})
  const payload={files:[file]}
  try{
   if(navigator.share&&navigator.canShare?.(payload)){
    await navigator.share(payload)
    return
   }
  }catch(error){
   if(error.name==='AbortError')return
  }
  const a=document.createElement('a')
  a.download=file.name
  a.href=URL.createObjectURL(file);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 function dayPlan(e,i,shared=false){
  const stops=e.stops||[],start=e.when.slice(11,16),x=all.find(item=>item.id===e.key)
  const locked=e.secret&&/^[a-f0-9-]{36}$/.test(e.key)
  const heading=e.heading||x?.title||x?.name||tr('პაემანი','Date','Свидание')
  const title=locked?link('incognito/'+e.key,icon('lock')+safe(heading)):!e.heading&&x?link(path(x),safe(heading)):safe(heading)
  const duration=stops.reduce((sum,s)=>sum+s.minutes+(s.travel||0),0)
  const remove=shared?'couples.remove('+i+')':'liveWamo.remove('+i+')'
  const action=(glyph,text,fn,cls='')=>btn(icon(glyph)+text,fn,cls)
  const options=(!shared&&!e.done?action('calendar-plus',tr('ტელეფონის კალენდარი','Export to calendar','В календарь'),'liveWamo.exportDate('+i+')'):'')+
   (!shared&&!locked&&couples.linked?action('heart',tr('ასლის გაზიარება','Share a copy','Поделиться копией'),'liveWamo.shareCopy('+i+')'):'')+
   action('trash-2',tr('წაშლა','Delete','Удалить'),remove,'day-delete')
  let elapsed=0
  const single=stops.length===1&&!locked&&venue(stops[0])?.name===heading
  const price=stops.length===1&&stops[0].budget!=null?'<strong class="day-cost">'+money(stops[0].budget)+'</strong>':''
  const route=stops.map(s=>{
   const v=venue(s),from=dayTime(start,elapsed+(s.travel||0))
   elapsed+=(s.travel||0)+s.minutes
   const activity=s.activity&&s.activity!==v?.name&&s.activity!==heading?safe(s.activity):''
   return (s.travel?'<small class="day-transfer">'+icon('route')+mins(s.travel)+' · '+tr('გზა','Transfer','В пути')+'</small>':'')+'<div class="day-venue">'+(v?link(path(v),image(v).replace('alt=""','alt="'+name(v)+'"'),'day-thumb-link'):'')+'<div>'+
    (stops.length>1?'<small>'+from+' – '+dayTime(start,elapsed)+(s.budget!=null?' · '+money(s.budget):'')+'</small>':'')+
    (v?(single||v.name!==heading?link(path(v),name(v),'day-place'):''):tr('ადგილი მიუწვდომელია','Place unavailable','Место недоступно'))+
    (activity?'<p>'+activity+'</p>':'')+(v?mapLink(v,true):'')+'</div></div>'
  }).join('')
  const ratedVenues=e.done&&!shared&&!locked?dateVenues(e):[]
  const rating=ratedVenues.map(v=>(ratedVenues.length>1?'<div class="rate-place">'+name(v)+'</div>':'')+venueStars(v,i)).join('')
  return box('<div class="day-time">'+icon('clock')+start+(duration?' – '+dayTime(start,duration):'')+price+'</div>'+(single?'':'<h2>'+title+'</h2>')+
   route+(e.note?'<p class="day-note">'+icon('notebook-pen')+safe(e.note)+'</p>':'')+rating+
   '<div class="day-actions">'+(!shared?action(e.done?'rotate-ccw':'check-circle',e.done?tr('გეგმებში დაბრუნება','Restore','В планы'):tr('დასრულება','Complete','Завершить'),'liveWamo.complete('+i+')','day-finish'):'')+
   '<button type="button" class="day-more" aria-expanded="false" onclick="liveWamo.toggleDayActions(this)" aria-label="'+tr('მეტი','More','Ещё')+'">'+icon('more-horizontal')+'</button><div class="day-options" hidden>'+options+'</div></div>','day-plan')
 }
 function planner(){
  return '<div class="planning-intro">'+icon('route')+'<h2>'+tr('შენი დღე, შენი ტემპით','Plan at your pace','День в вашем ритме')+'</h2><p>'+tr('აირჩიე დასაწყისი და გაჩერებები. დროს და ფასს შემდეგაც შეცვლი.','Choose a start time and stops. Adjust times and prices later.','Выбери время и места. Детали можно изменить позже.')+'</p></div>'+
   box(`<form id="route-plan" onsubmit="event.preventDefault();liveWamo.buildRoute(this)">
   <div class="start-fields"><label>${tr('დასაწყისი','Start','Начало')}<input type="time" name="start" required value="16:00"></label>
   <label>${tr('გაჩერებები','Stops','Места')}<select name="count">${[1,2,3,4,5].map(n=>'<option '+(n===Math.min(2,venues.length)?'selected':'')+'>'+n+'</option>').join('')}</select></label></div>
   <label>${tr('ქალაქი','City','Город')}<select name="city">${cities().map(x=>'<option>'+safe(x)+'</option>').join('')}</select></label>
   <label>${tr('რა გაინტერესებს?','What interests you?','Что вам интересно?')}<input name="wishes" maxlength="200" placeholder="${safe(cats().slice(1,4).join(', '))}"></label>
   <div class="scroll suggestions">${cats().slice(1,9).map(c=>'<button type="button" onclick="this.form.wishes.value=this.textContent;this.form.count.value=1">'+safe(c)+'</button>').join('')}</div>
   <details><summary>${tr('ბიუჯეტი, დრო და განწყობა','Budget, time and mood','Бюджет, время и настроение')}</summary>
   <label>განწყობა<select name="mood"><option value="">ყველა</option>${moods().map(x=>'<option>'+safe(x)+'</option>').join('')}</select></label>
   ${input('budget','მაქსიმალური ბიუჯეტი ორისთვის (₾)','number','',false)}
   ${input('minutes','მაქსიმალური დრო (წუთი)','number','',false)}
   </details><button class="cta">${icon("wand-sparkles")} დაგეგმე</button></form>`)+
   '<div id="route-answer"></div>'+buildDay()+entry('assistant','messages-square','წამოს ასისტენტი')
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
  proposed={heading:picked?.title||tr('ჩვენი დღე','Our day','Наш день'),start:f.start,stops}
  const target=$('#route-answer')
  if(stops.length!==count)form.querySelector('details').open=true
  target.innerHTML=stops.length===count?box('<h2>'+safe(picked?.title||f.city)+'</h2><small>'+(picked?'კატალოგის გეგმა':'დრო სავარაუდოა. გადაამოწმე მარშრუტი და სამუშაო საათები.')+'</small>'+
   timeline(stops,f.start)+btn('შეცვლა და შენახვა','liveWamo.useRoute()','cta')):box('ამ პირობებით საკმარისი ადგილები ვერ მოიძებნა. შეცვალე ბიუჯეტი ან გაჩერებების რაოდენობა.')
  icons();target.scrollIntoView({block:'start'})
 }
 function assistant(){
  return '<div id="advice"></div><div id="catalog-chat">'+box(icon('sparkles')+'<h2>გამარჯობა! რით დაგეხმარო?</h2><p>მოძებნე ადგილი, აქტივობა ან იდეა კატალოგში.</p><div class="prompts">'+
   ['რომანტიკული პაემანი','გასეირნება','კაფე'].map(t=>btn(t,"liveWamo.prompt(this.textContent)")).join('')+'</div>','bot-hello')+
   '<div id="answer"></div><form id="chat-line" onsubmit="event.preventDefault();liveWamo.ask(this)"><input name="q" placeholder="მომწერე შეტყობინება…" required aria-label="შეტყობინება"><button class="circle accent-btn" aria-label="გაგზავნა">'+icon('send')+'</button></form></div>'
 }
 function catalogLimits(){
  const cost='<label class="catalog-budget">'+icon('wallet')+'<input type="number" min="0" step="0.01" aria-label="ბიუჯეტი ორისთვის" placeholder="ბიუჯეტი ორისთვის ₾" value="'+safe(filters.maxCost)+'" oninput="liveWamo.limit(\'maxCost\',this.value)"></label>'
  if(page!=='search')return cost
  return cost+'<div class="catalog-time"><small>პაემნის ხანგრძლივობა</small><div>'+durationChoices('ულიმიტო','infinity').map(([v,t])=>`<button type="button" aria-pressed="${String(filters.maxTime??'')===String(v)}" onclick="liveWamo.facet('maxTime','${v}')">${t}</button>`).join('')+'</div></div>'
 }
 const buildDay=()=>btn(icon('plus')+tr('შექმენი პაემანი','Build a date','Создать свидание'),'liveWamo.custom()','primary')
 function premiumWall(){
  return headline('პრემიუმი','პაემნის იდეები','ეს ჯერ დასაწყისია')+
   '<section class="idea-poster lead wall"><div class="idea-art">'+pic('evening')+'<span>'+icon('lock')+' პრემიუმი</span></div><div class="idea-copy"><h2>ერთი დღე, ორი ადამიანი</h2><p>აირჩიე ჩვენი გუნდის შედგენილი გეგმა ან აღმოაჩინე საიდუმლო ადგილები ეტაპობრივად.</p></div></section>'+
   link('subscription',icon('crown')+' გახდი წევრი','cta')+btn('წვდომის განახლება','liveWamo.sync()','primary')
 }
 const text=(label,value)=>value?`<h2>${label}</h2><p class="live-description">${safe(value)}</p>`:''
 function plannedIntro(x,route){
  const g=x.guide||{}
  const photos=[x,...new Set(route.map(venue).filter(v=>v.photo_size))]
  const photoIndex=photos[filters.slide]?filters.slide:0
  const hero=`<div class="spot-photo date-photo" data-illustrative="${photos[photoIndex].photo_size==null}">
   <button class="date-expand" type="button" aria-label="ფოტოს გადიდება" onclick="liveWamo.zoom()">${image(photos[photoIndex])}${icon('expand')}${photos.length>1?'<span class="gallery-total">'+icon('images')+' '+(photoIndex+1)+' / '+photos.length+'</span>':''}</button>
   ${favorite(x)}${photos[photoIndex].photo_size==null?'<small>'+tr('საილუსტრაციო ფოტო','Illustrative image','Иллюстрация')+'</small>':''}</div>`+
   (photos.length>1?'<div class="scroll">'+photos.map((v,n)=>btn(image(v),`liveWamo.slide(${n})`,'day-thumb'+(photoIndex===n?' selected':''))).join('')+'</div>':'')
  return hero+'<section class="program-info"><div class="between"><b>სავარაუდო ფასი ორისთვის</b><strong>'+money(x.budget)+'</strong></div>'+
   '<div class="idea-meta"><span>'+icon('clock')+safe(g.start||'10:00')+'</span><span>'+icon('timer')+mins(x.minutes)+'</span><span>'+icon('map-pin')+stopCount(x.secret?x.count:route.length)+'</span></div></section>'+
   '<p class="live-description">'+safe(x.description)+'</p>'+text('სირთულე',g.difficulty)
 }
 function plannedFooter(g,related){
  return text('რა წაიღოთ',g.bring)+text('საუკეთესო დრო',g.tips)+
   (related.length?'<h2>მსგავსი იდეები</h2>'+cards(related):'')
 }
 function incognito(){
  if(!ideaAccess)return premiumWall()
  const x=surprises.find(item=>item.id===id)
  if(!x)return backBtn()+empty()
  const n=x.revealed.length,g=x.guide
  const score=y=>(g.mood&&g.mood===y.guide.mood?2:0)+(venue(y)?.city===x.city?1:0)
  const related=ideas.filter(y=>score(y)>0).sort((a,b)=>score(b)-score(a)).slice(0,4)
  return plannedIntro(x,x.revealed)+
   (n!==x.count?'<div class="program-actions">'+btn(icon('calendar-plus')+' წინასწარ დაგეგმვა','liveWamo.scheduleIdea()','cta')+'</div>':'')+
   '<div class="mystery">'+
   '<div class="between section"><h2>შენი მარშრუტი</h2><b class="pink">'+n+' / '+x.count+'</b></div>'+
   (n?timeline(x.revealed,g.start):'')+
   (n===x.count?btn(icon('calendar-plus')+' კალენდარში დამატება','liveWamo.saveMystery()','cta'):
    '<div class="sealed">'+icon('lock')+'<b>საიდუმლო ადგილი №'+(n+1)+'</b><p>'+(n?'შემდეგი ადგილის გასახსნელად დაადასტურე, რომ წინა ადგილზე ხარ.':'პირველი ადგილის გასახსნელად დაადასტურე შენი მდებარეობა ნებისმიერი ადგილიდან.')+'</p><small>მდებარეობა მხოლოდ შემოწმებისთვის გამოიყენება და არ ინახება.</small>'+
    btn(icon('locate-fixed')+' მდებარეობის დადასტურება','liveWamo.reveal(false)','cta')+'<p role="status" id="reveal-status"></p></div>'+
    btn(icon('shield-alert')+' საგანგებო გახსნა','liveWamo.reveal(true)','emergency'))+'</div>'+plannedFooter(g,related)
 }
 async function reveal(emergency){
  const x=surprises.find(item=>item.id===id),status=$('#reveal-status')
  if(!x||!status)return
  if(emergency&&!confirm('საგანგებო გახსნა ყველა საიდუმლო ადგილს გამოაჩენს მდებარეობის შემოწმების გარეშე. გაგრძელება?'))return
  const button=$('.sealed .cta')
  button.disabled=true
  status.textContent=emergency?'იტვირთება…':'ვამოწმებთ მდებარეობას…'
  try{
   const body={previous:x.revealed.length}
   if(emergency)Object.assign(body,{emergency:true,confirmed:true})
   else{
    const pos=await new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(ok,no,{maximumAge:0,enableHighAccuracy:true,timeout:15000}))
    if(!status.isConnected)return
    const {latitude,longitude,accuracy}=pos.coords
    Object.assign(body,{latitude,longitude,accuracy,timestamp:pos.timestamp})
   }
   const response=await fetch('/api/incognito/'+x.id+'/reveal'+(studio?'?studio=1':''),{method:'POST',headers:{'Content-Type':'application/json','X-Wamo':'1'},body:JSON.stringify(body)})
   if(!status.isConnected)return
   if(!response.ok){
    status.textContent=({400:'მდებარეობა საკმარისად ზუსტი არ არის. სცადე ხელახლა.',422:'მიუახლოვდი წინა ადგილს 150 მეტრის მანძილზე.',403:'საჭიროა პრემიუმ წევრობა.'})[response.status]||'განაახლე გვერდი და სცადე ხელახლა.'
    return
   }
   const stops=await response.json()
   if(!status.isConnected)return
   x.revealed=stops
   paint(false)
   $('.mystery .journey .box:last-child')?.scrollIntoView({block:'center'})
  }catch{status.textContent='ვერ მოხერხდა დადასტურება. შეამოწმე კავშირი და მდებარეობის ნებართვა.'}
  finally{button.disabled=false}
 }
 const durationChoices=(unlimited,symbol)=>[[60,'1 სთ','clock-1'],[120,'2 სთ','clock-2'],[180,'3 სთ','clock-3'],['',unlimited,symbol]]
 function ideaLibrary(){
  if(!ideaAccess)return premiumWall()
  const list=[...ideas,...surprises]
  const ideaMoods=moods()
  const cityNames=cityChoices()
  const intro=headline('შთაგონება','პაემნის იდეები','შენი თავგადასავალი, ჩვენი გეგმები.')
  if(!list.length)return intro+blank('sparkles','პირველი იდეები მალე გამოჩნდება','აქ ჩვენი გუნდის მიერ დაგეგმილ პაემნებს იპოვი.')
  const views=[['','ყველა','layers'],['saved','რჩეული','heart']]
  const selected=views[filters.savedOnly?1:0]
  return intro+`<details class="fold feed-filters idea-filters" ${filters.expanded?'open':''} ontoggle="if(this.isConnected)filters.expanded=this.open">
   <summary>${icon('sliders-horizontal')}<span class="filter-title"><b>ფილტრები</b><small>${catalogSummary()||selected[1]}</small></span></summary>
   <div class="filter-content">
    <div class="search">${icon('search')}<input type="search" aria-label="მოძებნე პაემანი" placeholder="მოძებნე იდეა ან ადგილი" value="${safe(filters.q)}" oninput="liveWamo.search(this.value)"></div>
    <label class="idea-budget">${icon('wallet')}<input aria-label="ბიუჯეტი ორისთვის" type="number" min="0" placeholder="ბიუჯეტი ორისთვის ₾" value="${safe(filters.maxCost)}" oninput="liveWamo.limit('maxCost',this.value)"></label>
    <span class=idea-divider aria-hidden=true></span>
    ${views.map(([k,t,i])=>`<button type="button" aria-pressed="${selected[0]===k}" onclick="liveWamo.facet('savedOnly',${!!k})">${icon(i)}${t}</button>`).join('')}
    <span class=idea-divider aria-hidden=true></span>
    ${options('city','ქალაქი',cityNames)}${options('mood','განწყობა',ideaMoods)}${options('cat','კატეგორია',categories.map(c=>c.name))}
    <fieldset class="idea-duration"><legend>ხანგრძლივობა</legend><div class="shuffle-moods shuffle-duration">
     ${durationChoices('ულიმიტო','infinity').map(([v,t,i])=>`<button type="button" data-pick="maxTime" aria-pressed="${String(filters.maxTime??'')===String(v)}" onclick="liveWamo.facet('maxTime','${v}')">${icon(i)}${t}</button>`).join('')}
    </div></fieldset>
    <fieldset class="idea-min"><legend>მინ. ადგილები</legend><div class="shuffle-count">
     ${[1,2,3].map(n=>`<button type="button" aria-pressed="${Number(filters.minStops||1)===n}" onclick="liveWamo.facet('minStops',${n})">${n}</button>`).join('')}
    </div></fieldset>
    <button class="reset-ideas" type="button" onclick="liveWamo.clear()">${icon('rotate-ccw')} გასუფთავება</button>
   </div></details><div id="results">${ideaResults()}</div>`
 }
 function matchingIdeas(){
  if(!ideaAccess)return []
  const terms=(filters.q||'').trim().toLowerCase().split(/\s+/)
  const secret=surprises.filter(x=>!filters.cat&&(!filters.savedOnly||db.saved.includes(x.id))&&terms.every(q=>[x.title,x.description,x.city,x.guide.mood].join(' ').toLowerCase().includes(q))&&
   (!filters.city||x.city===filters.city)&&(!filters.mood||x.guide.mood===filters.mood)&&
   (!filters.maxCost||(x.budget!=null&&x.budget<=+filters.maxCost))&&(!filters.maxTime||x.minutes<=+filters.maxTime)&&(!filters.minStops||x.count>=+filters.minStops))
  return [...secret,...filteredResults(ideas)]
 }
 function ideaResults(){
  const items=matchingIdeas()
  if(!items.length)return blank('sparkles','პაემანი ვერ მოიძებნა','სცადე სხვა პირობები.')+btn('გასუფთავება','liveWamo.clear()','primary')
  function card(x,featured){
   const city=x.secret?x.city:venue(x).city
   const tag=x.secret?'ინკოგნიტო':x.guide.mood||'პაემანი ორისთვის'
   const details='<span>'+icon('clock')+mins(x.minutes)+'</span><span>'+icon(x.secret?'lock':'map-pin')+(x.count||x.stops.length)+' ადგილი</span>'
   const content='<div class="idea-art">'+image(x)+'<span>'+icon(x.secret?'venetian-mask':'sparkles')+safe(tag)+'</span></div>'+
    '<div class="idea-copy"><small>'+safe(city)+' · '+safe(x.guide.start||'10:00')+'</small>'+(x.secret?'<h2 class="incognito-title">ინკოგნიტო</h2>':'<h2>'+name(x)+'</h2>')+
    (featured?'<p>'+(x.secret?'ადგილებს ეტაპობრივად აღმოაჩენ.':safe(x.description))+'</p>':'')+'<div class="idea-meta">'+details+'</div>'+
    '<div class="between"><strong>'+money(x.budget)+'</strong>'+icon('arrow-up-right')+'</div></div>'
   return '<article class="idea-poster '+(featured?'lead':'')+'">'+link((x.secret?'incognito/':'date/')+x.id,content) + (x.secret?'':favorite(x))+'</article>'
  }
  return card(items[0],true)+(items.length>1?'<div class="between section"><b>სხვა იდეები</b><small>'+(items.length-1)+'</small></div><div class="idea-grid">'+items.slice(1).map(x=>card(x,false)).join('')+'</div>':'')
 }
 const catalogSummary=()=>safe(catalogSummaryText())
 function catalogSummaryText(){
  const tags=[filters.city,filters.cat,filters.mood,filters.maxCost&&'≤ ₾'+filters.maxCost,
   filters.savedOnly&&tr('რჩეული','Saved','Избранное')]
  if(page==='feed'||page==='search')tags.push(filters.maxTime&&'≤ '+mins(+filters.maxTime),filters.minStops>1&&stopCount(filters.minStops)+'+')
  if(page==='deals'||page==='search')tags.push(filters.percent&&filters.percent+'%+')
  if(page==='feed')tags.unshift(filters.q)
  return tags.filter(Boolean).join(' · ')
 }
 function browse(){
  const intro=page==='places'?headline(tr('შენი მარშრუტი','Your route','Ваш маршрут'),tr('ადგილები','Places','Места'),tr('შექმენი შენი იდეალური პაემანი.','Create your perfect date.','Создай идеальное свидание.'),round('map','map','რუკა')):
   page==='search'?headline(tr('აღმოაჩინე','Discover','Откройте'),tr('ძებნა','Search','Поиск'),'',round('map','map','რუკა')):''
  const label=page==='places'?tr('ფილტრები და ხედი','Filters and view','Фильтры и вид'):tr('ფილტრები','Filters','Фильтры')
  return intro+`<div class="search">${icon('search')}<input type="search" aria-label="ძებნა" placeholder="მოძებნე ადგილი, იდეა, მისამართი…" value="${safe(filters.q)}" oninput="liveWamo.search(this.value)"></div>
   <details class="fold" ${filters.expanded?'open':''} ontoggle="if(this.isConnected)filters.expanded=this.open"><summary>${icon('sliders-horizontal')}<span class="filter-title"><b>${label}</b><small>${catalogSummary()||tr('მოარგე ძიება შენს სურვილს','Make it your kind of day','Настройте поиск под себя')}</small></span></summary>${refine()}</details>
   <div id="results">${result()}</div>`
 }
 const offer=(v,o)=>box(`<strong class="gold">−${o.discount}% · ${safe(o.title)}</strong><p>${safe(o.terms)}</p>${offerHasPrice(o)?`<p><del>${offerMoney(o.original_price_for_two)}</del> → <strong>${offerMoney(o.sale_price_for_two)}</strong> / 2</p>`:''}<small>${o.starts_on} — ${o.ends_on}</small>`+link(path(v),name(v)+' →','pink'))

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
 function venueSlides(x){
  const extras=(x.gallery||[]).map(key=>'/api/venues/'+x.id+'/gallery/'+key)
  if(x.photo_size||!extras.length)extras.unshift(null)
  return extras
 }
 function openGallery(){
  const x=venues.find(v=>v.id===id),cover=$('.spot-photo img')
  if(!x||!cover)return
  const pictures=venueSlides(x).map(src=>src||cover.src)
  const viewer=document.createElement('dialog')
  viewer.className='spot-viewer'
  viewer.setAttribute('aria-label',x.name)
  viewer.innerHTML=`<div class="viewer-head"><b>${name(x)}</b><span class="viewer-count" aria-live="polite"></span>
   <button aria-label="${tr('დახურვა','Close','Закрыть')}">${icon('x')}</button></div>
   <div class="viewer-track"></div>
   ${pictures.length>1?`<div class="viewer-controls">
   <button aria-label="${tr('წინა ფოტო','Previous photo','Предыдущее фото')}">${icon('chevron-left')}</button>
   <button aria-label="${tr('შემდეგი ფოტო','Next photo','Следующее фото')}">${icon('chevron-right')}</button></div>`:''}`
  app.append(viewer)
  const track=viewer.querySelector('.viewer-track'),counter=viewer.querySelector('.viewer-count')
  const [close,prev,next]=viewer.querySelectorAll('button')
  for(const [i,src] of pictures.entries()){
   const img=document.createElement('img')
   img.alt=x.name+' · '+(i+1);img.loading=i?'lazy':'eager';img.src=src
   track.append(img)
  }
  function update(){
   const i=Math.round(track.scrollLeft/track.clientWidth)
   counter.textContent=(i+1)+' / '+pictures.length
   if(prev){prev.disabled=i===0;next.disabled=i===pictures.length-1}
  }
  const move=step=>track.scrollBy({left:step*track.clientWidth})
  if(prev){prev.onclick=()=>move(-1);next.onclick=()=>move(1)}
  track.onscroll=update
  viewer.onkeydown=e=>{
   if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}
  }
  close.onclick=()=>viewer.close()
  viewer.onclose=()=>viewer.remove()
  icons();viewer.showModal();update()
 }
 let serverOffset=0
 const localNow=()=>new Date(Date.now()+serverOffset)
 let hoursTimer
 function showHours(){
  clearTimeout(hoursTimer)
  const box=document.getElementById('spot-hours')
  if(!box)return
  const raw=venues.find(v=>v.id===id)?.hours
  const schedule=venueHours.read(raw,localNow())
  if(!schedule){
   box.innerHTML='<div class="hours-note">'+icon('clock')+safe(raw||tr('სამუშაო საათები უცნობია','Hours unavailable','Часы работы неизвестны'))+'</div>'
   return
  }
  const {today,active,labels,carry}=schedule
  const closed=tr('დაკეტილია','Closed','Закрыто')
  const weekday=tr('ორშაბათი სამშაბათი ოთხშაბათი ხუთშაბათი პარასკევი შაბათი კვირა','Monday Tuesday Wednesday Thursday Friday Saturday Sunday','Понедельник Вторник Среда Четверг Пятница Суббота Воскресенье').split(' ')
  const expanded=box.querySelector('details')?.open
  const focused=box.contains(document.activeElement)
  const summary=active?tr('ღიაა','Open now','Открыто'):closed
  const markup='<details><summary><b class="'+(active?'hours-open':'hours-closed')+'">'+summary+'</b><span>'+ (carry||labels[today]||tr('დღეს არ იხსნება','No opening today','Сегодня не открывается'))+'</span>'+icon('chevron-down')+'</summary>'+
   labels.map((label,i)=>'<div class="'+(i===today?'hours-today':'')+'"><span>'+weekday[i]+'</span><span>'+(label||closed)+'</span></div>').join('')+'</details>'
  if(box.dataset.schedule!==markup){
   box.innerHTML=markup
   box.dataset.schedule=markup
   box.querySelector('details').open=!!expanded
   if(focused)box.querySelector('summary').focus({preventScroll:true})
   icons()
  }
  hoursTimer=setTimeout(showHours,60010-localNow().getTime()%60000)
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)showHours()})
 function venueChecklist(title,text){
  const lines=(text||'').split(/\r?\n/).map(line=>line.trim()).filter(Boolean)
  if(!lines.length)return ''
  return '<section class="spot-checklist"><h2>'+title+'</h2><ul>'+
   lines.map(line=>'<li>'+icon('check')+'<span>'+safe(line)+'</span></li>').join('')+'</ul></section>'
 }
 function spotDetails(x,customize,add){
  const slides=venueSlides(x)
  const category=x.main_category||x.category
  const symbol=categoryIcons.get(category)||'map-pin'
  const moods=moodRules.filter(rule=>venueMood(x,rule))
  const preview=examplePrice(x)
  const description=x.description||(preview&&x.name==='Café Stamba'?tr('პაემნის იდეა — დაიწყეთ დღე ფინჯანი ყავით, შეარჩიეთ დესერტი ორისთვის და შემდეგ გაისეირნეთ ვერაზე.','Date idea — start with coffee, share a dessert and take a walk through Vera.','Идея свидания — начните с кофе, разделите десерт и прогуляйтесь по району Вера.'):'')
  const deals=preview?[{discount:25,title:tr('საჩვენებელი შეთავაზება','Sample offer','Пример предложения'),terms:tr('მაგალითი ორისთვის','Example for two','Пример на двоих'),sale_price_for_two:90,original_price_for_two:120}]:x.offers
  const offerCards=deals.map(o=>`<section class="spot-offer">
   <div class="spot-promo">${icon('flame')}<span>${preview?safe(o.title):tr('წამოს შეთავაზება','Wamo offer','Предложение Wamo')}</span><b>−${o.discount}%</b></div>
   ${preview?'':'<strong>'+safe(o.title)+'</strong>'}<p>${safe(o.terms)}</p>
   ${offerHasPrice(o)?'<div class="spot-cost"><span>'+offerMoney(o.sale_price_for_two)+'</span> <del>'+offerMoney(o.original_price_for_two)+'</del></div>':''}
   ${preview?'':'<small>'+safe(o.starts_on)+' — '+safe(o.ends_on)+'</small>'}
  </section>`).join('')
  const tel=x.phone?'tel:'+safe(x.phone.replace(/[^+0-9]/g,'')):''
  return `<div class="spot">
   <div class="spot-photo"><button onclick="liveWamo.zoom()" aria-label="${tr('ფოტოს გადიდება','Enlarge photo','Увеличить фото')}">${slides[0]?'<img alt="" src="'+slides[0]+'">':image(x)}${icon('expand')}${slides.length>1?'<span class="gallery-total">'+icon('images')+' 1 / '+slides.length+'</span>':''}</button>
   ${favorite(x)}${!slides[0]&&x.photo_size==null?'<small>'+tr('საილუსტრაციო ფოტო','Illustrative image','Иллюстрация')+'</small>':''}</div>
   <article class="spot-sheet">
    <div class="spot-name"><span>${icon(symbol)}</span><div><h1>${name(x)}</h1>
    ${x.partner?'<div class="spot-meta">'+icon('badge-check')+status(x)+'</div>':''}</div></div>
    ${mapLink(x,true)}
    <div id="spot-hours"></div>
    ${offerCards}
    <div class="spot-plan">${addStop(x)}</div>
   </article>
   ${venueScore(x)}
   <section class="spot-info">
    ${description?'<h2>'+tr('აღწერა','About','Описание')+'</h2><p>'+safe(description)+'</p>':''}
    <div class="spot-tags"><div class="venue-categories"><span>${icon(symbol)}${safe(category)}</span>${x.subcategory?'<span>'+icon('tag')+safe(x.subcategory)+'</span>':''}</div>
    ${moods.length?'<div class="venue-moods">'+moods.map(m=>'<span>'+icon(moodIcons.get(m.name)||'sparkles')+safe(m.name)+'</span>').join('')+'</div>':''}
    </div>
   </section>
   ${preview?'<div class="spot-average">'+tr('ფასის მაგალითი ორისთვის','Sample price for two','Пример цены на двоих')+'<strong>₾90 – ₾120</strong></div>':Number.isFinite(x.price_for_two)?'<div class="spot-average">'+tr('საშუალო ფასი ორისთვის','Average price for two','Средняя цена на двоих')+'<strong>≈ '+offerMoney(x.price_for_two)+'</strong></div>':''}
   ${venueChecklist(tr('რა შედის','What’s included','Что входит'),x.included_items)}
   ${venueChecklist(tr('რა წაიღოთ','What to bring','Что взять с собой'),x.bring_items)}
   <div class="spot-links">
    ${tel?'<a href="'+tel+'">'+icon('phone')+safe(x.phone)+'</a>':''}
    <a href="${safe(x.source)}" rel="noopener noreferrer" target="_blank">${icon('external-link')}${tr('ოფიციალური გვერდი','Official site','Официальный сайт')}</a>
   </div>
   <div class="venue-actions">${customize}${add}</div>
  </div>`
 }
 function detail(){
  if(page==='date'&&!ideaAccess)return premiumWall()
  const x=all.find(i=>i.id===id)
  if(!x)return backBtn()+empty()+entry('feed','heart','იდეები')
  const route=x.stops||[],g=x.guide||{}
  const customize=btn(icon('sliders-horizontal')+tr('დაგეგმე შენი დღე','Customize your day','Настроить день'),`liveWamo.custom('${x.id}')`,'primary')
  const add=btn(icon('calendar-plus')+' კალენდარში დამატება',`liveWamo.plan('${x.id}')`,'cta')
  if(!route.length)return spotDetails(x,customize,add)
  const related=ideas.filter(y=>y.id!==x.id&&((g.mood&&g.mood===y.guide.mood)||y.stops.some(s=>route.some(r=>venue(r).category===venue(s).category)))).slice(0,4)
  return plannedIntro(x,route)+
   '<div class="program-actions">'+btn(icon('calendar-plus')+' კალენდარში დამატება','liveWamo.scheduleIdea()','cta')+'</div>'+
   '<h2>დღის გეგმა</h2>'+timeline(route,g.start)+
   text('რა შედის',g.included)+plannedFooter(g,related)
 }
 function custom(key,index=-1,shared=null,seed=null){
  const old=shared?.plan||db.dates[index],x=all.find(i=>i.id===(old?.key||key))
  const start=seed?.start||x?.guide?.start||'16:00'
  const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1)
  const when=old?.when||((seed?.day||filters.day||(start<stamp().slice(11)?stamp(tomorrow).slice(0,10):today()))+'T'+start)
  modal(tr('დაგეგმე შენი დღე','Customize your day','Настроить день'),`<small>${shared?couples.label():local()}</small><form id="customDay">
   ${input('heading',tr('სათაური','Date title','Название'),'text',old?.heading||seed?.heading||x?.title||x?.name||'')}
   <div class="start-fields">${input('day',tr('თარიღი','Date','Дата'),'date',when.slice(0,10))}
   ${input('start',tr('დასაწყისი','Start','Начало'),'time',when.slice(11,16))}</div>
   ${seed?'<small>'+tr('გადაამოწმე თარიღი, დრო და ფასები. ეს გეგმა ჯავშანი არ არის.','Check dates, times and prices. This plan does not reserve a table.','Проверь дату, время и цены. План не бронирует столик.')+'</small>':''}
   <div class="route-summary" aria-live="polite"></div><div class="day-builder"></div>${input('note','შენიშვნა','text',old?.note,false)}<button class="cta">${shared?couples.label():"კალენდარში დამატება"}</button></form>`)
  const form=$('#customDay'),f=form.elements
  const read=dayEditor(form.querySelector('.day-builder'),venues,seed?.stops||old?.stops||x?.stops||(x?[{venue_id:x.id,activity:x.name}]:[]),f.start,(stops,summary)=>{
   form.querySelector('.route-summary').textContent=stopCount(stops.length)+' · '+summary
  },tr,!!seed?.randomDate)
  form.onsubmit=e=>{
   e.preventDefault()
   const stops=read()
   if(!f.heading.value.trim()||stops.some(s=>!s.activity))return toast(tr('შეავსეთ ველები','Enter a title and activity at each stop','Заполните поля'))
   const row={...(old?.done&&!shared?{done:true}:{}),heading:f.heading.value.trim(),when:f.day.value+'T'+f.start.value,note:f.note.value,key:x?.id,stops}
   if(shared){
    const button=form.querySelector('.cta')
    button.disabled=true
    couples.run(shared.id?'edit':'add',{...shared,plan:row}).finally(()=>button.disabled=false)
   }else{
    if(seed?.fromTray){selection=[];remember()}
    saveDate(row,index)
   }
  }
 }
 function scheduleIdea(index=-1){
  const old=db.dates[index],x=[...ideas,...surprises].find(item=>item.id===(old?.key||id))
  if(!x)return go('feed')
  const start=x.guide.start||'18:00'
  const when=old?.when||georgiaDay(1)+'T'+start
  const locked=x.secret&&x.revealed.length<x.count
  modal(x.secret?'ინკოგნიტო':'პაემნის დაგეგმვა', '<form id="secret-plan"><b>'+name(x)+'</b>'+input('when','თარიღი და დრო','datetime-local',when)+
   '<small>'+(locked?'ადგილი საიდუმლოდ დარჩება. ':'')+'კალენდარში დამატება ჯავშანს არ ნიშნავს.</small>'+input('note','შენიშვნა','text',old?.note,false)+'<button class="cta">შენახვა</button></form>')
  $('#secret-plan').onsubmit=e=>{
   e.preventDefault()
   const data=new FormData(e.currentTarget)
   saveDate({key:x.id,secret:!!locked,stops:locked?undefined:x.stops||x.revealed,heading:x.title,when:data.get('when'),note:data.get('note'),minutes:x.minutes},index)
  }
 }
 function saveDate(row,i){
  if(i===-1)db.dates.push(row)
  else{
   row={...db.dates[i],...row}
   db.dates[i]=row
  }
  db.dates.sort((a,b)=>a.when.localeCompare(b.when));save();sheet.close()
  const day=row.when.slice(0,10)
  const root=routesCache.get('#calendar')
  if(root){root.filters.monthStart=day.slice(0,7)+'-01';root.filters.day=day}
  const target=routesCache.get('#calendar/'+day)
  if(target)target.filters.past=!!row.done
  if(page==='calendar'&&id===day)filters.past=!!row.done
  go('calendar/'+day)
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
 return `<div class="between"><h2>${icon('heart')} ${couples.label()}</h2>${btn(icon('refresh-cw'),'couples.refresh()','circle')}</div>`+
 btn(icon('plus')+tr('საერთო პაემანი','New shared date','Общее свидание'),"liveWamo.custom(null,-1,{})",'primary')+'<br><br>'+
 couples.dates.map(({plan:e},i)=>{
  if(filters.day&&!e.when.startsWith(filters.day))return ''
  return dayPlan(e,i,true)
 }).join('')
}
function addPreviewDates(){
 const url=new URL(location.href)
 if(!['localhost','127.0.0.1'].includes(url.hostname)||url.searchParams.get('sampleDates')!=='1'||!venues.length)return
 const samples=[['Café Stamba','2026-12-30T12:00',42],['Fabrika Tbilisi','2026-12-31T16:30',65],['Funicular Restaurant','2027-01-02T19:00',150]]
 for(const [heading,when,budget] of samples){
  const v=venues.find(x=>x.name===heading)
  if(!v||db.dates.some(d=>d.when===when))continue
  db.dates.push({key:v.id,heading,when,stops:[{...seedStops([v])[0],budget}]})
 }
 db.dates.sort((a,b)=>a.when.localeCompare(b.when))
 save()
 url.searchParams.delete('sampleDates')
 history.replaceState(history.state,'',url)
}
function calendarDay(){
 return /^\d{4}-\d{2}-\d{2}$/.test(id)&&!id.startsWith('0000')&&Number.isFinite(Date.parse(id))&&new Date(id).toISOString().slice(0,10)===id
}
async function loadDayMemories(target,day){
 try{
  const posts=await stories.call('calendar/memories/'+day)
  if(!target.isConnected||!posts.length)return
  target.innerHTML='<h2>'+tr('მოგონებები','Memories','Воспоминания')+'</h2>'+posts.map(p=>link('post/'+p.id,
   (p.photo?'<img loading="lazy" alt="" src="/api/stories/'+p.id+'/photo">':'')+'<span>'+safe(p.body)+'</span>','day-memory')).join('')
 }catch{
  if(target.isConnected)target.textContent=tr('მოგონებები ვერ ჩაიტვირთა','Could not load memories','Не удалось загрузить воспоминания')
 }
}
function calendarGrid(){
 if(page==='profile')return month(upcoming(),true,true)
 return month([...db.dates,...couples.dates.map(d=>d.plan)],true)
}
function browseMonth(step){
 const panel=$('.date-calendar')
 if(!panel)return
 const current=filters.monthStart||filters.day||today()
 const next=new Date((step?current:today())+'T12:00')
 next.setMonth(next.getMonth()+step,1)
 filters.monthStart=stamp(next).slice(0,10)
 if(!step)filters.day=null
 const template=document.createElement('template')
 template.innerHTML=calendarGrid()
 const direction=step||Math.sign(next-new Date(current.slice(0,7)+'-01T12:00'))
 const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches
 for(const selector of ['.between b','.week']){
  const old=panel.querySelector(selector),fresh=template.content.querySelector(selector)
  const height=old.getBoundingClientRect().height
  old.replaceWith(fresh)
  if(!motion)continue
  const distance=direction*(selector==='.week'?24:12)
  const timing={duration:260,easing:'cubic-bezier(.2,.75,.25,1)'}
  fresh.animate([{opacity:0,transform:'translateX('+distance+'px)'},{opacity:1,transform:'none'}],timing)
  if(selector==='.week'&&height!==fresh.offsetHeight){
   fresh.animate([{height:height+'px'},{height:fresh.offsetHeight+'px'}],timing)
  }
 }
}
function diary(){
 addPreviewDates()
 if(!calendarDay()){
  return '<section class="date-calendar">'+calendarGrid()+'</section>'
 }
 filters.day=id
 const dates=db.dates.filter(d=>d.when.startsWith(id))
 const completed=dates.filter(d=>d.done).length
 const planned=dates.length-completed+couples.dates.filter(d=>d.plan.when.startsWith(id)).length
 const past=filters.past??(!planned&&completed>0)
 const tabs='<div class="segments">'+[false,true].map(x=>btn('<span class="icon-label"><span>'+(x?tr('დასრულებული','Completed','Завершено'):tr('დაგეგმილი','Planned','В планах'))+'</span><span class="icon-count">'+(x?completed:planned)+'</span></span>','liveWamo.stage('+x+')',past===x?'chosen':'')).join('')+'</div>'
 const empty=past?tr('დასრულებული პაემნები არ არის','No completed dates','Нет завершённых свиданий'):tr('ამ დღისთვის პაემანი არ დაგიგეგმავს','No dates planned for this day','На этот день нет планов')
 const actions=!past&&!planned?link('places',icon('plus')+tr('დაგეგმე პაემანი','Plan a date','Запланировать свидание'),'cta'):''
 return '<div class="day-content">'+tabs+((past?completed:planned)?'':'<p class="day-empty">'+empty+'</p>'+actions)+
 (past?(completed?progress(dates):''):sharedCalendar())+
 (couples.linked&&dates.some(d=>!!d.done===past)?'<h2>'+tr('პირადი','Private','Личное')+'</h2>':'')+
  db.dates.map((e,i)=>{
   if(!!e.done!==past)return ''
   if(filters.day&&!e.when.startsWith(filters.day))return ''
   return dayPlan(e,i)
  }).join('')+(past&&completed?'<section id="day-memories"></section>':'')+'</div>'
}
function menu(){
 const planning=[
  ['calendar','calendar-days',tr('ჩემი პაემნები','My dates','Мои свидания')],
  ['favorites','bookmark',tr('ფავორიტები','Favorites','Избранное')],
  ['feed','sparkles',tr('პაემნის იდეები','Date ideas','Идеи свиданий')],
  ['random','dices',tr('შემირჩიე პაემანი','Surprise me','Случайное свидание')],
  ['assistant','bot',tr('ასისტენტი','Assistant','Ассистент')]
 ]
 const tools=[
  ['deals','ticket-percent',tr('წამოს შეთავაზებები','Wamo offers','Предложения Wamo')],
  ['settings','settings',tr('პარამეტრები','Settings','Настройки')]
 ]
 const group=items=>'<div class="drawer-links">'+items.map(([route,symbol,label])=>
  link(route,'<span>'+icon(symbol)+'</span><b>'+label+'</b>'+icon('chevron-right'),page===route?'current':'')).join('')+'</div>'
 return `<dialog id="main-menu" aria-labelledby="drawer-title">
  <div class="drawer-panel">
   <div class="drawer-head"><strong id="drawer-title">${tr('მენიუ','Menu','Меню')}</strong>
    <button type="button" autofocus aria-label="${tr('დახურვა','Close','Закрыть')}" onclick="toggleMenu(false)">${icon('x')}</button>
   </div>
   ${group(planning)}${group(tools)}
  </div>
 </dialog>`
}
function profileCalendar(){
 const plans=upcoming(),next=plans[0]
 const date=next&&new Date(next.when)
 const monthLabel=next&&(db.lang?date.toLocaleDateString(db.lang===1?'en-GB':'ru-RU',{month:'short'}):'იან თებ მარ აპრ მაი ივნ ივლ აგვ სექ ოქტ ნოე დეკ'.split(' ')[date.getMonth()])
 const badge=next?`<time datetime="${safe(next.when)}"><strong>${date.getDate()}</strong>${monthLabel}</time>`:icon('calendar-heart')
 const label=next?'':tr('დაგეგმილი პაემნები არ არის','No upcoming dates','Нет запланированных свиданий')
 const time=next?'<span>'+icon('clock')+safe(next.when.slice(11,16))+'</span>':''
 const title=next?safe(next.heading||all.find(v=>v.id===next.key)?.name||tr('პაემანი','Date','Свидание')):tr('კალენდრის გახსნა','Open calendar','Открыть календарь')
 const reminder=link(next?'calendar/'+next.when.slice(0,10):'calendar',badge+'<div>'+(next?'<b>'+title+'</b><small>'+time+'</small>':'<small>'+label+'</small><b>'+title+'</b>')+'</div>'+icon('chevron-right'),'profile-reminder')
 return '<section class="date-calendar mini-calendar">'+month(plans,true,true)+reminder+'</section>'
}
function profileLive(){
 return `<div class="profile-space">${accounts.panel()}${progress()}
 ${profileCalendar()}
 <div class="person-menu">${entry('couple','heart',tr('წყვილის ანგარიში','Partner settings','Настройки пары'))}${entry('archive','images','ჩემი არქივი')}${entry('subscription','crown','ჩემი გამოწერა')}${entry('games','gamepad-2','თამაშები')}
 ${entry('settings','settings',tr('პარამეტრები','Settings','Настройки'))}
 ${entry('onboarding','sparkles','წამო')}
 <a class="entry" href="/manage">${icon('shield')}<b class="grow">${tr('მართვა','Manage','Управление')}</b>${icon('chevron-right')}</a></div>
 <section class="appearance"><div><h2>ლოგო</h2><div class="row">${[0,35,295].map((deg,i)=>'<button class="circle" aria-label="'+['ვარდისფერი','ოქროსფერი','იისფერი'][i]+'" onclick="liveWamo.logo('+deg+')"><img width="28" height="28" src="/assets/logo.svg" alt="" style="filter:hue-rotate('+deg+'deg)"></button>').join('')}</div></div><div><h2>${tr('ენა','Language','Язык')}</h2>${languages()}</div>
 <div><h2>${tr('თემა','Theme','Тема')}</h2>${themes()}</div></section></div>`
}
async function folders(){
 const target=$('#saved-folders')
 const items=[...all,...surprises].filter(x=>db.saved.includes(x.id))
 if(!items.length){target.innerHTML=blank('heart','ჯერ არაფერი გაქვს შენახული','შეინახე პაემნის იდეები და ადგილები')+entry('feed','heart','იპოვე იდეა');icons();return}
 let map
 try{map=new Map((await stories.call('folders')).map(row=>[row.item,row.folder]))}
 catch{target.innerHTML=cards(items);icons();return}
 if(!target.isConnected)return
 const names=[...new Set(items.map(x=>map.get(x.id)).filter(Boolean))]
 if(!names.includes(filters.folder))filters.folder=''
 target.innerHTML=options('folder','ყველა საქაღალდე',names)+items.filter(x=>!filters.folder||map.get(x.id)===filters.folder).map(x=>
 '<div class="folder-line">'+link(path(x),image(x)+'<div><b>'+name(x)+'</b><small>'+safe(map.get(x.id)||'საქაღალდის გარეშე')+'</small></div>','story-row')+
 '<button aria-label="საქაღალდე" data-item="'+x.id+'" class="circle">'+icon('folder-pen')+'</button>'+favorite(x)+(x.stops?'':addStop(x))+'</div>').join('')
 target.querySelectorAll('[data-item]').forEach(el=>el.onclick=()=>{
  const item=el.dataset.item
  modal('საქაღალდე','<form id="folder-form"><label>სახელი<input maxlength="60" name="folder" list="folder-names" value="'+safe(map.get(item))+'"></label><datalist id="folder-names">'+names.map(n=>'<option value="'+safe(n)+'"></option>').join('')+'</datalist><small>საქაღალდიდან ამოსაღებად სახელი წაშალე.</small><button class="cta">შენახვა</button></form>')
  $('#folder-form').onsubmit=async e=>{
   e.preventDefault()
   const folder=e.currentTarget.elements.folder.value.trim()
   try{await stories.call('folders',{item,folder});filters.folder=folder;rememberFilters();paint(false)}catch{toast('ვერ შეინახა')}
  }
 })
 icons()
}
const georgiaDay=(offset=0)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tbilisi'}).format(new Date(Date.now()+offset*86400000))
function locationsPreview(){
 const sample=venues.filter(v=>v.city===filters.city).slice(0,2)
 return sample.map(v=>rowCard(v)).join('')
}
function pick(){
 const cityList=[...new Set([...placeCities,...cities()])]
 filters.city||=cities().find(c=>['თბილისი','tbilisi'].includes(c.toLowerCase()))||cityList[0]||''
 filters.count||=1
 filters.timing||='now'
 filters.pickDay||=georgiaDay(1)
 filters.pickTime||='18:00'
 const chips=(key,values)=>values.map(([value,label,symbol])=>`<button type="button" data-pick="${key}" data-value="${safe(value)}" aria-pressed="${String(filters[key]??'')===String(value)}">${symbol?icon(symbol):''}${safe(label)}</button>`).join('')
 const durations=durationChoices('მთელი დღე','sun')
 if(filters.maxTime&&!durations.some(([n])=>String(n)===String(filters.maxTime)))durations.push([filters.maxTime,filters.maxTime+' წთ','clock'])
 const moodList=moods().map(m=>[m,m,moodIcons.get(m)||'sparkles'])
 if(filters.mood)moodList.sort(([a],[b])=>Number(b===filters.mood)-Number(a===filters.mood))
 const extra=[filters.cat,filters.q,filters.savedOnly?'რჩეული':'',filters.minStops?'მინ. '+filters.minStops+' ადგილი':'',filters.ideasOnly?'პაემნის იდეები':''].filter(Boolean)
 return `<section class="shuffle">
  <div class="shuffle-intro"><span>${icon('dices')}</span><div><h2>სად წავიდეთ?</h2><small>აღმოაჩინე შენი იდეალური პაემანი</small></div></div>
  <form id="shuffle-form">
   <div class="shuffle-moods shuffle-timing">${chips('timing',[['now','ახლა','clock'],['later','მოგვიანებით','calendar-days']])}</div>
   <fieldset class="shuffle-numbers shuffle-schedule" ${filters.timing==='now'?'hidden disabled':''}>
    <label>თარიღი<input required type="date" name="pickDay" min="${georgiaDay()}" value="${safe(filters.pickDay)}"></label>
    <label>დასაწყისი<input required type="time" name="pickTime" value="${safe(filters.pickTime)}"></label>
   </fieldset>
   <input type="hidden" name="city" value="${safe(filters.city)}">
   <details class="filter-dropdown shuffle-city" ontoggle="liveWamo.filterToggled(this)">
    <summary aria-expanded="false">${icon('map-pin')}<span>${safe(filters.city||'აირჩიე ქალაქი')}</span>${icon('chevron-down')}</summary>
    <div class="filter-menu" role="radiogroup" aria-label="ქალაქი">${cityList.map(c=>'<button type="button" role="radio" aria-checked="'+(filters.city===c)+'" data-city="'+safe(c)+'">'+safe(c)+icon('check')+'</button>').join('')}</div>
   </details>
   ${extra.length?'<div class="shuffle-extra">'+icon('sliders-horizontal')+safe(extra.join(' · '))+'</div>':''}
   <fieldset><legend>რამდენი ადგილი?</legend><div class="shuffle-count">${chips('count',[[1,'ერთი'],[2,'ორი'],[3,'სამი']])}</div></fieldset>
   <fieldset><legend>სივრცე</legend><div class="shuffle-moods">${chips('space',[['','ყველა','layers'],['indoor','დახურული','house'],['outdoor','ღია ცის ქვეშ','trees'],['both','ორივე','blend']])}</div></fieldset>
   <fieldset><legend>განწყობა</legend><div class="shuffle-moods">${chips('mood',[['','ყველა','layers'],...moodList.slice(0,5)])}</div>
   <div id="extra-moods" inert><div><div class="shuffle-moods">${chips('mood',moodList.slice(5))}</div></div></div>
   <button type="button" class="mood-toggle" aria-controls="extra-moods" aria-expanded="false">სხვა განწყობები ${icon('chevron-down')}</button></fieldset>
   <fieldset><legend>ბიუჯეტი ორისთვის</legend><div class="shuffle-prices">${chips('maxCost',[['','ყველა'],[50,'≤ ₾50'],[100,'≤ ₾100'],[200,'≤ ₾200']])}</div>
   <div class="shuffle-numbers shuffle-budget"><label>მაქსიმუმ ₾<input name="maxCost" type="number" step="0.01" min="0" placeholder="ნებისმიერი" value="${safe(filters.maxCost)}"></label>
   </div></fieldset>
   <fieldset><legend>ხანგრძლივობა</legend><div class="shuffle-moods shuffle-duration">${chips('maxTime',durations)}</div></fieldset>
   <button type="submit" class="cta">${icon('dices')}შემირჩიე პაემანი</button>
  </form>
  <div id="match" aria-live="polite">${filters.result?matchView(filters.result):''}</div>
  <section class="shuffle-places">
   <h2>უკვე იცი რა ადგილს ეძებ?</h2>
   <div id="shuffle-preview">${locationsPreview()}</div>
   <a class="shuffle-more" href="#places">მეტის ნახვა ${icon('arrow-right')}</a>
  </section>
 </section>`
}
function mountPick(){
 const form=$('#shuffle-form')
 if(!form)return
 const city=form.querySelector('.shuffle-city')
 city.onclick=e=>{
  const item=e.target.closest('[data-city]')
  if(!item)return
  city.open=false
  city.querySelector('summary').focus({preventScroll:true})
  if(filters.city===item.dataset.city)return
  for(const option of city.querySelectorAll('[data-city]'))option.setAttribute('aria-checked',String(item===option))
  city.querySelector('span').textContent=form.elements.city.value=item.dataset.city
  form.elements.city.dispatchEvent(new Event('input',{bubbles:true}))
 }
 const toggle=form.querySelector('.mood-toggle'),extra=form.querySelector('#extra-moods')
 toggle.onclick=()=>{
  extra.inert=!extra.inert
  toggle.setAttribute('aria-expanded',String(!extra.inert))
 }
 $('#match').onclick=e=>{
  const button=e.target.closest('[data-swap]')
  if(button&&!form.querySelector('.cta').disabled)surprise(Number(button.dataset.swap))
 }
 const invalidate=()=>{rememberFilters();form.ticket=null;delete filters.result;$('#match').replaceChildren();form.querySelector('.cta').disabled=false}
 form.onclick=e=>{
  const b=e.target.closest('[data-pick]')
  if(!b)return
  const k=b.dataset.pick
  filters[k]=k==='count'?Number(b.dataset.value):b.dataset.value
  if(k==='timing'){
   const now=filters.timing==='now',schedule=form.querySelector('.shuffle-schedule')
   schedule.disabled=schedule.hidden=now

  }
  if(k==='maxCost')form.elements.maxCost.value=filters[k]
  for(const el of form.querySelectorAll('[data-pick="'+k+'"]'))el.ariaPressed=String(el===b)
  invalidate()
 }
 form.oninput=e=>{
  const {name,value}=e.target
  filters[name]=value
  if(name==='city'){$('#shuffle-preview').innerHTML=locationsPreview();icons()}
  if(name==='maxCost')for(const b of form.querySelectorAll('[data-pick=maxCost]'))b.ariaPressed=String(b.dataset.value===value)
  invalidate()
 }
 form.onsubmit=e=>{e.preventDefault();surprise()}
}
function matchView(r){
 if(!r.stops.length&&!venues.some(v=>v.city===filters.city))return '<div class="shuffle-empty">'+icon('map-pin')+'<b>ამ ქალაქში ადგილები ჯერ არ გვაქვს</b><p>აირჩიე სხვა ქალაქი.</p></div>'
 if(!r.stops.length)return '<div class="shuffle-empty">'+icon('moon')+'<b>'+(r.reason==='closed'?'ამ ქალაქში ახლა ღია ადგილი ვერ ვიპოვეთ':'ამ პირობებით პაემანი ვერ მოიძებნა')+'</b><p>შეცვალე არჩევანი ან სცადე მოგვიანებით.</p></div>'
 if(r.stops.some(s=>!venue(s)))return ''
 let offset=0
 const idea=ideas.find(x=>x.id===r.ideaId)
 return '<div class="shuffle-match"><div class="between"><b>'+r.stops.length+' ადგილი · ≈ '+r.minutes+' წთ'+'</b><strong>'+(r.total==null?'ფასი უცნობია':'≈ ₾'+r.total)+'</strong></div>'+
  (r.later?'<small>'+safe(r.day)+' · სამუშაო საათები წინასწარ გადაამოწმე</small>':'')+
  (r.birthday?'<small class="pink">'+icon('cake')+' დაბადების დღისთვის</small>':'')+
  (idea?link(path(idea),name(idea)+' ↗','pink'):'')+
  r.stops.map((s,i)=>{
   const v=venue(s)
   offset+=s.travel
   const time=dayTime(r.start,offset)
   offset+=s.minutes
   return '<div class="shuffle-row">'+link(path(v),image(v)+'<span><b>'+name(v)+'</b><small>'+time+' · ≈ '+s.minutes+' წთ'+(s.budget==null?'':' · ₾'+s.budget)+'</small></span>','shuffle-stop')+
    '<button type="button" data-swap="'+i+'" aria-label="ადგილის შეცვლა · '+safe(v.name)+'" title="ადგილის შეცვლა">'+icon('refresh-cw')+'</button></div>'
  }).join('')+'<small class="swap-status" role="status"></small><small>დრო და ფასი სავარაუდოა · ორი ადამიანისთვის</small>'+btn(icon('calendar-plus')+' გეგმის მორგება','liveWamo.editPick()','primary')+'</div>'
}
async function surprise(index){
 const form=$('#shuffle-form'),target=$('#match'),button=form.querySelector('.cta')
 const swapping=Number.isInteger(index)
 const status=target.querySelector('.swap-status')
 const message=text=>{(swapping?status:target).textContent=text}
 const list=filteredResults()
 const day=filters.timing==='later'?filters.pickDay:georgiaDay()
 if(filters.timing==='later'&&day===georgiaDay()&&filters.pickTime<=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tbilisi',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date())){
  message('აირჩიე მომავალი დრო');form.elements.pickTime.focus();return
 }
 const cutoff=georgiaDay(-30),todayKey=georgiaDay()
 const recent=[...new Set(db.dates.filter(d=>d.done&&d.when?.slice(0,10)>=cutoff&&d.when.slice(0,10)<=todayKey)
  .flatMap(d=>d.stops?.length?d.stops.map(s=>s.venue_id):[d.key]).filter(id=>typeof id==='string'&&id.length<=36))].slice(-1000)
 const payload={timing:filters.timing,space:filters.space||'',day,start:filters.pickTime,recent,birthday:accounts.isBirthday(day),city:filters.city,count:filters.count,mood:filters.mood||'',maxCost:filters.maxCost?Number(filters.maxCost):null,maxTime:filters.maxTime?Number(filters.maxTime):null,
  ids:filters.ideasOnly?[]:list.filter(x=>!x.stops).map(v=>v.id),ideaIds:filters.venuesOnly?[]:list.filter(x=>x.stops).map(x=>x.id),last:filters.last}
 const ticket=Symbol()
 if(swapping){
  payload.swap={index,ids:filters.result.stops.map(s=>s.venue_id)}
  target.querySelector('[data-swap="'+index+'"]').setAttribute('aria-busy','true')
  target.querySelectorAll('button').forEach(b=>b.disabled=true)
 }
 form.ticket=ticket;button.disabled=true;message('ვარჩევ…')
 try{
  const response=await fetch('/api/random-date',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(12000)})
  if(!response.ok)throw Error()
  const result=await response.json()
  if(!target.isConnected||form.ticket!==ticket||!button.disabled)return
  if(swapping&&!result.stops.length){message('სხვა შესაფერისი ადგილი ვერ მოიძებნა. გეგმა უცვლელია.');return}
  filters.result=result;filters.last=result.key
  target.innerHTML=matchView(result)
  icons();if(swapping)target.querySelector('[data-swap="'+index+'"]').focus({preventScroll:true});else target.scrollIntoView({block:'nearest'})
 }catch{if(form.ticket===ticket&&button.disabled)message('ვერ ჩაიტვირთა. სცადე ხელახლა.')}
 finally{if(form.ticket===ticket){
  button.disabled=false
  if(swapping)target.querySelectorAll('button').forEach(b=>{b.disabled=false;b.removeAttribute('aria-busy')})
 }}
}
function saleMatches(){
 const terms=(filters.q||'').trim().toLowerCase().split(/\s+/)
 return filteredResults(venues).flatMap(v=>v.offers.filter(o=>o.discount>0&&o.discount>=(filters.percent||0)&&
  terms.every(t=>[v.name,v.city,v.address,v.main_category,v.subcategory,v.category,o.title].join(' ').toLowerCase().includes(t))&&
  (!filters.maxCost||((o.sale_price_for_two??v.price_for_two)!=null&&(o.sale_price_for_two??v.price_for_two)<=+filters.maxCost)))
  .map(o=>({v,o}))).sort((a,b)=>b.o.discount-a.o.discount)
}
function discoveryRow(x,o){
 const idea=x.secret||x.stops
 const label=o?o.title:x.secret?'ინკოგნიტო':x.title||x.name
 const sub=o?x.name:idea?(x.secret?x.city:venue(x).city)+' · '+mins(x.minutes):[x.city,x.subcategory||x.category].filter(Boolean).join(' · ')
 const price=idea?x.budget:placePrice(x)
 const badge=o?'−'+o.discount+'%':price!=null?'₾'+Number(price):''
 return `<div class="discover-row">${link(path(x),image(x)+'<span><b>'+safe(label)+'</b><small>'+safe(sub)+'</small></span>'+(badge?'<strong>'+safe(badge)+'</strong>':icon('chevron-right')))}${idea||o?'':addStop(x)}</div>`
}
function searchSections(xs){
 const dates=matchingIdeas(),sales=saleMatches()
 function group(route,title,symbol,rows,total,locked=false){
  const more=locked?tr('გახდი წევრი','Become a member','Стать участником'):tr('მეტი ვარიანტის ნახვა','View more options','Больше вариантов')
  return `<section class="discover-group" data-group="${route}">
   <div class="between section"><b>${icon(symbol)}${title}</b>${locked?icon('lock'):'<small>'+total+'</small>'}</div>
   ${locked?'<p>მზა პაემნები მხოლოდ წევრებისთვისაა.</p>':rows.join('')||'<p>'+tr('შედეგი ვერ მოიძებნა','No matches','Ничего не найдено')+'</p>'}
   ${link(route,'<span>'+more+'</span>'+icon('arrow-right'),'near-more')}</section>`
 }
 return group('places',tr('ადგილები','Places','Места'),'map-pin',xs.slice(0,3).map(x=>discoveryRow(x)),xs.length)+
  group('feed',tr('პაემნის იდეები','Date ideas','Идеи свиданий'),'calendar-heart',dates.slice(0,3).map(x=>discoveryRow(x)),dates.length,!ideaAccess)+
  group('deals',tr('ფასდაკლებები','On sale','Скидки'),'tag',sales.slice(0,3).map(({v,o})=>discoveryRow(v,o)),sales.length)
}
function saleResults(){
 const sales=saleMatches()
 return '<div class="scroll topics">'+[0,10,20,30].map(n=>btn(n?n+'%+':'ყველა',"liveWamo.facet('percent',"+n+")",(filters.percent||0)===n?'selected':'')).join('')+'</div>'+
 (sales.length?stats([[sales.length,'აქტიური შეთავაზება'],[sales[0].o.discount+'%','მაქს. ფასდაკლება'],[new Set(sales.map(s=>s.v.id)).size,'ადგილი']])+
 '<section class="discover-group">'+sales.map(({v,o})=>discoveryRow(v,o)).join('')+'</section>':blank('ticket-percent','შეთავაზება ვერ მოიძებნა','აქ გამოჩნდება დადასტურებული ფასდაკლებები.')+btn('გასუფთავება','liveWamo.clear()','primary'))
}
function offersPage(){
 return headline('წამო გამოცდილებისთვის','ფასდაკლებები','ექსკლუზიური ფასდაკლებები პაემნებზე')+browse()
}
const screens={
 'business-panel':()=>box('<b>ბიზნესის დამატება უფასოა</b><p>ინფორმაციას გამოქვეყნებამდე გადავამოწმებთ. ფასდაკლება ცალკე დასტურდება.</p>','biz-info')+'<div id="stories"></div>'+link('suggest',icon('plus')+' ბიზნესის დამატება','cta'),
 couple:couples.panel,
 'for-business':stories.page,ideas:browse,community:stories.page,archive:stories.page,together:stories.page,post:stories.page,suggest:stories.page,
 subscription:()=>membership.page(),
 home,places:browse,search:browse,map:browse,nearby:browse,feed:ideaLibrary,incognito,date:detail,business:detail,
 random:pick,'ai-planner':planner,assistant,calendar:diary,profile:profileLive,settings:accounts.settings,
 favorites:()=>headline('შენახული','ჩემი ფავორიტები',db.saved.length+' შენახული',btn(icon('plus'),'go("search")'.replaceAll('"',"'"),'circle'))+'<div id="saved-folders">იტვირთება…</div>',
 deals:offersPage,
 notifications:notices,
 games:gamesHub,'games/snake':()=>gamePage(),'games/marble':()=>gamePage(),
 onboarding:()=>welcome(),intro:()=>welcome(),setup:()=>welcome(),
 admin:()=>'<a class="cta" href="/manage">Manage</a>'
}
// Persist only deliberate filter choices. Never store coordinates, drafts or open menus.
const discoveryPages=['places','map','nearby','search','feed','deals']
const discoveryKeys=['q','city','cat','mood','maxCost','maxTime','minStops','savedOnly','sort','layout','percent']
const scopedKeys={
 community:['storyQuery','storyView'],archive:['storyQuery'],favorites:['folder'],
 random:['city','count','timing','space','mood','maxTime','maxCost','pickDay','pickTime','cat','q','savedOnly','minStops','ideasOnly','venuesOnly']
}
function filterStore(){
 const catalog=discoveryPages.includes(page)
 const keys=catalog?discoveryKeys:scopedKeys[page]
 if(!keys||(!accounts.viewer&&!studio))return
 return {key:'wamo:filters:1:'+(studio?'studio':accounts.viewer)+':'+(catalog?'catalog':page),keys}
}
function rememberFilters(){
 const store=filterStore()
 if(!store)return
 const values={}
 for(const key of store.keys)if(filters[key]!=null&&filters[key]!==''&&filters[key]!==false)values[key]=filters[key]
 try{localStorage.setItem(store.key,JSON.stringify(values))}catch{}
}
function restoreFilters(){
 const store=filterStore()
 if(!store)return
 let values
 try{values=JSON.parse(localStorage.getItem(store.key)||'{}')}catch{return}
 for(const key of store.keys){
  delete filters[key]
  if(['string','number','boolean'].includes(typeof values?.[key]))filters[key]=values[key]
 }
 if(page==='random'&&filters.pickDay<georgiaDay())delete filters.pickDay
 if(page==='community'&&filters.storyView==='pair'&&!couples.linked)delete filters.storyView
}
function clearFilters(){
 const expanded=$('details.fold')?.open
 if(discoveryPages.includes(page))nearestLocation=null
 filters=expanded?{expanded:true}:{}
 rememberFilters()
 paint(false)
}
function paint(reset=true){
 document.getElementById('map-dialog')?.close()
 const route=location.hash.slice(1),[first,key]=route.split('/')
 const inherit=reset&&first==='random'&&['search','places','feed','map','nearby'].includes(page)?{
  city:filters.city,mood:filters.mood,maxCost:filters.maxCost,maxTime:filters.maxTime,minStops:filters.minStops,
  cat:filters.cat,savedOnly:filters.savedOnly,q:filters.q,ideasOnly:page==='feed',
  venuesOnly:venuePage()&&page!=='search',count:Math.min(3,Math.max(1,Number(filters.minStops)||1))
 }:null
 if(stopGame)stopGame()
 sheet.close()
 page=Object.hasOwn(screens,route)?route:Object.hasOwn(screens,first)?first:'home'
 if(page==='for-business')page='suggest'
 if(page==='ideas')page='feed'
 if(page==='together')page='community'
 if(studio&&!['feed','calendar','business','date','incognito'].includes(page))page='feed'
 id=key
 if(reset){
  const fromMap=currentPath==='#map'&&page==='nearby'?{...filters,expanded:false}:null
  restoreRoute()
  if(fromMap){filters=fromMap;routeY=0}
  restoreFilters()
  if(first==='together')filters.storyView='pair'
  if(page==='random'&&inherit){
   const applied=Object.fromEntries(Object.entries(inherit).filter(([,value])=>value!=null&&value!==''))
   filters={...filters,...applied,count:Math.max(filters.count||1,inherit.count)}
   delete filters.result
   rememberFilters()
  }
  seen.push(page)
 }
 document.documentElement.className=db.theme
 document.documentElement.classList.toggle('reduce-motion',accounts.option('reduce'))
 document.documentElement.lang=['ka','en','ru'][db.lang]
 const gate=loading?'<main><img class="portrait" src="/assets/logo.svg" alt="Wamo"></main>':studio?'':accounts.gate()
 if(gate){app.innerHTML=gate;icons();scrollTo(0,0);return}
 const standalone=['onboarding','intro','setup'].includes(page)
 const body=failed?box(btn(tr('სცადე ხელახლა','Retry','Повторить'),'liveWamo.sync()')):loading?box(tr('იტვირთება…','Loading…','Загрузка…')):screens[page]()
 if(studio&&page!=='date'&&page!=='incognito')app.innerHTML='<main data-page="'+page+'"><div class="between section">'+link('feed',icon('sparkles')+' იდეები')+'<small>ADMIN · PREVIEW</small>'+link('calendar',icon('calendar-days')+' კალენდარი')+'</div>'+(page==='incognito'||page==='business'?top():'')+body+'</main>'
 else app.innerHTML=standalone?body:'<main data-page="'+page+'">'+top()+body+'</main>'+navigation()+tray()
 if(['dates','saved','offers'].every(accounts.option))document.querySelector('header.live-header a[href="#notifications"]')?.classList.remove('dot')
 enhance();mountPick();mountWeather();showHours();icons();watchTags();mountMap()
 const hue=Number(localStorage.getItem('wamoHue'))
 for(const img of document.querySelectorAll('header .brand img'))img.style.filter='hue-rotate('+hue+'deg)'
 if(filters.sort==='nearest'&&!nearestLocation&&!accounts.option('location')&&['places','search'].includes(page)&&!failed&&navigator.geolocation){
  const trigger=$('#sort-availability')
  navigator.geolocation.getCurrentPosition(({coords})=>{
   if(!trigger?.isConnected||filters.sort!=='nearest')return
   nearestLocation={latitude:coords.latitude,longitude:coords.longitude}
   $('#results').innerHTML=result();icons();watchTags()
  },()=>{if(trigger?.isConnected)trigger.textContent=tr('მდებარეობა მიუწვდომელია','Location unavailable','Местоположение недоступно')},{timeout:10000,maximumAge:60000})
 }
 if($('#saved-folders'))folders()
 if($('#advice'))stories.advice()
 if($('#stories'))stories.mount()
 if($('#day-memories'))loadDayMemories($('#day-memories'),filters.day)
 if($('#story-preview'))stories.preview($('#story-preview'),filters.q||'')
 if(page==='subscription')membership.mount(true)
 if($('canvas'))previewGame()
 for(const el of app.querySelectorAll('button:not([aria-label])'))if(!el.textContent.trim())el.ariaLabel=el.querySelector('svg')?.getAttribute('data-lucide')||'Wamo'
 if(reset)scrollTo(0,routeY)
}
async function sync(){
 if(!studio&&!accounts.ready){loading=false;if(!sheet.open)paint(false);return}
 const n=++request
 try{
  const get=async (url,onPage)=>{const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error()
   const stamp=Date.parse(r.headers.get('X-Wamo-Time'))
   if(n===request&&Number.isFinite(stamp))serverOffset=stamp-Date.now()
   if(onPage)onPage(Number(r.headers.get('X-Wamo-Next')))
   return r.json()}
  async function directory(){
   const base=studio?'/api/venues':'/api/venues?mine=1'
   const rows=new Map()
   let offset=0,next
   do{
    const url=offset?base+(studio?'?':'&')+'offset='+offset:base
    const batch=await get(url,value=>next=value)
    for(const v of batch)rows.set(v.id,v)
    if(next!==offset+500)break
    offset=next
   }while(n===request)
   return [...rows.values()]
  }
  const [vs,xs,cs,ms]=await Promise.all([directory(),get('/api/ideas?collection=1'+(studio?'&studio=1':'')),get('/api/categories'),get('/api/moods')])
  if(n!==request)return
  venues=vs;categories=cs;moodRules=ms;ideaAccess=!!xs.access;surprises=xs.surprises||[];ideas=(xs.ideas||[]).filter(x=>x.stops.every(s=>venue(s)));all=[...ideas,...venues];restoreSelection();failed=false
 }catch{if(n!==request)return;failed=true}
 if(loading){restoreFilters();if(location.hash==='#together')filters.storyView='pair'}
 const first=!currentPath&&loading
 loading=false
 if(!sheet.open&&!$('#main-menu[open]'))paint(first)
}
let pull
window.addEventListener('touchstart',e=>{
 pull=!sheet.open&&!$('#main-menu[open]')&&scrollY<=0&&accounts.ready&&e.touches.length===1&&['home','places','search','community','feed','favorites','archive','deals','map','notifications'].includes(page)&&!e.target.closest('input,textarea,select,#venue-map,.filter-dropdown,.scroll,.rail')?e.touches[0]:null
},{passive:true})
window.addEventListener('touchend',e=>{
 const end=e.changedTouches[0]
 if(pull&&end&&end.clientY-pull.clientY>100&&Math.abs(end.clientX-pull.clientX)<45&&!sheet.open&&scrollY<=0){toast('განახლება…');sync()}
 pull=null
},{passive:true})
function filterToggled(dropdown){
 const trigger=dropdown.querySelector('summary')
 trigger.setAttribute('aria-expanded',String(dropdown.open))
 if(!dropdown.open)return
 for(const other of document.querySelectorAll('.filter-dropdown[open]'))if(other!==dropdown)other.open=false
 const menu=dropdown.querySelector('.filter-menu'),rect=trigger.getBoundingClientRect(),nav=$('#app nav')?.getBoundingClientRect(),header=$('main header')?.getBoundingClientRect()
 const bottom=nav&&nav.height&&nav.top>0?Math.min(innerHeight,nav.top):innerHeight,top=header&&header.height?Math.max(0,header.bottom):0
 const below=bottom-rect.bottom-12,above=rect.top-top-12,up=below<Math.min(220,menu.scrollHeight+8)&&above>below
 dropdown.classList.toggle('opens-up',up)
 menu.style.maxHeight=Math.max(80,Math.min(300,(up?above:below)-8))+'px'
}
document.addEventListener('pointerdown',e=>{
 for(const dropdown of document.querySelectorAll('.filter-dropdown[open]'))if(!dropdown.contains(e.target))dropdown.open=false
})
document.addEventListener('focusin',e=>{
 for(const dropdown of document.querySelectorAll('.filter-dropdown[open]'))if(!dropdown.contains(e.target))dropdown.open=false
})
window.addEventListener('scroll',()=>{const open=$('.filter-dropdown[open]');if(open)filterToggled(open)},{passive:true})
document.addEventListener('keydown',e=>{
 const dropdown=e.target.closest('.filter-dropdown')
 if(!dropdown)return
 if(e.key==='Escape'&&dropdown.open){e.preventDefault();dropdown.open=false;dropdown.querySelector('summary').focus();return}
 if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key)||(!dropdown.open&&!['ArrowDown','ArrowUp'].includes(e.key)))return
 if(dropdown.querySelector('summary').getAttribute('aria-disabled')==='true')return
 e.preventDefault()
 const items=[...dropdown.querySelectorAll('.filter-menu button:not(:disabled)')]
 if(!items.length)return
 const wasOpen=dropdown.open
 if(!wasOpen){dropdown.open=true;filterToggled(dropdown)}
 const current=items.indexOf(document.activeElement)
 const index=!wasOpen?Math.max(0,items.findIndex(item=>item.getAttribute('aria-checked')==='true')):
  e.key==='Home'?0:e.key==='End'?items.length-1:e.key==='ArrowDown'?(current+1)%items.length:(current<0?items.length-1:(current-1+items.length)%items.length)
 for(const item of items)item.tabIndex=-1
 items[index].tabIndex=0;items[index].focus()
})
return {scheduleIdea,reveal,saveMystery(){
 const x=surprises.find(item=>item.id===id)
 if(x&&x.revealed.length===x.count){
  const i=db.dates.findIndex(d=>d.secret&&!d.done&&d.key===x.id)
  if(i!==-1)saveDate({secret:false,stops:x.revealed},i)
  else scheduleIdea()
 }
},storyVenues:()=>venues.map(({id,name})=>({id,name})),
 nearbyStoryVenues:origin=>venues.filter(hasPoint).map(v=>({id:v.id,km:sortValue(v,'nearest',origin)})).filter(x=>x.km<=10).sort((a,b)=>a.km-b.km).map(x=>x.id),
 custom,exportDate,toggleStop,openSelection,sampleDay,logo(n){localStorage.setItem('wamoHue',n);paint(false)},buildRoute,useRoute(){custom(null,-1,null,proposed)},
prompt(q){const form=$('#chat-line');form.elements.q.value=q;this.ask(form)},
ask(form){
 const words=form.elements.q.value.toLowerCase().trim().split(/\s+/)
 const list=all.map(x=>{const text=[x.title,x.name,x.category,x.description,x.address,x.city,x.guide?.mood,...(x.stops||[]).map(s=>s.activity+' '+venue(s).name)].join(' ').toLowerCase()
 return {x,score:words.filter(w=>text.includes(w)).length}}).filter(k=>k.score).sort((a,b)=>b.score-a.score)
 $('#answer').innerHTML=box(safe(form.elements.q.value),'chat-question')+cards(list.slice(0,6).map(k=>k.x))+entry('ai-planner','sparkles','დღის დამგეგმავი');icons();$('#answer').scrollIntoView({block:'start'})
},
toggleDayActions(button){
 const options=button.nextElementSibling
 options.hidden=!options.hidden
 button.setAttribute('aria-expanded',String(!options.hidden))
},
browseMonth,rateVenue,stage(v){filters.past=v;paint(false)},complete(i){const e=db.dates[i];e.done=!e.done;filters.past=!!e.done;save();paint(false)},
filterToggled,async chooseFilter(button){
 const dropdown=button.closest('.filter-dropdown'),key=dropdown.dataset.filter,trigger=dropdown.querySelector('summary')
 dropdown.open=false
 const changed=await this.facet(key,button.dataset.value)
 if(changed||trigger.isConnected)document.querySelector(`.filter-dropdown[data-filter="${key}"] > summary`)?.focus({preventScroll:true})
},
async facet(k,v){
 if(venuePage()&&k==='sort'&&v==='nearest'){
  const trigger=$('.filter-dropdown[data-filter="sort"] > summary'),hint=$('#sort-availability'),message=hint.textContent
  trigger.setAttribute('aria-disabled','true');hint.textContent=tr('მდებარეობის განსაზღვრა…','Getting your location…','Определяем ваше местоположение…')
  try{
   const position=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{timeout:10000,maximumAge:60000}))
   const {latitude,longitude}=position.coords
   if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)throw Error('Invalid location')
   if(!trigger.isConnected)return
   nearestLocation={latitude,longitude}
  }catch(e){
   if(!trigger.isConnected)return
   trigger.removeAttribute('aria-disabled');hint.textContent=message
   toast(e.code===1?tr('მდებარეობაზე წვდომა უარყოფილია','Location permission was denied','Доступ к местоположению отклонён'):e.code===3?tr('მდებარეობის განსაზღვრის დრო ამოიწურა','Location request timed out','Время запроса местоположения истекло'):tr('მდებარეობის განსაზღვრა ვერ მოხერხდა','Could not determine your location','Не удалось определить местоположение'))
   return
  }
 }else if(venuePage()&&k==='sort')nearestLocation=null
 const fold=$('details.fold');if(fold)filters.expanded=fold.open;filters[k]=v;rememberFilters();paint(false);return true
},
locate,expandMap,focusPin:expandMap,
async mapBack(button){
 if(button.disabled)return
 if(button.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  button.disabled=true
  await button.animate([{transform:'scale(1)'},{transform:'translateX(-3px) scale(.9)',backgroundColor:'var(--soft)',offset:.55},{transform:'scale(1)'}],{duration:150,easing:'ease-out'}).finished.catch(()=>{})
  button.disabled=false
 }
 if(button.isConnected)back()
},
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
 const url=location.origin+location.pathname+'#'+(page==='incognito'?'incognito/'+id:path(all.find(x=>x.id===id)))
 try{
  if(navigator.share)await navigator.share({title:'Wamo',url})
  else {await navigator.clipboard.writeText(url);toast(tr('ბმული დაკოპირდა','Link copied','Ссылка скопирована'))}
 }catch(e){if(e.name!=='AbortError')modal('Wamo','<p class="live-description">'+safe(url)+'</p>')}
},slide(n){filters.slide=n;paint(false)},zoom(){if(page==='business')return openGallery();modal($('.date-photo').dataset.illustrative==='true'?tr('საილუსტრაციო ფოტო','Illustrative image','Иллюстрация'):'',`<img class="day-zoom" src="${safe($('.date-photo img').src)}" alt="">`)},
limit(k,v){filters[k]=v;this.search(filters.q||'')},clear:clearFilters,rememberFilters,load,render:paint,menu,plan,sync,start(){paint();if(studio)return sync();accounts.init().catch(()=>accounts.error()).finally(sync)
 window.addEventListener('focus',()=>{if(!loading&&!sheet.open&&page==='home'&&!$('.welcome-card'))sync()})
 document.addEventListener('visibilitychange',()=>{if(!$('.welcome-card')&&page!=='home'&&!document.hidden&&!sheet.open&&!$('form'))sync()})
 window.addEventListener('pageshow',e=>{if(e.persisted)sync()})
},like(key){const i=db.saved.indexOf(key);if(i<0)db.saved.push(key);else db.saved.splice(i,1);save();if($('#match .save')){$('#match .save').classList.toggle('liked',i<0);return}paint(false)},category(i){filters.cat=cats()[i];paint(false)},
search(q){filters.q=q;rememberFilters();if(!$('#results'))return
 const hint=$('details.fold .filter-title small')
 if(hint)hint.textContent=catalogSummaryText()||(page==='feed'?'ყველა':tr('მოარგე ძიება შენს სურვილს','Make it your kind of day','Настройте поиск под себя'))
 $('#results').innerHTML=result();enhance();icons();watchTags();mountMap()
},
schedule(form,i){
 const data=new FormData(form),row={key:data.get('place'),when:data.get('when'),note:data.get('note')}
 const date=ideas.find(x=>x.id===row.key)
 if(date){row.heading=date.title;row.stops=date.stops}
 saveDate(row,i)
},remove(i){if(confirm(localText('წაშლა')+'?')){db.dates.splice(i,1);save();paint(false)}},
pick:surprise,resetPick:clearFilters,editPick(){
 const r=filters.result
 if(r?.stops.length)custom(null,-1,null,{randomDate:true,heading:ideas.find(x=>x.id===r.ideaId)?.title||r.stops.map(s=>venue(s).name).join(' → ').slice(0,140),start:r.start,day:r.day,stops:r.stops})
}}
}
const liveWamo=createLive()
