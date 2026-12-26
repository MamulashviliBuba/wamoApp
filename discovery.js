
const minutes=d=>parseFloat(d.time)*60||480
const outdoors=d=>['park','sea','mountains','boat','rooftop'].includes(d.img)
const money=n=>'₾'+n
function heart(d){
 return btn(icon('heart'),`toggle('saved',${d.id})`,'circle save '+(db.saved.includes(d.id)?'liked':''))
}
function featured(items){
 return `<div class="feature"><div class="rail" tabindex="0" onscroll="dots(this)">${items.map(d=>`<div class="slide">${link('date/'+d.id,pic(d.img)+badge(d)+`<small>${icon('map-pin')} ${d.address}　 ★ ${d.rating}</small><h1>${d.title}</h1><div class="cost"><b>₾${d.price}</b>　<del>₾${d.old}</del>　<span class="gold">−₾${d.old-d.price}</span></div>`,'hero')}${heart(d)}</div>`).join('')}</div><div class="dots" aria-hidden="true">${items.map((d,i)=>`<i class="${i?'':'current'}"></i>`).join('')}</div></div>`
}
function dots(el){[...el.nextElementSibling.children].forEach((x,i)=>x.classList.toggle('current',Math.round(el.scrollLeft/el.clientWidth)===i))}
function cityPicker(){modal('ქალაქი',cities.map((x,i)=>btn(x,`pref('city',${i})`,i===db.city?'on':'')).join(' '))}
function discover(){
 const h=new Date().getHours(),g=h<12?'დილა მშვიდობისა':h<18?'გამარჯობა':'საღამო მშვიდობისა'
 const list=catalog.filter(d=>!db.city||cities[db.city]===d.city)
 const picks=[...list].sort((a,b)=>Number(db.saved.some(i=>catalog[i].category===b.category))-Number(db.saved.some(i=>catalog[i].category===a.category))||b.rating-a.rating)
 const focus=[3,1,0,...list.map(d=>d.id).filter(i=>![3,1,0].includes(i))].map(i=>catalog[i]).filter(d=>list.includes(d)).slice(0,3)
 const next=db.dates.find(x=>new Date(x.when)>new Date())
 return `<div class="between greet"><div><small>${g}, ${safe(db.name)}</small><h1>სად წავიდეთ?</h1></div>${btn(icon('map-pin')+cities[db.city||0]+icon('chevron-down'),'cityPicker()')}</div>`+
 featured(focus)+`<div class="quick">${[['random','dices','სიურპრიზი'],['ai-planner','sparkles','დაგეგმე'],['deals','ticket-percent','აქციები'],['map','map','რუკა']].map(([r,i,t])=>link(r,icon(i)+t)).join('')}</div>`+
 (next?entry('calendar','calendar',safe(next.when.replace('T',' '))+' · '+catalog[next.id].title):'')+
 `<div class="between section"><h2>შენთვის</h2>${link('search','ყველა →','pink')}</div>`+grid(picks.length>1?picks.filter(d=>d!==focus[0]).slice(0,6):list)+
 entry('favorites','heart','ფავორიტები · '+db.saved.length)+entry('places','map-pin','ადგილები')+
 (db.recent.length?'<h2>ბოლოს ნანახი</h2>'+db.recent.slice(0,3).map(i=>line(catalog[i])).join(''):'')+
 '<h2>წყვილების გამოცდილება</h2>'+post(0)
}
function advanced(d,f){
 return (!f.max||d.price<=+f.max)&&(!f.min||d.price>=+f.min)&&(!f.off||d.off>=+f.off)&&(!f.rating||d.rating>=+f.rating)&&(!f.duration||minutes(d)<=+f.duration)&&(!f.space||outdoors(d)===(f.space==='1'))&&(!f.area||d.address===f.area)&&(!f.saved||db.saved.includes(d.id))
}
function selectField(key,items,val='',label=''){
 return `<label>${label}<select name="${key}">${items.map((x,i)=>`<option value="${i||''}" ${+val===i?'selected':''}>${safe(x)}</option>`).join('')}</select></label>`
}
function refine(){
 const f=filters
 modal('ფილტრები',form(selectField('city',cities,f.city)+selectField('cat',categories,f.cat)+selectField('space',['ყველა','გარეთ','შიგნით'],f.space)+
 `<select name="area"><option value="">უბანი</option>${[...new Set(catalog.map(d=>d.address))].map(x=>`<option ${x===f.area?'selected':''}>${x}</option>`).join('')}</select>`+
 [['min','მინ. ₾'],['max','მაქს. ₾'],['off','ფასდაკლება %'],['rating','რეიტინგი'],['duration','დრო (წთ)']].map(([k,l])=>input(k,l,'number',f[k],false).replace('min="0"','min="0" step="any"')).join('')+
 selectField('saved',['ყველა','ფავორიტები'],f.saved),'filter','ჩვენება')+btn('გასუფთავება','filters={};render(false)'))
}
function remember(q){if(q.trim()){db.queries=[q.trim(),...db.queries.filter(x=>x!==q.trim())].slice(0,6);save()}}
function searchTools(){
 const n=Object.entries(filters).filter(([k,v])=>v&&!['q','sort'].includes(k)).length
 return `<div class="between">${btn(icon('sliders-horizontal')+' ფილტრები · '+n,'refine()','on')}${btn('გასუფთავება','filters={};render(false)')}</div>`+
 (page==='search'?`<div class="scroll">${(db.queries.length?db.queries:['Terme','Jazz','Coffee']).map(x=>btn(safe(x),'filters.q=this.textContent;render(false)')).join('')}${db.queries.length?btn(icon('trash'),'pref("queries",[])'.replaceAll('"',"'")):''}</div>`:'')
}
function wallet(){
 return `<div class="wallet"><div class="between"><b>წამო　·　WAMO</b>${icon('crown')}</div><br><small>DEMO　 /　 WM 0024</small><b>${safe(db.name)}</b><br><br><small>დანაზოგი</small><strong>₾${savings()}</strong></div>`
}
function savings(){return db.redemptions.reduce((sum,x)=>sum+x.amount,0)}
function redeem(i){
 const d=catalog[i]
 modal('დემო · '+d.title,`<p>${d.venue} · −${d.off}%</p><del>₾${d.old}</del> → ₾${d.price}<h2>დანაზოგი · ₾${d.old-d.price}</h2><div class="center">${icon('qr-code')} DEMO QR</div><p>მხოლოდ დემო · გადახდა არ ხდება</p>`+btn('დადასტურება',`recordSaving(${i})`,'cta'))
}
function recordSaving(i){
 db.redemptions.unshift({id:i,amount:catalog[i].old-catalog[i].price,at:Date.now()})
 save();render(false);modal('✓ დანაზოგი',wallet()+link('subscription','ისტორია','cta'))
}
function fullPhoto(src){modal('ფოტო',`<img class="full" alt="${safe(catalog[id]?.title||'Wamo')}" src="${safe(src)}">`)}
function mapView(){
 return title('რუკა','სქემატური რუკა · მდებარეობები პირობითია')+field('ძებნა')+searchTools()+'<div id="results">'+pins()+'</div>'+entry('places','list','ადგილები')
}
function pins(){
 const list=catalog.filter(d=>advanced(d,filters)&&(!filters.city||cities[filters.city]===d.city)&&(!filters.cat||categories[filters.cat]===d.category)&&(!filters.q||[d.venue,d.address,d.title].join(' ').toLowerCase().includes(filters.q.toLowerCase())))
 if(!list.length)return box('შედეგი ვერ მოიძებნა')
 const current=list.find(d=>d.id===id)||list[0]
 const markers=list.slice(Math.floor(list.indexOf(current)/6)*6).slice(0,6)
 return `<div class="map">${markers.map((d,n)=>`<button class="${d===current?'active':'primary'}" style="left:${[39,6,66,23,68,10][n]}%;top:${[43,14,8,70,61,38][n]}%" onclick="id=${d.id};updateResults()">₾${d.price}</button>`).join('')}</div>`+line(current)+`<div class="scroll">${list.map(d=>btn(d.venue,`id=${d.id};updateResults()`,current===d?'on':'')).join('')}</div>`
}

