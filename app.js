
const $=selector=>document.querySelector(selector),app=$('#app'),sheet=$('dialog')
const onlineCatalog=typeof liveWamo!=='undefined'
const languageOptions=[
 ['ka','ქართული','Flag_of_Georgia.svg.webp'],
 ['en','English','Flag_of_the_United_Kingdom.svg.webp'],
 ['ru','Русский','Flag_of_Russia.svg.webp']
]
function initialLanguage(saved){
 if(languageOptions[saved]&&Number.isInteger(saved))return saved
 for(const locale of [navigator.language,...(navigator.languages||[])]){
  const i=languageOptions.findIndex(([code])=>code===locale?.toLowerCase().split(/[-_]/)[0])
  if(i>=0)return i
 }
 return 1
}
let db=onlineCatalog?liveWamo.load():loadDemo()
const preview=new URLSearchParams(location.search)
if(preview.has('preview')){
 db=structuredClone(db)
 db.lang=Math.max(0,['ka','en','ru'].indexOf(preview.get('lang')))
 db.theme=preview.get('theme')==='light'?'light':'dark'
}
let page,id,filters={},timer,stopGame,seen=[],gallery='',reply='',question=''
const safe=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const tr=(ka,en,ru)=>[ka,en,ru][db.lang],icon=n=>`<i data-lucide="${n}"></i>`,icons=()=>lucide.createIcons()
function save(){if(preview.has("preview")||onlineCatalog&&accounts.saveProfile())return;try{localStorage.setItem(onlineCatalog?'wamoLive1':'wamoDesign1',JSON.stringify(db))}catch{toast('მეხსიერება სავსეა')}}
function toast(t){if(sheet.open){let el=sheet.querySelector('[role=status]');if(!el){el=document.createElement('p');el.setAttribute('role','status');sheet.append(el)}el.textContent=localText(t);el.scrollIntoView({block:'nearest'});return}clearTimeout(timer);$('output').textContent=localText(t);timer=setTimeout(()=>$('output').textContent='',2600)}
const btn=(text,fn,cls='')=>`<button class="${cls}" onclick="${fn}">${text}</button>`
const link=(to,text,cls='')=>`<a href="#${to}" class="${cls}">${text}</a>`
const round=(to,i,l,c='')=>`<a href="#${to}" aria-label="${l}" class="circle ${c}">${icon(i)}</a>`
const box=(html,cls='')=>`<section class="box ${cls}">${html}</section>`
const title=(t,sub='',eyebrow='')=>`${eyebrow?`<div class="eyebrow">${eyebrow}</div>`:''}<h1>${t}</h1>${sub?`<p>${sub}</p>`:''}`
const drawerItem=(to,i,t)=>link(to,icon(i)+t)
const entry=(to,i,t)=>link(to,`${icon(i)}<b class="grow">${t}</b>${icon('chevron-right')}`,'entry')
const pic=(key,cls='')=>`<img class="${cls}" alt="" src="assets/${key}.jpg">`
const badge=d=>`<span class="badge">${icon('flame')} −${d.off}%</span>`
const stats=rows=>`<div class="stats">${rows.map(([n,l])=>box(`<small>${l}</small><b>${n}</b>`)).join('')}</div>`
function modal(t,body){sheet.innerHTML=`<div class="between"><h2>${t}</h2>${btn(icon('x'),'sheet.close()','circle')}</div><br>${body}`;icons();sheet.setAttribute("aria-label",localText(t));sheet.showModal();sheet.scrollTop=0;translateUI(sheet)}
function go(p){sheet.close();if(location.hash==='#'+p)render();else location.hash=p}
function back(){if(seen.length>1&&history.length>1)history.back();else go('home')}
const backBtn=()=>btn(icon('arrow-left'),'back()','circle')
function head(){return `<header${onlineCatalog?' class="live-header"':''}><div class="row header-brand"><button type="button" class="circle" aria-label="${tr('მენიუ','Menu','Меню')}" aria-controls="main-menu" aria-expanded="false" onclick="toggleMenu()">${icon('menu')}</button>${onlineCatalog?'':link('home','<img src="assets/logo.svg" alt=""><span>წამო</span>','brand')}</div>${navigation(true)}<div class="row">${onlineCatalog?'':round('assistant','bot','AI')}${round('search','search',onlineCatalog?tr('ძებნა','Search','Поиск'):'ძებნა')}${round('notifications','bell',onlineCatalog?tr('შეტყობინებები','Notifications','Уведомления'):'შეტყობინებები',db.read?'':'dot')}${onlineCatalog?'':round('profile','user','პროფილი','on')}</div></header>`}
function navigation(desktop=false){
 if(onlineCatalog&&desktop)return liveWamo.menu()
 let active=onlineCatalog&&['post','together','feed'].includes(page)?'community':({date:'places',post:'feed',business:'places',archive:'profile',couple:'profile',subscription:'profile',favorites:'profile'})[page]||page
 const item=([p,i,t,e,r])=>link(p,icon(i)+(e?tr(t,e,r):t),active===p?'on':'')
 return desktop?`<aside id="main-menu" hidden>${link('home','<img src="assets/logo.svg" alt=""><div>წამო<small>${safe(db.name)} · DEMO</small></div>','brand')}${tabs.filter(x=>x[0]!=='places').map(item).join('')}<h2 class="eyebrow">　ძიება</h2>${explore.map(item).join('')}${drawerItem('games','gamepad-2','თამაშები')}${drawerItem('settings','settings','პარამეტრები')}${drawerItem('business-panel','store','ბიზნეს პანელი')}${drawerItem('admin','shield','ადმინ პანელი')}${box('<div class="display" style="font-size:23px">იპოვე პაემანი.<br>მიიღე ფასდაკლება.</div>'+link('deals','შეთავაზებები','cta'))}</aside>`:`<nav>${tabs.filter(([p])=>!onlineCatalog||!['search','calendar'].includes(p)).map(item).join('')}</nav>`
}
function toggleMenu(open){
 const menu=$('#main-menu'),button=$('[aria-controls="main-menu"]')
 if(!menu||!button)return
 if(menu instanceof HTMLDialogElement){
  open??=!menu.open
  if(open&&!menu.open){
   menu.oncancel=e=>{e.preventDefault();toggleMenu(false)}
   menu.onclose=()=>button.setAttribute('aria-expanded','false')
   menu.showModal()
   menu.firstElementChild.scrollTop=0
   button.setAttribute('aria-expanded','true')
  }else if(!open&&menu.open&&!menu.classList.contains('leaving')){
   menu.classList.add('leaving')
   const finish=()=>{menu.classList.remove('leaving');menu.close()}
   if(matchMedia('(prefers-reduced-motion: reduce)').matches)finish()
   else setTimeout(finish,185)
  }
  return
 }
 open??=menu.hidden
 menu.hidden=!open;if(open)menu.querySelector("a").focus()
 button.setAttribute('aria-expanded',String(open))
}
document.addEventListener('click',e=>{
 const menu=$('#main-menu'),button=$('[aria-controls="main-menu"]')
 if(menu instanceof HTMLDialogElement){
  if(menu.open&&(e.target===menu||e.target.closest('#main-menu a')))toggleMenu(false)
  return
 }
 if(menu&&!menu.hidden&&(e.target.closest('#main-menu a')||(!menu.contains(e.target)&&!button.contains(e.target))))toggleMenu(false)
})
document.addEventListener('keydown',e=>{
 const menu=$('#main-menu')
 if(e.key==='Escape'&&menu&&!(menu instanceof HTMLDialogElement)&&!menu.hidden){toggleMenu(false);$('[aria-controls="main-menu"]').focus()}
})
function toggle(key,i){let a=db[key];if(a.includes(i))a.splice(a.indexOf(i),1);else a.push(i);save();if(page==='random'&&key==='saved'){toast(a.includes(i)?'♥':'♡');return}render(false)}
function card(d,venue=false){return '<div class="tile">'+link((venue?'business/':'date/')+d.id,`${pic(d.img)}${badge(d)}<article><b>${venue?d.venue:d.title}</b><small>★ ${d.rating} · ${d.address}</small><strong>₾${d.price}</strong> <del>₾${d.old}</del></article>`,'card')+heart(d)+'</div>'}
const grid=(items,venues=false)=>items.length?`<div class="grid">${items.map(d=>card(d,venues)).join('')}</div>`:box('შედეგი ვერ მოიძებნა','center')
function line(d){return link('date/'+d.id,`${pic(d.img)}<div class="grow"><b>${d.title}</b><small>${d.time} · ★ ${d.rating}</small></div><b class="gold">₾${d.price}</b>`,'entry')}
function hero(d,detail=false){
 const meta=`${badge(d)}　Wamo · DEMO<h1>${d.title}</h1><small>${icon('map-pin')} ${d.address}　<span class="pink">★</span> ${d.rating}　◷ ${d.time}</small>`
 if(!detail)return link('date/'+d.id,pic(d.img)+`<div>${meta}</div>`,'hero')
 return `<div class="hero cover">${pic(d.img)}<div class="row top">${backBtn()}<span class="grow"></span>${btn(icon('heart'),`toggle('saved',${id})`,'circle '+(db.saved.includes(id)?'pink':''))}${btn(icon('share-2'),"shareDate()",'circle')}</div><div>${meta}</div></div>`
}
function shareDate(){modal('გაზიარება',`<p>${catalog[id].title} · ${catalog[id].venue} · ₾${catalog[id].price}</p>`+btn('კოპირება',`copyOffer()`,'cta'))}
async function copyOffer(){const text=sheet.querySelector('p').textContent;try{await navigator.clipboard.writeText(text);sheet.close();toast('დაკოპირდა')}catch{toast('მონიშნე და დააკოპირე ტექსტი')}}
function galleryView(d){
 const photos=['assets/'+d.img+'.jpg',...db.posts.filter(p=>+p.id===id&&p.photo).map(p=>p.photo)]
 const index=filters.photo||0
 const src=photos[index]||photos[0]
 return hero(d,true).replace('assets/'+d.img+'.jpg',safe(src))+'<div class="scroll">'+btn(icon('expand')+' '+(index+1)+' / '+photos.length,"fullPhoto($('.cover img').src)")+
 photos.map((x,n)=>photos.length>1?btn('<img class="thumb" src="'+safe(x)+'" alt="'+(n+1)+'">','filters.photo='+n+';render(false)'):'').join('')+'</div>'
}
function detail(){
 db.recent=[id,...db.recent.filter(x=>x!==id)].slice(0,8);save()
 const d=catalog[id],yacht=id===1
 return galleryView(d)+`
 <div class="price"><div class="eyebrow">წამო-ს შეთავაზება</div><div class="row"><strong>₾${d.price}</strong><del class="grow">₾${d.old}</del><span class="badge">−₾${d.old-d.price}</span></div><small>მხოლოდ წამოს მომხმარებლებისთვის · ${link('business/'+id,d.venue)}</small></div>`+
 stats([['ყოველდღე<br>09:00–21:00','ხელმისაწვდომობა'],['მარტივი','სირთულე'],[634+Number(db.saved.includes(id)),'შენახვა']])+
 `<h2>აღწერა</h2><p>${d.description}</p><h2>რა შედის</h2>${(yacht?['კერძო იახტა 2 ადამიანზე','ბოთლი ქართული ღვინო','ხილისა და ყველის დაფა','ფოტოსესია ბორტზე']:[d.title,d.time]).map(x=>`<p>✓　${x}</p>`).join('')}<h2>რა წაიღოთ</h2><p>${yacht?'მსუბუქი ქურთუკი (ქარი) · მზის სათვალე':'კომფორტული ტანსაცმელი'}</p><h2>საუკეთესო დრო</h2><p>${yacht?'მზის ჩასვლამდე 1 საათით ადრე':'წინასწარი შეთანხმებით'}</p>`+
 btn('დაჯავშნა · ₾'+d.price,`plan(${id},true)`,'cta')+btn(icon('heart')+(db.saved.includes(id)?'ფავორიტებიდან ამოღება':'ფავორიტებში დამატება'),`toggle('saved',${id})`,'pill')+
 entry('map/'+id,'map','რუკაზე ნახვა')+btn(icon('calendar-plus')+' კალენდარში დამატება',`plan(${id})`)+
 '<h2>მსგავსი იდეები</h2>'+grid(catalog.filter(x=>x.id!==id&&x.category===d.category||x.id===4&&id!==4).slice(0,2))+comments('d'+id)+`<div class="between dock"><b>₾${d.price}</b>${btn('შეთავაზება', 'redeem('+id+')','cta')}${btn(icon('calendar-plus'),'plan('+id+')','circle')}</div>`
}
function chips(k,items,def=0){return `<div class="scroll">${items.map((x,i)=>btn(x,`filters.${k}=${i};render(false)`,(filters[k]??def)===i?(k==='type'?'selected':'on'):'')).join('')}</div>`}
function field(ph){return `<div class="search">${icon('search')}<input type="search" aria-label="${ph}" value="${safe(filters.q)}" placeholder="${ph}" onchange="remember(this.value)" oninput="filters.q=this.value;updateResults()"></div>`}
const types=['ყველა','რესტორნები','კაფეები','ბარები','ლაუნჯები','კინო','აქტივობები'],categories=['ყველა',...new Set(catalog.map(x=>x.category))],cities=['ყველა ქალაქი','თბილისი','ბათუმი','ქუთაისი']
function results(){
 if(page==='map')return pins()
 let f=filters,places=page==='places',arr=catalog.filter(d=>advanced(d,f)&&(!f.q||[d.venue,d.title,d.address,d.category,d.city].join(' ').toLowerCase().includes(f.q.trim().toLowerCase()))&&(!f.type||types[f.type]===d.type)&&(!f.city||cities[f.city]===d.city)&&(!f.cat||categories[f.cat]===d.category)&&(!f.mood||[true,d.category==='რომანტიკა',['dinner','wine','spa'].includes(d.img),['boat','rooftop','mountains'].includes(d.img)][f.mood]))
 if(places)arr.sort([ (a,b)=>b.rating-a.rating,(a,b)=>a.venue.localeCompare(b.venue),(a,b)=>b.off-a.off][f.sort||0])
 if(page==='deals')arr.sort([(a,b)=>b.off-a.off,(a,b)=>b.rating-a.rating,(a,b)=>a.price-b.price][f.sort||0])
 return `<small>${arr.length} ${places?'ადგილი':'შედეგი'}</small>`+(places?box(`<div class="between venue-info"><small>თბილისი · ადგილები</small>${link('for-business',icon('plus')+' ბიზნესისთვის','pill compact')}</div>`):'')+(page==='deals'&&arr.length?hero(arr[0])+'<h2>ყველა შეთავაზება</h2>':'')+grid(arr,places)
}
function updateResults(){
 $('#results').innerHTML=results();icons();translateUI($('#results'));markResults()
}
function browse(){
 let places=page==='places',deals=page==='deals'
 return title(places?'სად წავიდეთ?':deals?'წამოს შეთავაზებები':'ძებნა',places?'რესტორნები, კაფეები, ბარები, კლუბები, კინო და აქტივობები — დემო ადგილები რუკაზე და ფასდაკლებებით.':'',places?'თბილისი · ადგილები':'წამო · თბილისი')+
 (location.pathname==='/demo/'?'<a data-wamo-directory class="entry" href="/">'+icon('store')+tr('ადგილების რეალური კატალოგი','Published directory','Каталог заведений')+' →</a>':'')+
 field(places?'მოძებნე ადგილი — რესტორანი, ბარი, კინო...':'მოძებნე იდეა ან ადგილი')+
 searchTools()+(places?chips('type',types)+chips('mood',['პაემნისთვის','♡ რომანტიკული','ლამაზი ინტერიერი','ხედი / ტერასა'])+`<div class="between"><div style="overflow:hidden;padding:0 16px;margin-left:-16px">${chips('sort',['რეიტინგი','სახელი','ფასდაკლება'])}</div>${round('map','map','რუკა')}</div>`:
 (deals?'':'<details><summary>ძიება</summary>'+box(explore.slice(1).map(x=>entry(...x)).join(''))+'</details>')+chips('cat',categories)+chips('city',cities)+(deals?chips('sort',['ყველაზე დიდი ფასდაკლება','პოპულარული','ფასის მიხედვით']):''))+
 `<div id="results">${results()}</div>`
}

function form(fields,action,label='შენახვა'){return `<form onsubmit="event.preventDefault();submitForm('${action}',Object.fromEntries(new FormData(this)))">${fields}<button class="cta" type="submit">${label}</button></form>`}
function input(key,label,type='text',value='',required=true){return `<label>${label}<input type="${type}" name="${key}" value="${safe(value)}" ${required?'required':''} ${type==='number'?'min="0"':''}></label>`}
const options=(k,i=0)=>`<select name="${k}">${catalog.map(d=>`<option value="${d.id}" ${d.id===i?'selected':''}>${d.title}</option>`).join('')}</select>`
const plan=schedule
function calendar(){
 let done=filters.done
 return title('ჩემი პაემნები',`${db.dates.length} დაგეგმილი · ${db.history.length} დასრულებული`,'კალენდარი')+btn(icon('plus')+' დამატება','plan()','primary')+countdown()+month()+chips('done',['დაგეგმილი','დასრულებული'])+
 (done?db.history.map(i=>box(line(catalog[i])+btn('ახალი პოსტი','newPost('+i+')'))).join(''):db.dates.length?db.dates.map((x,i)=>filters.day&&filters.view!==2&&!x.when.startsWith(filters.day)?'':box(line(catalog[x.id])+`<p>${safe(x.when.replace('T',' '))} · ${safe(x.note)} ${[null,"· 15 min","· 1 h","· 24 h"][x.reminder]||""}</p>`+btn('დასრულება',`finish(${i},true)`,'on')+btn(icon('pencil'),`plan(${+x.id},false,${i})`)+btn('წაშლა',`finish(${i},false)`))).join(''):box('<h2>ჯერ არ გაქვთ დაგეგმილი პაემანი</h2><p>დაამატე პაემანი ან აირჩიე იდეა მთავარ გვერდზე</p>'+link('home','მთავარი','pill'),'center'))
}
function finish(i,done){if(!done&&!confirm(localText('წაშლა')+'?'))return;if(done)db.history.unshift(+db.dates[i].id);db.dates.splice(i,1);save();render(false)}
function comments(k){let rows=db.comments[k]||[];return `<h2>კომენტარები (${rows.length})</h2>`+rows.map(t=>box(safe(t))).join('')+form(input('text','დაწერეთ კომენტარი…'),'comment:'+k,'გაგზავნა')}
function post(i){
 let p=db.posts[i],d=catalog[p.id]
 return box(`<div class="row"><span class="circle pink">${safe(p.by[0])}</span><div class="grow"><b>${safe(p.by)}</b><small>📍 ${d.venue}</small></div>${badge(d)}</div>`+link('post/'+i,p.photo?`<img class="photo" src="${safe(p.photo)}" alt="ფოტო">`:pic(d.img,'photo'))+
 `<div class="row">${btn(icon('heart')+' '+(3+Number(db.likes.includes(i))),`toggle('likes',${i})`,db.likes.includes(i)?'on':'')}${link('post/'+i,icon('message-circle')+' '+(db.comments['p'+i]?.length||0),'pill')}<div class="grow"></div>${btn(icon('bookmark'),`toggle('bookmarks',${i})`,db.bookmarks.includes(i)?'on':'')}</div><p style="margin-top:14px">${safe(p.text)}</p>`+postActions(i)+link('business/'+p.id,`<b>${d.venue}</b><small>−${d.off}% წამოს მომხმარებლებისთვის · ნახე ადგილი →</small>`))
}
function feed(){return title('Feed','წყვილების გამოცდილება და რჩევები','საზოგადოება')+btn(icon('plus')+' ახალი პოსტი','newPost()','primary')+db.posts.map((p,i)=>i).reverse().map(post).join('')}
function newPost(venue=0){modal('ახალი პოსტი',form(options('id',venue)+input('text','გაგვიზიარე გამოცდილება','text',db.draft).replace('<input','<input oninput="db.draft=this.value;save()"')+privacy()+ '<img id="preview" alt="">'+'<label>ფოტო<input type="file" onchange="draftPhoto(this.files[0])" name="photo" accept="image/jpeg,image/png,image/webp"></label><small>პოსტი მხოლოდ ამ მოწყობილობაზე გამოჩნდება.</small>','post','გამოქვეყნება'))}
async function smallPhoto(file,size){
 const image=await createImageBitmap(file),c=document.createElement('canvas')
 const scale=Math.min(1,size/Math.max(image.width,image.height))
 c.width=image.width*scale;c.height=image.height*scale
 c.getContext('2d').drawImage(image,0,0,c.width,c.height);image.close()
 return c.toDataURL('image/jpeg',.75)
}
function settings(){modal('პროფილის პარამეტრები',form('<label>ფოტო<input type="file" name="avatar" accept="image/jpeg,image/png,image/webp"></label>'+input('name','სახელი','text',db.name)+input('username','@','text',db.username,false)+input('bio','ბიო','text',db.bio,false)+input('last','გვარი','text',db.last,false)+input('email','ელფოსტა','email',db.email,false)+input('phone','ტელეფონი','tel',db.phone,false),'settings','ცვლილებების შენახვა'))}
function pref(k,v){db[k]=v;save();render(false)}
const languages=()=>`<div class="flag-picker" role="group" aria-label="${tr('ენა','Language','Язык')}">${languageOptions.map(([code,label,file],i)=>
 `<button type="button" lang="${code}" aria-label="${label}" title="${label}" aria-pressed="${db.lang===i}" onclick="pref('lang',${i})"><img src="assets/flags/${file}" alt=""></button>`
).join('')}</div>`
const themes=()=>`<div class="row" style="margin-top:10px">${btn(icon('moon')+tr('მუქი','Dark','Тёмная'),"pref('theme','dark')",db.theme==='dark'?'primary':'')}${btn(icon('sun')+tr('ღია','Light','Светлая'),"pref('theme','light')",db.theme==='light'?'primary':'')}</div>`
function profile(){
 return `<div class="center"><div class="avatar">${db.avatar?'<img class="avatar" style="margin:0" src="'+safe(db.avatar)+'" alt="">':safe(db.name[0])}</div>${title(safe(db.couple||db.name),safe([db.username&&"@"+db.username,db.bio,db.email||db.name].filter(Boolean).join(" · ")))}<div class="wrap" style="justify-content:center">${link('favorites','ფავორიტები','pill')}${link('calendar','კალენდარი','pill')}</div></div>`+
 box('<div class="eyebrow">ანგარიშები</div>'+entry('archive','archive','არქივი')+entry('couple','heart','წყვილი'))+
 wallet()+entry('settings','settings','პარამეტრები')+
 stats([[db.history.length,'პაემანი'],[db.saved.length,'რჩეული'],[db.bookmarks.length,'პოსტი']])+
 box('<h3>პარტნიორის მოწვევა</h3><p>გაუზიარეთ კოდი თქვენს პარტნიორს და დაუკავშირეთ ანგარიშები</p>'+btn(safe(db.code)||'კოდის გენერირება',`pref('code','DEMO-'+Math.floor(1000+Math.random()*9000))`,'on'))+
 achievements()+
 '<h2>ისტორია</h2>'+db.history.slice(0,3).map(i=>line(catalog[i])).join('')+
 '<h2>პარამეტრები</h2>'+box(btn(icon('settings')+' პროფილის პარამეტრები','settings()')+'<h3 style="margin-top:20px">ენა</h3>'+languages()+themes()+'<h2>ლოგოს ფერი</h2><div class="wrap">'+['Coral','Sunset','Azure','Paper','Ember','Bronze','Violet','Mint','Ivory'].map((n,i)=>btn(n,`pref('hue',${i*37})`,(db.hue||0)===i*37?'on':'')).join('')+'</div>')+
 box([['subscription','crown','ჩემი გამოწერა'],['notifications','bell','შეტყობინებები'],['games','gamepad-2','თამაშები'],['admin','shield','ადმინ პანელი'],['business-panel','store','ბიზნეს პანელი'],['for-business','building','ბიზნესისთვის'],['onboarding','sparkles','გაცნობა'],['login','log-out','გასვლა']].map(x=>entry(...x)).join(''))
}
function welcome(){
 let step=page==='intro'?1:page==='setup'?2:0
 return `<section class="welcome"><img src="assets/logo.svg" style="width:80px" alt="წამო">`+
 [title('წამო',tr('პაემნის იდეები, ადგილები და ემოციები','Date ideas, places and experiences','Идеи, места и эмоции для свиданий'))+languages()+themes(),
 title(tr('რატომ წამო?','Why Wamo?','Почему Wamo?'),tr('იპოვე პაემანი. მიიღე ფასდაკლება. შექმენი მოგონება.','Find a date. Get a discount. Make a memory.','Найдите свидание. Получите скидку. Создайте воспоминание.'))+'💎　აღმოაჩინე უნიკალური პაემნის იდეები<br><br>🔥　მიიღე ფასდაკლებები პარტნიორებისგან<br><br>❤️　შეინახე ფავორიტი ადგილები<br><br>📅　დაგეგმე მომავალი პაემნები<br><br>✨　გაუზიარე გამოცდილება სხვა წყვილებს',
 title(tr('შეავსეთ პროფილი','Your profile','Ваш профиль'))+input('name','თქვენი სახელი','text',db.name)+input('couple','წყვილის სახელი','text',db.couple)+input('dob','დაბადების თარიღი','date',db.dob)][step]+
 `<div class="progress"><div style="width:${[35,68,100][step]}%"></div></div>`+(step===2?btn('წამო! 🚀','finishSetup()','cta primary'):link(step?'setup':'intro',step?tr('შემდეგ','Next','Далее'):tr('დაწყება','Start','Начать'),'cta'))+link('home','გამოტოვება','entry')+'</section>'
}
function finishSetup(){for(let el of document.querySelectorAll('.welcome input'))if(el.value.trim())db[el.name]=el.value.trim();save();go('home')}
function auth(){
 let reg=page==='register',forgot=page==='forgot-password',reset=page==='reset-password'
 return title(reg?'რეგისტრაცია':forgot?'დაგავიწყდა პაროლი?':reset?'პაროლის აღდგენა':'შესვლა','დემო · გამოიყენე მხოლოდ სატესტო მონაცემები.','წამო')+box(form((reg?input('name','სახელი'):'')+(reset?'':input('email','ელფოსტა','email'))+(forgot?'':input('pass','პაროლი','password'))+(reset?input('repeat','გაიმეორე პაროლი','password'):''),'auth','გაგრძელება')+entry(reg||forgot||reset?'login':'register','user',reg||forgot||reset?'შესვლა':'რეგისტრაცია')+entry('forgot-password','key-round','დაგავიწყდა პაროლი?'))
}
async function submitForm(type,obj){
 let [action,k]=type.split(':')
 if(action==='auth'){if(page==='reset-password'&&obj.pass!==obj.repeat)return toast('პაროლები არ ემთხვევა');return go(({register:'setup','forgot-password':'reset-password','reset-password':'login'})[page]||'home')}
 if(action==='filter'){if(obj.min&&obj.max&&+obj.min>+obj.max)return toast('Min > Max');Object.assign(filters,obj,{city:+obj.city,cat:+obj.cat});render(false);return}
 if(action==='ask')return askLocal(obj)
 if(action==='plan'){if(+k>=0)db.dates.splice(+k,1);filters.day=obj.when.slice(0,10);db.dates.push(obj);db.dates.sort((a,b)=>a.when.localeCompare(b.when));filters.done=0}
 if(action==='comment')(db.comments[k]??=[]).push(obj.text)
 if(action==='settings'){
 if(!obj.name.trim())return toast('სახელი')
 if(obj.avatar.size){try{db.avatar=await smallPhoto(obj.avatar,200)}catch{return toast('ფოტო ვერ გაიხსნა')}}
 delete obj.avatar
 Object.assign(db,obj)
 }
 if(action==='post'){
 let photo=''
 if(obj.photo.size){try{photo=await smallPhoto(obj.photo,850)}catch{return toast('ფოტო ვერ გაიხსნა')}}
 db.draft='';db.posts.push({visibility:obj.visibility,by:db.couple||db.name,id:+obj.id,text:obj.text,own:true,photo})
 }
 if(action==='couple'){db.couple=obj.couple;db.invite=obj.email}
 if(action==='business')db.application=obj
 if(action==='edit')Object.assign(db.posts[k],obj)
 if(action==='offer'){if(+k<0)db.offers.push(obj);else Object.assign(db.offers[k],obj)}

 sheet.close();save();render(false)
 if(action==='plan')toast('კალენდარში დაემატა')
 if(action==='business'||action==='couple')toast('მონახაზი შენახულია · არ გაგზავნილა')
}


function randomDate(){return chips('city',cities)+chips('out',['ყველა','გარეთ','შიგნით'])+title('შემირჩიე პაემანი','აირჩიე პრეფერენციები და მიიღე იდეალური პაემანი ფასდაკლებით')+['ბიუჯეტი','განწყობა','დრო'].map((label,i)=>`<h2 class="eyebrow">${label}</h2><div class="wrap">`+[['₾0–50','₾50–100','₾100–200','₾200+'],['❤️ რომანტიკა','🏔️ თავგადასავალი','🌿 მშვიდი','😄 სახალისო','🥂 ლუქსი','🏃 აქტიური','🍽️ საჭმელი','🌙 ღამე'],['1 საათი','2–3 საათი','ნახევარი დღე','სრული დღე']][i].map((x,j)=>btn(x,`filters.x${i}=filters.x${i}===${j}?undefined:${j};render(false)`,filters['x'+i]===j?'on':'')).join('')+'</div><br>').join('')+btn(icon('dices')+' შემირჩიე პაემანი','chooseDate()','cta')+'<div id="match"></div>'}
function chooseDate(){
 const {x0:b,x1:m,x2:t}=filters
 let arr=catalog.filter(d=>(!filters.city||d.city===cities[filters.city])&&advanced(d,{space:String(filters.out||'')})&&(t==null||minutes(d)<=[60,180,300,480][t])).filter(d=>b===undefined||d.price>=[0,50,100,200][b]&&d.price<=[50,100,200,Infinity][b])
 let score=d=>Number(d.category===['რომანტიკა','აქტივობა','ბუნება','გასართობი','რელაქსი','აქტივობა','საჭმელი','ღამის ცხოვრება'][m])+Number([['1 საათი'],['1.5 საათი','2 საათი','3 საათი'],['3 საათი'],['სრული დღე']][t]?.includes(d.time))+Math.random()
 if(arr.length>1)arr=arr.filter(d=>d.id!==db.lastPick)
 let d=arr.map(x=>[score(x),x]).sort((a,b)=>b[0]-a[0])[0]?.[1]
 if(d){db.lastPick=d.id;save()}
 $('#match').innerHTML=d?'<h2>საუკეთესო დამთხვევა</h2>'+hero(d)+line(d)+box(d.category+' · '+d.city+' · −₾'+(d.old-d.price))+btn(icon('share-2'),'id='+d.id+';shareDate()')+btn('კალენდარში დამატება','plan('+d.id+')')+btn('ფავორიტები',"toggle('saved',"+d.id+")")+btn(icon('repeat'),'chooseDate()'):box('ამ ბიუჯეტში შეთავაზება არ არის.');icons();translateUI($('#match'));$('#match').scrollIntoView({block:'center'})
}

function subscription(){return membership.page()+wallet()+db.redemptions.map(x=>entry('date/'+x.id,'check',catalog[x.id].title+' · ₾'+x.amount)).join('')}
function businessPanel(){return pic('wine','studioPhoto')+title(safe(db.application?.name||'ღვინის სახლი მარანი'),'მართეთ შეთავაზებები და ნახეთ შედეგები')+insights()+entry('for-business','pencil','ბიზნესის მონაცემების განახლება')+'<h2>ჩემი პაემნის გამოცდილებები</h2>'+btn('შეთავაზების დამატება','offerEditor()','primary')+offerList()+line(catalog[2])+line(catalog[3])}
function admin(){return moderation()+insights()+offerList()+ title('ადმინ პანელი','ლოკალური მონაცემები')+stats([[catalog.length,'იდეა'],[db.posts.length,'პოსტი'],[db.offers.length,'ახალი']])+chips('panel',['შეთავაზებები','პოსტები','განაცხადები'])+(filters.panel===1?db.posts.map((p,i)=>link('post/'+i,safe(p.text),'entry')).join(''):filters.panel===2?box(db.application?safe(db.application.name)+' · '+safe(db.application.address):'განაცხადები არ არის'):catalog.map(line).join(''))}
const pages={
 home:discover,settings:preferences,places:browse,search:browse,deals:browse,date:detail,feed,profile,calendar,admin,map:mapView,subscription,random:randomDate,assistant:planning,'ai-planner':planning,
 login:auth,register:auth,'forgot-password':auth,'reset-password':auth,
 onboarding:welcome,intro:welcome,setup:welcome,
 post:()=>backBtn()+post(id)+comments('p'+id),
 archive:()=>title('არქივი')+chips('section',['ჩემი პოსტები','შენახული'])+(db.posts.map((p,i)=>(filters.section?db.bookmarks.includes(i):p.own)?post(i):'').join('')||box('არქივი ცარიელია')),
 favorites:()=>title('ფავორიტები')+(db.saved.length?db.saved.map(i=>box(line(catalog[i])+btn(icon('trash-2')+' ამოღება',`toggle('saved',${i})`))).join(''):box('ჯერ არაფერი შეგინახავთ')+entry('deals','tag','შეთავაზებები')),
 couple:()=>coupleSpace()+title('წყვილის ანგარიში','საერთო პროფილი, ფოტოები და პარამეტრები')+box('<h2>წყვილის ანგარიშის შექმნა</h2><p>მოიწვიე პარტნიორი. პირადი ანგარიშები უცვლელი რჩება.</p>'+form(input('couple','ანგარიშის სახელი','text',db.couple)+input('email','პარტნიორის ელფოსტა','email',db.invite),'couple','მოწვევის მონახაზის შენახვა')),
 notifications:()=>title('შეტყობინებები')+box(entry('deals','tag','ახალი ფასდაკლებები')+entry('calendar','calendar','ჩემი პაემნები'))+btn(db.read?'წაკითხულია':'ყველას წაკითხვა',"pref('read',true)"),
 business:()=>pic(catalog[id].img,'photo')+title(catalog[id].venue,catalog[id].address)+entry('map/'+id,'map-pin','რუკაზე ნახვა')+grid(catalog.filter(d=>d.venue===catalog[id].venue)),
 'business-panel':businessPanel,
 'for-business':()=>title('ბიზნესისთვის','მოიზიდე ახალი წყვილები · დემო')+form(input('name','ბიზნესის სახელი','text',db.application?.name)+input('hours','09:00 – 21:00','text',db.application?.hours,false)+input('address','მისამართი','text',db.application?.address)+input('phone','ტელეფონი','tel',db.application?.phone)+input('details','აღწერა','text',db.application?.details),'business','მონახაზის შენახვა'),
 games:()=>title('თამაშები')+box(entry('games/snake','gamepad-2','Snake')+entry('games/marble','circle-dot','Marble')),
 'games/snake':gamePage,'games/marble':gamePage
}
function gamePage(){return title(page.endsWith('snake')?'Snake':'Marble')+'<small>'+tr('ისრები ან გასმა · შეაგროვე ოქროს ბურთები','Swipe or use arrows to collect golden dots','Собирайте золотые точки свайпами или стрелками')+'</small><small>← ↑ ↓ →　·　★ '+(db.scores[page]||0)+'</small>'+selectField('speed',['1×','1.5×','2×'])+'<p id="score">0</p><canvas width="320" height="320"></canvas><div class="game-controls">'+btn('დაწყება','startGame()','cta')+btn(icon('pause'),'pauseGame(this)')+`</div><div class="wrap" style="margin-top:10px;justify-content:center">${['left','up','down','right'].map((n,i)=>btn(icon('arrow-'+n),`moveGame(${i})`)).join('')}</div>`}
function render(reset=true){
 if(onlineCatalog)return liveWamo.render(reset)
 if(stopGame)stopGame()
 sheet.close()
 let [p,n]=location.hash.slice(1).split('/')
 page=p==='games'&&['snake','marble'].includes(n)?p+'/'+n:Object.hasOwn(pages,p)?p:'onboarding'
 id=/^\d+$/.test(n||'')?Number(n):0
 if(!(page==='post'?db.posts:catalog)[id])id=0
 const pos=[...document.querySelectorAll('.scroll')].map(e=>e.scrollLeft)
 if(reset){restoreRoute();gallery='';reply='';question='';seen.push(page)}
 document.documentElement.className=db.theme
 $('meta[name="theme-color"]').content=db.theme==='dark'?'#120f12':'#fff9f3'
 document.documentElement.lang=['ka','en','ru'][db.lang]
 let standalone=['onboarding','intro','setup'].includes(page)
 app.innerHTML=standalone?welcome():'<main data-page="'+page+'">'+head()+pages[page]()+'</main>'+navigation()
 enhance()
 if(page==='subscription')membership.mount(false)
 document.querySelectorAll('img[src="assets/logo.svg"]').forEach(el=>el.style.filter='hue-rotate('+(db.hue||0)+'deg)')
 icons()
 if($('canvas'))previewGame()
 document.querySelectorAll('button,a').forEach(el=>{if(!el.textContent.trim()&&!el.ariaLabel)el.ariaLabel=el.querySelector('svg')?.getAttribute('data-lucide')||'ფოტო'})
 if(reset)scrollTo(0,routeY);else document.querySelectorAll('.scroll').forEach((e,i)=>e.scrollLeft=pos[i]||0)
}
window.addEventListener('hashchange',()=>render())
sheet.addEventListener('click',e=>{if(e.target===sheet&&e.clientY<sheet.getBoundingClientRect().top)sheet.close()})
app.addEventListener('error',e=>{if(e.target.tagName==='IMG'&&!e.target.src.endsWith('logo.svg'))e.target.src='assets/logo.svg'},true)
if(onlineCatalog)liveWamo.start();else render()

sheet.addEventListener('close',()=>{if(!sheet.open)sheet.replaceChildren()})
