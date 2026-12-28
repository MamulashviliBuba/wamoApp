const catalog=[]
const tabs=[['home','house','მთავარი','Home','Главная'],['places','map-pin','ადგილები','Places','Места'],['search','search','ძებნა','Search','Поиск'],['community','heart','ლენტა','Feed','Лента'],['calendar','calendar','პაემნები','Dates','Даты'],['profile','user','პროფილი','Profile','Профиль']]
function createLive(){
 let venues=[],ideas=[],categories=[],moodRules=[],all=[],loading=true,failed=false,request=0,nearestLocation=null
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
  return ['home','search','places','favorites','business','feed','map','random','deals','calendar','ai-planner','assistant'].includes(page)?'<div id="plan-tray">'+trayContent()+'</div>':''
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

 function top(){
  if(page==='post')return '<header class="detail-heading">'+backBtn()+'<h1>'+tr('პოსტი','Post','Пост')+'</h1></header>'
  const sub={'business-panel':['ბიზნესის პანელი','განაცხადები და მათი სტატუსი'],couple:['წყვილის ანგარიში','საერთო გეგმები და მოგონებები'],random:['🎲 შემირჩიე პაემანი','მითხარი პრეფერენციები — მე შევარჩევ'],'ai-planner':['✨ პაემნის დამგეგმავი','მომიყევი რა გინდა — შევადგინოთ გეგმა'],games:['თამაშები','ითამაშე ინტერნეტის გარეშეც'],assistant:['ასისტენტი','აღმოაჩინე ახალი იდეები'],notifications:['შეტყობინებები','შენი სიახლეები ერთ სივრცეში'],archive:['ჩემი არქივი'],suggest:['ბიზნესის დამატება','უფასო განაცხადი'],subscription:['ჩემი გამოწერა','სტატუსი, გეგმები და გადახდები']}
  if(page==='map')return '<div class="tiny-head nearby-head"><button class="circle map-back" aria-label="'+tr('უკან','Back','Назад')+'" onclick="liveWamo.mapBack(this)">'+icon('arrow-left')+'</button><h1>'+tr('რუკა','Map','Карта')+'</h1></div>'
  if(page==='nearby')return '<div class="tiny-head nearby-head">'+backBtn()+'<h1>'+nearTitle()+'</h1></div>'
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
 const placeCities=['თბილისი','ბათუმი','ქუთაისი','რუსთავი','გორი','ზუგდიდი','ფოთი','თელავი','მცხეთა','სიღნაღი','ბორჯომი','ახალციხე']
 const venueMood=(v,rule)=>!!rule&&((v.mood_tags||[]).includes(rule.name)||rule.subcategories.includes(v.subcategory)||
  (!v.subcategory&&v.main_category===rule.legacy_main_category&&rule.legacy_categories?.includes((v.category||'').trim().toLowerCase())))
 const nearbyPage=()=>page==='map'||page==='nearby'
 const venuePage=()=>page==='places'||nearbyPage()
 const matches=(x,key)=>!key||(venuePage()?venueMood(x,moodRules.find(m=>m.name===key)):
  x.guide?.mood===key||(!x.stops&&ideas.some(i=>i.guide?.mood===key&&i.stops.some(s=>s.venue_id===x.id))))
 function sortValue(v,sort,origin=nearestLocation){
  if(sort==='price_low'||sort==='price_high')return placePrice(v)
  if(sort==='nearest'){
   if(!origin||v.latitude==null||v.longitude==null)return null
   const rad=n=>n*Math.PI/180,lat1=rad(origin.latitude),lat2=rad(v.latitude)
   const h=Math.sin((lat2-lat1)/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin(rad(v.longitude-origin.longitude)/2)**2
   return 12742*Math.asin(Math.sqrt(Math.min(1,h)))
  }
  const key={popular:'popularity_count',rating:'rating',newest:'created_at'}[sort]
  if(!key||v[key]==null)return null
  const value=sort==='newest'?Date.parse(v[key]):v[key]
  return Number.isFinite(value)?value:null
 }
 function placeSorts(){
  const has=key=>venues.some(v=>v[key]!=null)
  return [
   ['popular',tr('პოპულარული','Popular','Популярные'),has('popularity_count')],
   ['newest',tr('უახლესი','Newest','Новые'),has('created_at')],
   ['rating',tr('რეიტინგით (მაღალიდან დაბალზე)','Rating (high to low)','Рейтинг (по убыванию)'),has('rating')],
   ['price_low',tr('ფასით (დაბლიდან მაღალზე)','Price (low to high)','Цена (по возрастанию)'),venues.some(v=>placePrice(v)!==null)],
   ['price_high',tr('ფასით (მაღლიდან დაბალზე)','Price (high to low)','Цена (по убыванию)'),venues.some(v=>placePrice(v)!==null)],
   ['nearest',tr('უახლოესი','Nearest','Ближайшие'),!!navigator.geolocation&&venues.some(v=>v.latitude!=null&&v.longitude!=null)]
  ]
 }
 function options(key,label,values){
  return `<select aria-label="${label}" onchange="liveWamo.facet('${key}',this.value)"><option value="">${label}</option>${values.map(v=>`<option value="${safe(v)}" ${filters[key]===v?'selected':''}>${safe(v)}</option>`).join('')}</select>`
 }
 function placeDropdown(key,label,values){
  const choices=[[ '',label,true],...(key==='sort'?placeSorts():values.map(value=>[value,value,true]))]
  const selected=choices.find(([value])=>value===(filters[key]||''))||choices[0]
  const focusValue=selected[2]?selected[0]:''
  return `<div class="filter-field"><span id="filter-label-${key}">${label}</span>
   <details class="filter-dropdown" data-filter="${key}" ontoggle="liveWamo.filterToggled(this)">
    <summary role="button" aria-expanded="false" aria-haspopup="menu" aria-controls="filter-menu-${key}" aria-label="${safe(selected[0]?label+': '+selected[1]:label)}" ${key==='sort'?'aria-describedby="sort-availability"':''} onclick="if(this.getAttribute('aria-disabled')==='true')event.preventDefault()">
     <span class="filter-value">${safe(selected[1])}</span><span class="filter-chevron" aria-hidden="true">${icon('chevron-down')}</span>
    </summary>
    <div class="filter-menu" id="filter-menu-${key}" role="menu" aria-labelledby="filter-label-${key}">${choices.map(([value,text,available])=>`<button type="button" role="menuitemradio" aria-checked="${selected[0]===value}" data-value="${safe(value)}" tabindex="${focusValue===value?'0':'-1'}" ${available?'':'disabled'} onclick="liveWamo.chooseFilter(this)"><span>${safe(text)}</span><span class="filter-check" aria-hidden="true">${icon('check')}</span></button>`).join('')}</div>
   </details></div>`
 }
 function refine(){
  if(venuePage()){
   const fields=[
    ['cat',tr('კატეგორია','Category','Категория'),categories.map(c=>c.name)],
    ['mood',tr('განწყობა','Mood','Настроение'),moodRules.map(m=>m.name)],
    ['city',tr('ქალაქი','City','Город'),placeCities],
    ['sort',tr('დალაგება','Sort by','Сортировка'),null]
   ]
   if(nearbyPage())fields.pop()
   const views=[['grid','layout-grid',tr('ბადე','Grid','Плитка')],['list','list',tr('სია','List','Список')]]
   const currentSort=placeSorts().find(([value])=>value===filters.sort)
   return `<div class="filter-content">
    <div class="refine">${fields.map(([key,label,values])=>placeDropdown(key,label,values)).join('')}</div>
    ${nearbyPage()?'':`${currentSort?`<p class="sort-current">${tr('დალაგება','Sort','Сортировка')}: <b>${safe(currentSort[1])}</b></p>`:''}
    <p class="sort-help" id="sort-availability">${tr('ფილტრაციის დროს მოცემულია სავარაუდო ფასი, რომელიც გათვლილია ორზე.','The price shown when filtering is an estimate for two people.','Указанная при фильтрации цена является примерной и рассчитана на двоих.')}</p>
    ${venues.length===500?`<p class="sort-help">${tr('ნაჩვენებია მხოლოდ პირველი 500 ადგილი.','Only the first 500 places are loaded.','Загружены только первые 500 мест.')}</p>`:''}
    <div class="filter-view-heading">${tr('ჩვენება','View','Вид')}</div>
    <div class="filter-views" role="group" aria-label="${tr('ჩვენება','View','Вид')}">${views.map(([value,i,label])=>`<button type="button" aria-pressed="${layout()===value}" onclick="liveWamo.facet('layout','${value}')">${icon(i)}<span>${label}</span></button>`).join('')}</div>`}
    <div class="filter-actions"><button type="button" class="filter-saved" aria-pressed="${!!filters.savedOnly}" onclick="liveWamo.facet('savedOnly',${!filters.savedOnly})">${icon('heart')}${tr('მხოლოდ რჩეული','Saved only','Только избранное')}</button>
    <button type="button" class="filter-reset" onclick="liveWamo.clear()">${icon('rotate-ccw')}${tr('გასუფთავება','Reset','Сбросить')}</button></div></div>`
  }
  return btn(icon('heart')+tr('მხოლოდ რჩეული','Saved only','Только избранное'),'liveWamo.facet(\'savedOnly\','+(!filters.savedOnly)+')',filters.savedOnly?'chosen':'')+'<div class="refine">'+options('city','ქალაქი',cities())+options('mood','განწყობა',moods())+
   options('sort','დალაგება',['სახელით','ფასდაკლებით',...(['feed','search'].includes(page)?['ფასით','ხანგრძლივობით']:[])])+'</div>'+
   '<div class="scroll">'+[['grid','layout-grid','ბადე'],['list','list','სია'],['map','map','რუკა']].map(([v,i,t])=>btn(icon(i)+t,"liveWamo.facet('layout','"+v+"')",layout()===v?'selected':'')).join('')+
   btn(icon('rotate-ccw')+' გასუფთავება','liveWamo.clear()')+'</div>'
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
 function result(){
  let xs=page==='feed'?ideas:venuePage()||page==='deals'?venues:all
  if(filters.savedOnly)xs=xs.filter(x=>db.saved.includes(x.id))
  const terms=(filters.q||'').toLowerCase().trim().split(/\s+/)
  xs=xs.filter(x=>{
   const stops=x.stops||[],vs=stops.length?stops.map(venue):[x]
   const haystack=[x.title,x.description,...Object.values(x.guide||{}),...stops.map(s=>s.activity),...vs.flatMap(v=>[v.name,v.category,v.main_category,v.subcategory,v.city,v.address,...v.offers.map(o=>o.title)])].join(' ').toLowerCase()
   return terms.every(q=>haystack.includes(q))&&vs.some(v=>(!filters.cat||(venuePage()?v.main_category:v.category)===filters.cat)&&(!filters.city||v.city===filters.city))&&
    matches(x,filters.mood)&&(page!=='deals'||discount(x)>0)&&
    (!filters.maxCost||(x.budget!=null&&x.budget<=+filters.maxCost))&&(!filters.maxTime||x.minutes<=+filters.maxTime)&&
    (!filters.minStops||stops.length>=+filters.minStops)
  })
  if(filters.sort==='სახელით')xs.sort((a,b)=>name(a).localeCompare(name(b),'ka'))
  if(filters.sort==='ფასით')xs.sort((a,b)=>(a.budget??Infinity)-(b.budget??Infinity))
  if(filters.sort==='ხანგრძლივობით')xs.sort((a,b)=>(a.minutes??Infinity)-(b.minutes??Infinity))
  const best=x=>x.stops?Math.max(...x.stops.map(s=>discount(venue(s)))):discount(x)
  if(filters.sort==='ფასდაკლებით')xs.sort((a,b)=>best(b)-best(a))
  if(!xs.length)return empty()+btn(tr('გასუფთავება','Reset filters','Сбросить'),'liveWamo.clear()','primary')
  let sortNote=''
  if(page==='places'&&placeSorts().some(([value])=>value===filters.sort)){
   const direction=['popular','newest','rating','price_high'].includes(filters.sort)?-1:1
   xs.sort((a,b)=>{const av=sortValue(a,filters.sort),bv=sortValue(b,filters.sort);return av===null?(bv===null?0:1):bv===null?-1:direction*(av-bv)})
   const missing=xs.filter(x=>sortValue(x,filters.sort)===null).length
   if(missing)sortNote='<p class="sort-help">'+(missing===xs.length?tr('ამ ადგილებისთვის დასალაგებელი მონაცემები არ არის.','No sorting data is available for these places.','Для этих мест нет данных для сортировки.'):tr('მონაცემების გარეშე ადგილები ბოლოსაა.','Places without sorting data appear last.','Места без данных показаны в конце.'))+'</p>'
  }
  if(nearbyPage())return mapResults(xs)
  if(layout()==='map'){
   const vs=[...new Set(xs.flatMap(x=>x.stops?x.stops.map(venue):[x]))]
   return '<div id="map-frame"><button class="map-start" onclick="liveWamo.mapAt(\''+vs[0].id+'\')">'+icon('map-pin')+' რუკის გახსნა · '+safe(vs[0].city)+'</button></div>'+vs.map(v=>box(link(path(v),'<b>'+name(v)+'</b>')+mapLink(v)+btn(icon('map')+' რუკაზე ნახვა',"liveWamo.mapAt('"+v.id+"')"))).join('')
  }
  if(page==='deals')return xs.flatMap(v=>v.offers.map(o=>offer(v,o))).join('')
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
  return (nextDates(10)||notice('feed','calendar-heart','დაგეგმე პაემანი','აღმოაჩინე იდეები და დაამატე კალენდარში'))+
   notice('favorites','heart','შენი ფავორიტები',db.saved.length+' შენახული იდეა და ადგილი')+
   notice('deals','ticket-percent','წამოს შეთავაზებები',offers.length?offers.length+' მოქმედი შეთავაზება':'ახალი ფასდაკლებები აქ გამოჩნდება')+offers.join('')
 }
 function progress(){
  const done=db.dates.filter(x=>x.done),rated=done.filter(x=>Number.isInteger(x.rating)&&x.rating>=1&&x.rating<=5)
  return stats([[done.length,tr('შეხვედრა','Completed','Встреч')],[new Set(done.flatMap(e=>e.stops?.map(s=>s.venue_id)||[e.key]).filter(Boolean)).size,tr('ადგილი','Places','Мест')],[rated.length?(rated.reduce((n,e)=>n+Number(e.rating),0)/rated.length).toFixed(1)+' ★':'—',tr('შეფასება','Rating','Оценка')]])+(page==='profile'&&done.length?box(icon('award')+' '+(done.length>=10?'პაემნების ექსპერტი':done.length>=3?'მკვლევარი':'პირველი პაემანი')):'')
 }
 function repeat(i){
  const e=db.dates[i]
  if(!e?.stops?.length)return
  custom(null,-1,null,{heading:e.heading,start:e.when.slice(11,16),stops:e.stops})
 }
 function exportDate(i){
  const e=db.dates[i]
  if(!e||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(e.when))return
  const start=new Date(e.when+':00+04:00')
  const duration=e.stops?.reduce((n,s)=>n+s.minutes+s.travel,0)||60
  const end=new Date(+start+duration*60000)
  const date=d=>d.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
  const clean=v=>String(v).replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,c=>'\\'+c)
  const label=e.heading||all.find(x=>x.id===e.key)?.name||'წამო'
  const locations=(e.stops||[]).map(venue).filter(Boolean).map(v=>v.name+', '+v.address)
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Wamo//Date//KA','BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@wamoapp.onrender.com',
   'DTSTAMP:'+date(new Date()),'DTSTART:'+date(start),'DTEND:'+date(end),'SUMMARY:'+clean(label),'LOCATION:'+clean(locations.join(' → ')),'END:VEVENT','END:VCALENDAR']
  const fold=s=>Array.from(s).reduce((out,c,k)=>out+(k&&k%18===0?'\r\n ':'')+c,'')
  const file=new Blob([lines.map(fold).join('\r\n')+'\r\n'],{type:'text/calendar;charset=utf-8'})
  const a=document.createElement('a')
  a.download='Wamo-'+e.when.slice(0,10)+'.ics'
  a.href=URL.createObjectURL(file);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 function finish(e,i){
  return (!e.done?btn(icon('calendar-plus')+tr('ტელეფონის კალენდარი','Export to calendar','В календарь'),'liveWamo.exportDate('+i+')','repeat'):'')+(e.stops?.length?btn(icon('copy')+tr('გაიმეორე პაემანი','Plan again','Повторить'),'liveWamo.repeat('+i+')','repeat'):'')+'<div class="story-actions">'+btn(icon(e.done?'rotate-ccw':'check-circle')+(e.done?'გეგმებში დაბრუნება':'დასრულება'),'liveWamo.complete('+i+')')+
   (e.done?'<div class="rating">'+[1,2,3,4,5].map(n=>'<button aria-label="'+n+' ვარსკვლავი" class="'+(n<=e.rating?'rated':'')+'" onclick="liveWamo.complete('+i+','+n+')">'+icon('star')+'</button>').join('')+'</div>':'')+'</div>'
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
 function dateFilters(){
  return `<div class="day-values">${[['maxCost',tr('მაქს. ₾ / 2','Max ₾ / 2','До ₾ / 2')],['maxTime',tr('მაქს. წუთი','Max min','До минут')],['minStops',tr('მინ. ადგილები','Min stops','Мин. мест')]].map(([k,label])=>`<label>${label}<input type="number" min="0" value="${safe(filters[k])}" oninput="liveWamo.limit('${k}',this.value)"></label>`).join('')}</div>`+
  buildDay()
 }
 const buildDay=()=>btn(icon('plus')+tr('შექმენი პაემანი','Build a date','Создать свидание'),'liveWamo.custom()','primary')
 function browse(){
  const t={deals:'წამოს შეთავაზებები',places:'ადგილები',search:'ძებნა',feed:tr('პაემნის იდეები','Date ideas','Идеи свиданий'),map:'რუკა'}[page]
  return (page==='places'?headline(tr('შენი მარშრუტი','Your route','Ваш маршрут'),tr('ადგილები','Places','Места'),tr('შექმენი შენი იდეალური პაემანი.','Create your perfect date.','Создай идеальное свидание.'),round('map','map','რუკა')):page==='search'?headline('აღმოაჩინე',t):nearbyPage()||page==='deals'?'':title(t))+`<div class="search">${icon('search')}<input type="search" aria-label="ძებნა" placeholder="მოძებნე ადგილი, იდეა, მისამართი…" value="${safe(filters.q)}" oninput="liveWamo.search(this.value)"></div>`+
  (venuePage()?'':`<div class="scroll">${cats().map((c,i)=>btn(safe(c||'ყველა'),`liveWamo.category(${i})`,(filters.cat||'')===c?'selected':'')).join('')}</div>`)+
  (['search','places','feed','map','nearby'].includes(page)?'<details class="fold" '+(filters.expanded?'open':'')+' ontoggle="if(this.isConnected)filters.expanded=this.open"><summary>'+icon('sliders-horizontal')+(venuePage()?'<span class="filter-title"><b>'+(nearbyPage()?tr('ფილტრები','Filters','Фильтры'):tr('ფილტრები და ხედი','Filters and view','Фильтры и вид'))+'</b><small>'+tr('მოარგე ძიება შენს სურვილს','Make it your kind of day','Настройте поиск под себя')+'</small></span>':tr('ფილტრები და ხედი','Filters and view','Фильтры и вид'))+'</summary>'+refine()+'</details>':refine())+(page==='feed'?dateFilters():page==='search'?'<details><summary>ბიუჯეტი და დრო</summary>'+dateFilters()+'</details>':'')+
  (page==='feed'&&!ideas.length?(venues.filter(x=>x.city===venues[0]?.city).length>1?sample(venues.filter(x=>x.city===venues[0]?.city).slice(0,2)):'')+box(tr('პირველი იდეები მალე გამოჩნდება.','Date ideas are coming soon.','Скоро здесь появятся идеи.')+entry('places','map-pin','ადგილები')):`<div id="results">${result()}</div>`)+
  (page==='search'?'<div id="story-preview"></div>'+entry('deals','tag','წამოს შეთავაზებები')+entry('random','dices','შემირჩიე პაემანი')+entry('ai-planner','sparkles','დაგეგმე'):'')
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
   const classification=x.main_category?`<div class="venue-categories"><span>${icon('tags')}${safe(x.main_category)}</span>${x.subcategory?`<span>${safe(x.subcategory)}</span>`:''}</div>`:''
   const venueMoods=moodRules.filter(rule=>venueMood(x,rule))
   const moodLabels=venueMoods.length?`<div class="venue-moods"><small>${tr('განწყობა','Mood','Настроение')}</small><div class="venue-categories">${venueMoods.map(m=>`<span>${safe(m.name)}</span>`).join('')}</div></div>`:''
   return hero+classification+moodLabels+'<div class="venue-actions">'+addStop(x)+customize+'</div>'+mapLink(x)+(x.hours?box(icon('clock')+' '+safe(x.hours)):'')+(x.phone?'<a class="entry" href="tel:'+safe(x.phone.replace(/[^+0-9]/g,''))+'">'+icon('phone')+' '+safe(x.phone)+'</a>':'')+`<a class="entry" href="${safe(x.source)}" rel="noopener noreferrer" target="_blank">${icon('external-link')} ${tr('ოფიციალური გვერდი','Official site','Официальный сайт')}</a>`+
    x.offers.map(o=>offer(x,o)).join('')+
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
  const start=seed?.start||x?.guide?.start||'16:00'
  const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1)
  const when=old?.when||((filters.day||(start<stamp().slice(11)?stamp(tomorrow).slice(0,10):today()))+'T'+start)
  modal(tr('დაგეგმე შენი დღე','Customize your day','Настроить день'),`<small>${shared?couples.label():local()}</small><form id="customDay">
   ${input('heading',tr('სათაური','Date title','Название'),'text',old?.heading||seed?.heading||x?.title||x?.name||'')}
   <div class="start-fields">${input('day',tr('თარიღი','Date','Дата'),'date',when.slice(0,10))}
   ${input('start',tr('დასაწყისი','Start','Начало'),'time',when.slice(11,16))}</div>
   ${seed?'<small>'+tr('გადაამოწმე თარიღი, დრო და ფასები. ეს გეგმა ჯავშანი არ არის.','Check dates, times and prices. This plan does not reserve a table.','Проверь дату, время и цены. План не бронирует столик.')+'</small>':''}
   <div class="route-summary" aria-live="polite"></div><div class="day-builder"></div>${input('note','შენიშვნა','text',old?.note,false)}<button class="cta">${shared?couples.label():"კალენდარში დამატება"}</button></form>`)
  const form=$('#customDay'),f=form.elements
  const read=dayEditor(form.querySelector('.day-builder'),venues,seed?.stops||old?.stops||x?.stops||(x?[{venue_id:x.id,activity:x.name}]:[]),f.start,(stops,summary)=>{
   form.querySelector('.route-summary').textContent=stopCount(stops.length)+' · '+summary
  },tr)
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
 function saveDate(row,i){
  if(i===-1)db.dates.push(row);else db.dates[i]={...db.dates[i],...row}
  db.dates.sort((a,b)=>a.when.localeCompare(b.when));save();sheet.close()
  if(page==='calendar'){filters.day=null;filters.past=!!(i!==-1&&row.done);paint(false)}else{routesCache.delete('#calendar');go('calendar')}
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
 if(!total)return bar+blank('calendar-heart',tr('პირველი პაემანი','Your first date','Первое свидание'),tr('აირჩიე ადგილები და აქ შეინახე შენი გეგმა.','Choose your stops and save your plan here.','Выбери места и сохрани план здесь.'))+link('places',icon('map-pin')+tr('აირჩიე ადგილები','Choose places','Выбрать места'),'cta')+sharedCalendar()+entry('feed','heart','პაემნის იდეები')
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
 return `<aside id="main-menu" hidden>${link('home','<img src="assets/logo.svg" alt="">წამო','brand')}${[...tabs,['assistant','bot','ასისტენტი','Assistant','Ассистент'],['feed','sparkles','პაემნის იდეები'],['suggest','store','ადგილის დამატება'],['business-panel','briefcase','ბიზნესის პანელი'],['couple','heart','წყვილის ანგარიში'],['deals','tag','წამოს შეთავაზებები'],['random','dices','შემირჩიე პაემანი'],['map','map','რუკა'],['favorites','bookmark','ფავორიტები'],['games','gamepad-2','თამაშები'],['subscription','crown','ჩემი გამოწერა'],['settings','settings','პარამეტრები']].map(([p,i,t,e,r])=>drawerItem(p,i,e?tr(t,e,r):t)).join('')}<a href="/manage">${icon('shield')} ${tr('მართვა','Manage','Управление')}</a></aside>`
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
 '<button aria-label="საქაღალდე" data-item="'+x.id+'" class="circle">'+icon('folder-pen')+'</button>'+favorite(x)+(x.stops?'':addStop(x))+'</div>').join('')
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
 return (ideas.length?choices('price','ბიუჯეტი',priceBands)+choices('vibe','განწყობა',moodBands)+choices('time','დრო',durationBands):
  '<div class="planning-intro surprise-intro">'+icon('dices')+'<h2>'+tr('სად წავიდეთ?','Where to?','Куда пойдём?')+'</h2><p>'+tr('შემთხვევით შეარჩიე ადგილი და დაამატე შენს გეგმას.','Pick a place at random and add it to your date.','Выбери случайное место и добавь в план.')+'</p></div>'+choices('kind',tr('კატეგორია','Category','Категория'),cats().slice(1)))+
 btn(icon('dices')+' შემირჩიე პაემანი','liveWamo.pick()','cta')+
 '<div id="match">'+(ideas.length?blank('heart','მონიშნე სასურველი პირობები','შეგიძლია რამდენიმე ველი ცარიელი დატოვო'):'')+'</div>'+buildDay()
}
function surprise(){
 const range=ideas.length&&[[0,50],[50,100],[100,200],[200,Infinity]][filters.price]
 const time=ideas.length&&[[0,60],[61,180],[181,360],[361,Infinity]][filters.time]
 const mood=ideas.length&&['რომანტ','თავგადას','მშვიდ','სახალის','ლუქს','აქტიურ','სწავლ','ღამე'][filters.vibe]
 const pool=(ideas.length?ideas:venues.filter(v=>filters.kind==null||v.category===cats()[filters.kind+1])).filter(x=>(!range||x.budget!=null&&x.budget>=range[0]&&x.budget<=range[1])&&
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
 home,places:browse,search:browse,map:browse,nearby:browse,feed:browse,date:detail,business:detail,
 random:pick,'ai-planner':planner,assistant,calendar:diary,profile:profileLive,settings:accounts.settings,
 favorites:()=>headline('შენახული','ჩემი ფავორიტები',db.saved.length+' შენახული',btn(icon('plus'),'go("search")'.replaceAll('"',"'"),'circle'))+'<div id="saved-folders">იტვირთება…</div>',
 deals:offersPage,
 notifications:notices,
 games:gamesHub,'games/snake':()=>gamePage(),'games/marble':()=>gamePage(),
 onboarding:()=>welcome(),intro:()=>welcome(),setup:()=>welcome(),
 admin:()=>'<a class="cta" href="/manage">Manage</a>'
}
function paint(reset=true){
 document.getElementById('map-dialog')?.close()
 const route=location.hash.slice(1),[first,key]=route.split('/')
 if(stopGame)stopGame()
 sheet.close()
 page=Object.hasOwn(screens,route)?route:Object.hasOwn(screens,first)?first:'home'
 if(page==='for-business')page='suggest'
 if(page==='ideas')page='feed'
 id=key
 if(reset){
  const fromMap=currentPath==='#map'&&page==='nearby'?{...filters,expanded:false}:null
  restoreRoute()
  if(fromMap){filters=fromMap;routeY=0}
  seen.push(page)
 }
 document.documentElement.className=db.theme
 document.documentElement.lang=['ka','en','ru'][db.lang]
 const gate=loading?'<main><img class="portrait" src="/assets/logo.svg" alt="Wamo"></main>':accounts.gate()
 if(gate){app.innerHTML=gate;icons();scrollTo(0,0);return}
 const standalone=['onboarding','intro','setup'].includes(page)
 const body=failed?box(btn(tr('სცადე ხელახლა','Retry','Повторить'),'liveWamo.sync()')):loading?box(tr('იტვირთება…','Loading…','Загрузка…')):screens[page]()
 app.innerHTML=standalone?body:'<main data-page="'+page+'">'+top()+body+'</main>'+navigation()+tray()
 enhance();icons();watchTags();mountMap()
 const hue=Number(localStorage.getItem('wamoHue'))
 for(const img of document.querySelectorAll('header .brand img'))img.style.filter='hue-rotate('+hue+'deg)'
 if($('#saved-folders'))folders()
 if($('#advice'))stories.advice()
 if($('#stories'))stories.mount()
 if(page==='calendar'&&filters.past&&!db.dates.some(d=>d.done))$('main').insertAdjacentHTML('beforeend',blank('check','დასრულებული პაემნები ჯერ არ არის','დასრულებული გეგმები აქ გამოჩნდება.'))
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
  const [vs,xs,cs,ms]=await Promise.all([get('/api/venues'),get('/api/ideas'),get('/api/categories'),get('/api/moods')])
  if(n!==request)return
  venues=vs;categories=cs;moodRules=ms;ideas=xs.filter(x=>x.stops.every(s=>venue(s)));all=[...ideas,...venues];restoreSelection();failed=false
 }catch{if(n!==request)return;failed=true}
 const first=!currentPath&&loading
 loading=false
 if(!sheet.open)paint(first)
}
let searchTimer
let pull
window.addEventListener('touchstart',e=>{
 pull=!sheet.open&&scrollY<=0&&accounts.ready&&e.touches.length===1&&['home','places','search','community','feed','favorites','archive','deals','map','notifications'].includes(page)&&!e.target.closest('input,textarea,select,#venue-map,.filter-dropdown,.scroll,.rail')?e.touches[0]:null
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
 const menu=dropdown.querySelector('.filter-menu'),rect=trigger.getBoundingClientRect(),nav=$('#app nav')?.getBoundingClientRect(),header=$('main[data-page=places] header')?.getBoundingClientRect()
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
return {storyVenues:()=>venues.map(({id,name})=>({id,name})),
 nearbyStoryVenues:origin=>venues.filter(hasPoint).map(v=>({id:v.id,km:sortValue(v,'nearest',origin)})).filter(x=>x.km<=10).sort((a,b)=>a.km-b.km).map(x=>x.id),
 custom,exportDate,repeat,toggleStop,openSelection,sampleDay,logo(n){localStorage.setItem('wamoHue',n);paint(false)},buildRoute,useRoute(){custom(null,-1,null,proposed)},
prompt(q){const form=$('#chat-line');form.elements.q.value=q;this.ask(form)},
ask(form){
 const words=form.elements.q.value.toLowerCase().trim().split(/\s+/)
 const list=all.map(x=>{const text=[x.title,x.name,x.category,x.description,x.address,x.city,x.guide?.mood,...(x.stops||[]).map(s=>s.activity+' '+venue(s).name)].join(' ').toLowerCase()
 return {x,score:words.filter(w=>text.includes(w)).length}}).filter(k=>k.score).sort((a,b)=>b.score-a.score)
 $('#answer').innerHTML=box(safe(form.elements.q.value),'chat-question')+cards(list.slice(0,6).map(k=>k.x))+entry('ai-planner','sparkles','დღის დამგეგმავი');icons();$('#answer').scrollIntoView({block:'start'})
},
stage(v){filters.past=v;filters.day=null;paint(false)},complete(i,n){const e=db.dates[i];if(n)e.rating=n;else{e.done=!e.done;delete e.rating}save();paint(false)},
filterToggled,async chooseFilter(button){
 const dropdown=button.closest('.filter-dropdown'),key=dropdown.dataset.filter,trigger=dropdown.querySelector('summary')
 dropdown.open=false
 const changed=await this.facet(key,button.dataset.value)
 if(changed||trigger.isConnected)document.querySelector(`.filter-dropdown[data-filter="${key}"] > summary`)?.focus({preventScroll:true})
},
async facet(k,v){
 if(page==='places'&&k==='sort'&&v==='nearest'){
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
 }else if(page==='places'&&k==='sort')nearestLocation=null
 const fold=$('details.fold');if(fold)filters.expanded=fold.open;filters[k]=v;paint(false);return true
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
 const url=location.origin+location.pathname+'#'+path(all.find(x=>x.id===id))
 try{
  if(navigator.share)await navigator.share({title:'Wamo',url})
  else {await navigator.clipboard.writeText(url);toast(tr('ბმული დაკოპირდა','Link copied','Ссылка скопирована'))}
 }catch(e){if(e.name!=='AbortError')modal('Wamo','<p class="live-description">'+safe(url)+'</p>')}
},slide(n){filters.slide=n;paint(false)},zoom(){modal('',`<img class="day-zoom" src="${safe($('.cover img').src)}" alt="">`)},
limit(k,v){filters[k]=v;this.search(filters.q||'')},clear(){const expanded=venuePage()&&$('details.fold')?.open;if(page==='places')nearestLocation=null;filters=expanded?{expanded:true}:{};paint(false)},load,render:paint,menu,plan,sync,start(){paint();accounts.init().catch(()=>accounts.error()).finally(sync)
 window.addEventListener('focus',()=>{if(!loading&&!sheet.open&&page==='home'&&!$('.welcome-card'))sync()})
 document.addEventListener('visibilitychange',()=>{if(!$('.welcome-card')&&page!=='home'&&!document.hidden&&!sheet.open&&!$('form'))sync()})
 window.addEventListener('pageshow',e=>{if(e.persisted)sync()})
},like(key){const i=db.saved.indexOf(key);if(i<0)db.saved.push(key);else db.saved.splice(i,1);save();if($('#match .save')){$('#match .save').classList.toggle('liked',i<0);return}paint(false)},category(i){filters.cat=cats()[i];paint(false)},
search(q){filters.q=q;if(!$('#results'))return;$('#results').innerHTML=result();enhance();icons();watchTags();mountMap()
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
