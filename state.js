
function loadDemo(){
 let data={}
 try{data=JSON.parse(localStorage.getItem('wamoDesign1'))||{}}catch{}
 const defaults={...structuredClone(demo),city:1,queries:[],recent:[],redemptions:[],plans:[],chat:[],scores:{}}
 const d={...defaults,...data,version:2}
 for(const [k,v] of Object.entries(defaults))if(Array.isArray(v)&&!Array.isArray(d[k]))d[k]=v
 d.posts=d.posts.filter(p=>p&&catalog[p.id]&&typeof p.by==='string')
 d.dates=d.dates.filter(x=>x&&catalog[x.id]&&typeof x.when==='string'&&Number.isFinite(Date.parse(x.when)))
 d.redemptions=d.redemptions.filter(x=>x&&catalog[x.id]&&Number.isFinite(x.amount))
 for(const k of ['scores','comments'])if(!d[k]||typeof d[k]!=='object')d[k]={}
 if(!d.posts.length)d.posts=structuredClone(demo.posts)
 for(const k of ['history','saved','recent'])d[k]=d[k].filter(i=>Number.isInteger(i)&&catalog[i])
 if(![0,1,2,3].includes(d.city))d.city=1
 d.lang=initialLanguage(data.lang)
 if(typeof d.name!=='string'||!d.name)d.name=demo.name
 if(!['dark','light'].includes(d.theme))d.theme='dark'
 return d
}
const routesCache=new Map()
let currentPath='',routeY=0,owner=''
history.scrollRestoration='manual'
function restoreRoute(){
 // Keep drill-down history only until the user starts a fresh section.
 if(tabs.some(([tab])=>tab===page)&&page!==owner)routesCache.clear()
 else if(currentPath)routesCache.set(currentPath,{filters,y:scrollY,owner})
 currentPath=location.hash
 const prior=routesCache.get(currentPath)
 filters=prior?.filters||{}
 routeY=prior?.y||0
 if(tabs.some(x=>x[0]===page))owner=page
 else if(prior?.owner)owner=prior.owner
 else if(['ai-planner','assistant','random','map','deals'].includes(page))owner='search'
 else if(['settings','archive','couple','subscription','favorites','games','admin','business-panel'].includes(page))owner='profile'
 else if(!owner)owner='home'
}
document.addEventListener('click',e=>{
 const el=e.target.closest('nav a')
 if(!el||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
 e.preventDefault()
 routesCache.clear()
 currentPath=''
 if(location.hash===el.hash)render()
 else location.hash=el.hash
})
sheetSwipe()
function sheetSwipe(){
 let start
 document.addEventListener('touchstart',e=>{start=e.touches[0]},{passive:true})
 document.addEventListener('touchend',e=>{
 if(!start)return
 const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY
 if(dx<-70&&Math.abs(dy)<50&&e.target.closest('aside,.drawer-panel'))toggleMenu(false)
 if(dy>100&&e.target.closest('dialog h2'))sheet.close()
 },{passive:true})
}
function preferences(){
 return title('პარამეტრები')+box(btn('პროფილის პარამეტრები','settings()')+entry('notifications','bell','შეტყობინებები')+entry('subscription','crown','ჩემი გამოწერა'))+box(languages()+themes())+btn('ქალაქი','cityPicker()')+btn('დემოს გასუფთავება','resetDemo()')
}
function resetDemo(){
 if(preview.has('preview'))return toast('Preview')
 if(!confirm(localText('დემოს გასუფთავება')+'?'))return
 try{localStorage.removeItem('wamoDesign1');location.reload()}catch{toast('მეხსიერება სავსეა')}
}
function achievements(){
 return '<h2>მიღწევები</h2>'+box([['heart','First date',db.history.length,1],['compass','Explorer',new Set(db.history).size,8],['coffee','Coffee',db.history.filter(i=>catalog[i].img==='coffee').length,3],['coins','Smart saver',savings(),100],['camera','Memories',db.posts.filter(p=>p.own).length,5]].map(([i,t,n,max])=>`<div class="row ${n>=max?'pink':''}">${icon(i)}<b class="grow">${t}</b>${Math.min(max,n)} / ${max}${icon(n>=max?'check':'lock')}</div><progress value="${n}" max="${max}"></progress>`).join(''))
}
function enhance(){
 if(page.startsWith('games/'))owner='profile'
 translateUI(app);markResults()
 for(const el of document.querySelectorAll('select:not([aria-label])'))el.ariaLabel=el.name
 for(const img of document.querySelectorAll('.hero img'))img.alt=img.parentElement.querySelector('h1')?.textContent||'Wamo'
 const coverBox=$('.cover')
 if(coverBox)coverBox.ontouchend=e=>{
 const n=db.posts.filter(p=>+p.id===id&&p.photo).length+1
 const dx=e.changedTouches[0].clientX-touchX
 if(n>1&&Math.abs(dx)>55){filters.photo=((filters.photo||0)+(dx>0?-1:1)+n)%n;render(false)}
 }
 for(const a of document.querySelectorAll('a:has(.photo)')){
 let pending
 a.onclick=e=>{
 if(!e.detail)return
 e.preventDefault()
 const i=+a.hash.split('/')[1]
 if(pending){clearTimeout(pending);pending=null;if(!db.likes.includes(i))toggle('likes',i);toast('♥')}
 else pending=setTimeout(()=>{pending=null;if(a.isConnected)go('post/'+i)},260)
 }
 }
 const cover=$('.cover img')
 if(cover)cover.onclick=()=>fullPhoto(cover.src)
 const rail=$('.rail')
 if(rail){rail.scrollLeft=(filters.slide||0)*rail.clientWidth;rail.onscroll=()=>{dots(rail);filters.slide=Math.round(rail.scrollLeft/rail.clientWidth)}}
 document.querySelectorAll('.card img,.photo').forEach(img=>{img.loading='lazy';img.alt=img.parentElement.querySelector('b')?.textContent||'Wamo'})
 document.querySelectorAll('nav a').forEach(a=>{a.classList.toggle('on',a.hash==='#'+owner);if(a.classList.contains('on'))a.setAttribute('aria-current','page')})
 document.querySelectorAll('.save').forEach(a=>{a.ariaLabel=localText('ფავორიტები');a.setAttribute('aria-pressed',a.classList.contains('liked'))})
}


let touchX=0
document.addEventListener('touchstart',e=>touchX=e.touches[0].clientX,{passive:true})
function markResults(){
 const q=filters.q?.trim().toLowerCase()
 if(!q)return
 for(const el of document.querySelectorAll('#results article b,#results article small')){
 const str=el.textContent,i=str.toLowerCase().indexOf(q)
 if(i<0)continue
 const mark=document.createElement('mark')
 mark.textContent=str.slice(i,i+q.length)
 el.replaceChildren(str.slice(0,i),mark,str.slice(i+q.length))
 }
}
