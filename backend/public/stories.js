const stories=(()=>{
 const labels={private:'მხოლოდ მე',pair:'მე და ჩემი პარტნიორი',public:'ყველა წევრი'}
 const states={pending:'განიხილება',approved:'დამტკიცდა',declined:'უარყოფილია'}
 const stamp=x=>new Date(x).toLocaleDateString('en-GB',{timeZone:'Asia/Tbilisi'})
 async function call(path,body,method=body?'POST':'GET'){
  const res=await fetch('/api/'+path,{method,headers:body?{'X-Wamo':'1','Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined})
  if(!res.ok){
   const error=new Error('Story request failed')
   error.status=res.status
   if(res.status===404)error.missingRoute=(await res.json().catch(()=>null))?.message?.startsWith('Route ')
   throw error
  }
  return res.json()
 }
 // Older local servers serve the latest UI but lack the bookmark routes.
 const pendingKey=viewer=>'wamo:pending-story-saves:'+viewer
 function pending(viewer){
  try{
   const ids=JSON.parse(localStorage.getItem(pendingKey(viewer))||'[]')
   return Array.isArray(ids)?ids.filter(id=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id)):[]
  }catch{return []}
 }
 function remember(viewer,id,active){
  const ids=new Set(pending(viewer))
  if(active)ids.add(id);else ids.delete(id)
  if(ids.size)localStorage.setItem(pendingKey(viewer),JSON.stringify([...ids]))
  else localStorage.removeItem(pendingKey(viewer))
 }
 async function bookmark(id,active,viewer){
  if(!viewer||viewer!==accounts.viewer)throw Error()
  try{
   const result=await call('stories/'+id+'/save',{active,viewer})
   if(result.active!==active)throw Error()
   if(pending(viewer).includes(id))remember(viewer,id,false)
   return true
  }catch(error){
   if(!error.missingRoute)throw error
   remember(viewer,id,active)
   return false
  }
 }
 async function feedPage(url,body,view,offset,query){
  const viewer=accounts.viewer
  let list=await call(url,body)
  const legacy=list.some(p=>typeof p.saved!=='boolean')
  if(!legacy&&viewer&&pending(viewer).length){
   for(const key of pending(viewer)){
    try{if(!await bookmark(key,true,viewer))break}
    catch(e){if(e.status===404&&!e.missingRoute)remember(viewer,key,false);else throw e}
   }
   if(!pending(viewer).length)list=await call(url,body)
  }
  if(view==='following'){
   // Never render an unfiltered public feed when an older API ignores this view.
   return list.filter(post=>post.following===true&&!post.mine&&post.audience==='public')
  }
  // Older preview servers don't rank by likes. Sort all matching pages before slicing.
  if(view==='popular'&&list.length&&!Object.hasOwn(list[0],'top_reply')){
   const batch=start=>call('stories?view=popular&offset='+start+'&q='+encodeURIComponent(query))
   const posts=new Map()
   let chunk=offset?await batch(0):list
   while(chunk.length&&viewer===accounts.viewer){
    const before=posts.size
    for(const post of chunk)posts.set(post.id,post)
    if(chunk.length<13||posts.size===before)break
    chunk=await batch(posts.size)
   }
   return [...posts.values()].sort((a,b)=>b.likes-a.likes||Date.parse(b.created)-Date.parse(a.created)||a.id.localeCompare(b.id)).slice(offset,offset+13)
  }
  if(view!=='saved')return list
  if(!legacy&&!pending(viewer).length)return list.filter(post=>post.saved===true)
  // A legacy server ignores view=saved. Fetch only the viewer's selected public posts.
  const matches=[]
  for(const key of pending(viewer).reverse()){
   if(viewer!==accounts.viewer)return []
   try{
    const post=await call('stories/'+key)
    if(post.audience==='public'&&post.body.toLowerCase().includes(query.toLowerCase()))matches.push(post)
    if(matches.length>=offset+13)break
   }catch(e){if(e.status!==404)throw e}
  }
  return matches.slice(offset,offset+13)
 }
 function filmCreator(){
  const frames=['coffee','rooftop','mountains','concert','sea','dinner'].map(key=>'<img src="/assets/'+key+'.jpg" alt="">').join('')
  return '<button type="button" class="film-creator" onclick="stories.compose()">'+
   '<span class="film-gate" aria-hidden="true"><span class="film-track">'+frames+frames+'</span></span>'+
   '<span class="film-create">'+icon('camera')+'<span>'+tr('შექმენი','Create','Создать')+'</span></span></button>'
 }
 const views=[['all','layers','ყველა'],['popular','flame','პოპულარული'],['new','clock','ახალი'],['nearby','map-pin','ჩემთან ახლოს'],['following','users','გამოწერილები'],['saved','bookmark','შენახული']]
 function storySearch(){return '<div class="search">'+icon('search')+'<input type="search" placeholder="მოძებნე ამბავი" aria-label="მოძებნე ამბავი" maxlength="150" id="story-query"></div>'}
 function feedFilters(){
  const options=couples.linked||filters.storyView==='pair'?[...views,['pair','heart',tr('წყვილი','Couple','Пара')]]:views
  const selected=options.find(v=>v[0]===filters.storyView)||options[0]
  return `<details class="fold feed-filters"><summary>${icon('sliders-horizontal')}<span class="filter-title"><b>ფილტრები</b><small>${selected[2]}</small></span></summary>
   <div class="filter-content" role="group" aria-label="ფილტრები">${storySearch()}${options.map(([key,symbol,label])=>
    (key==='pair'?'<div class="pair-divider" aria-hidden="true"></div>':'')+
    `<button type="button" data-view="${key}" aria-pressed="${selected[0]===key}">${icon(symbol)}${label}</button>`).join('')}<button class="story-reset" type="button" onclick="liveWamo.clear()">${icon('rotate-ccw')} ${tr('გასუფთავება','Reset','Сбросить')}</button></div></details>`
 }
 function pageBody(){
  if(page==='suggest')return ''+
   '<form id="suggestion">'+box('<h2>'+icon('store')+' ადგილის ინფორმაცია</h2>'+input('name','ადგილის სახელი')+input('address','ქალაქი და მისამართი')+input('contact','ბიზნესის საკონტაქტო ინფორმაცია'))+box('<h2>ფოტო</h2><p>ატვირთე ადგილის ან ბიზნესის ფოტო.</p>'+upload())+'<button class="cta">გაგზავნა</button></form>'+'<h2>ჩემი განაცხადები</h2><div id="stories"></div>'
  if(page==='archive')return '<small class="archive-notice"><svg aria-hidden="true" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor"/><path d="M8 4.5V8.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="11.4" r=".85" fill="currentColor"/></svg>წაშლილი პოსტები ინახება 30 დღე</small>'+storySearch().replaceAll('მოძებნე ამბავი','მოძებნე არქივში')+'<div id="stories" aria-live="polite">იტვირთება…</div>'
  const single=page==='post'
  return (single?'':('<div class="intro between"><div><small class="kicker">საზოგადოება</small><h1>ლენტა</h1><p>ისტორიები და მოგონებები</p></div>'+filmCreator()+'</div>')+
   (page==='community'?'<div class="feed-divider"></div>'+feedFilters()+'<div class="feed-divider"></div>':storySearch()))+
   '<div id="stories" aria-live="polite">იტვირთება…</div>'
 }
 function remove(kind,key){
  return btn(icon('trash-2')+' წაშლა',"stories.remove('"+kind+"/"+key+"')")
 }
 const ageUnits={second:'წამის',minute:'წუთის',hour:'საათის',day:'დღის',week:'კვირის',month:'თვის',year:'წლის'}
 const relativeFormats=[null,...['en','ru'].map(locale=>new Intl.RelativeTimeFormat(locale,{style:'short',numeric:'always'}))]
 function elapsed(created,now){
  const start=new Date(created),seconds=Math.max(0,Math.floor((now-start)/1000))
  const ago=(value,unit)=>db.lang===0?Math.floor(value)+' '+ageUnits[unit]+' წინ':relativeFormats[db.lang].format(-Math.floor(value),unit)
  if(seconds<60)return ago(seconds,'second')
  if(seconds<3600)return ago(seconds/60,'minute')
  if(seconds<86400)return ago(seconds/3600,'hour')
  const days=Math.floor(seconds/86400)
  if(days<7)return ago(days,'day')
  let months=(now.getFullYear()-start.getFullYear())*12+now.getMonth()-start.getMonth()
  const anniversary=new Date(start)
  anniversary.setDate(1)
  anniversary.setMonth(start.getMonth()+months)
  anniversary.setDate(Math.min(start.getDate(),new Date(now.getFullYear(),now.getMonth()+1,0).getDate()))
  if(anniversary>now)months--
  if(months<1)return ago(days/7,'week')
  return months<12?ago(months,'month'):ago(months/12,'year')
 }
 let clockTimer
 function tick(){
  clearTimeout(clockTimer)
  clockTimer=null
  if(document.hidden)return
  const times=document.querySelectorAll('time.story-age'),now=new Date()
  let delay=60000
  for(const el of times){
   const label=elapsed(el.dateTime,now)
   if(el.textContent!==label)el.textContent=label
   const age=Math.max(0,now-Date.parse(el.dateTime)),unit=age<60000?1000:60000
   delay=Math.min(delay,unit-age%unit)
  }
  if(times.length)clockTimer=setTimeout(tick,delay+10)
 }
 document.addEventListener('visibilitychange',tick)
 const previewSeed=Math.random()
 function previewCount(post){
  const score=post.likes+post.comments*2
  const variation=(previewSeed+parseInt(post.id.slice(0,6),16)/0x1000000)%1
  return score>=24||(score>8&&variation<(score-8)/16)?4:3
 }
 function commentFace(reply,content){
  if(!reply.name||reply.mine)return '<span class="comment-face">'+content+'</span>'
  return `<button type="button" class="comment-face" aria-label="პროფილის ნახვა · ${safe(reply.name)}" onclick="stories.replyProfile('${reply.id}')">${content}</button>`
 }
 function commentPreview(replies,count,key){
  return (replies||[]).slice(0,count).map(reply=>{
   const fallback=reply.name?safe(Array.from(reply.name)[0]):icon('user')
   const photo=reply.photo?`<img loading="lazy" alt="" src="/api/replies/${reply.id}/avatar" onerror="this.remove()">`:''
   return `<div class="comment-line">${commentFace(reply,fallback+photo)}<a href="#post/${key}" class="comment-copy">${safe(reply.body)}</a>${reply.likes?'<small>'+icon('heart')+reply.likes+'</small>':''}</div>`
  }).join('')
 }
 const portraitObserver=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
   if(!isIntersecting)continue
   portraitObserver.unobserve(target)
   call('stories/'+target.dataset.portrait).then(post=>{
    if(!target.isConnected||!post.author_photo)return
    const img=new Image()
    img.alt='';img.src=post.author_photo;target.append(img)
   }).catch(()=>{})
  }
 },{rootMargin:'150px'})
 function previewComments(root){
  // Older API versions include public portraits only in story details.
  for(const el of root.querySelectorAll('[data-portrait]'))portraitObserver.observe(el)
  // Older local APIs return comments only on the details endpoint.
  for(const el of root.querySelectorAll('[data-preview-story]')){
   const key=el.dataset.previewStory
   el.removeAttribute('data-preview-story')
   call('stories/'+key).then(post=>{
    if(!el.isConnected)return
    el.innerHTML=commentPreview(post.replies,previewCount(post),key)
    if(el.innerHTML){el.hidden=false;icons()}
   }).catch(()=>{})
  }
 }
 function archivedCard(p){
  const deadline=stamp(p.expires_at)+' · '+new Date(p.expires_at).toLocaleTimeString('en-GB',{timeZone:'Asia/Tbilisi',hour:'2-digit',minute:'2-digit'})
  return box(`<div class="archive-status">${icon('trash-2')} წაშლილია</div>
   <div class="archive-content">${p.photo?'<img loading="lazy" src="/api/stories/'+p.id+'/photo" alt="">':''}
    <div><small>${stamp(p.created)} ${safe(p.venue_name||'')}</small><p>${safe(p.body)}</p></div>
   </div>
   <small>სამუდამოდ წაიშლება · ${safe(deadline)}</small>
   <div class="archive-buttons"><button data-restore="${p.id}">${icon('rotate-ccw')} აღდგენა</button>
   <button data-erase="${p.id}">სამუდამოდ წაშლა</button></div>`,'archived-post')
 }
 function card(p,single=false){
  if(p.expires_at)return archivedCard(p)
  const saved=p.saved===true||pending(accounts.viewer).includes(p.id)
  const author=(p.mine?db.name:p.audience==='pair'?'პარტნიორი':p.author_name)?.trim()||'წამოს წევრი'
  const initials=author.split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('').toUpperCase()
  const avatar=p.mine?(accounts.hasPhoto?'/api/avatar':''):p.author_has_photo?'/api/stories/'+p.id+'/avatar':p.author_photo
  const portrait=avatar?`<img loading="lazy" src="${safe(avatar)}" alt="" onerror="this.remove()">`:''
  const lookup=!p.mine&&!single&&p.author_name&&p.author_has_photo===undefined?` data-portrait="${p.id}"`:''
  const created=new Date(p.created)
  const time='<time class="story-age" datetime="'+created.toISOString()+'" title="'+stamp(p.created)+'">'+elapsed(created,new Date())+'</time>'
  clearTimeout(clockTimer)
  clockTimer=setTimeout(tick,0)
  const venue=p.venue_id?link('business/'+p.venue_id,icon('map-pin')+'<span>'+safe(p.venue_name)+'</span>','story-venue'):''
  const photo=p.photo?'<img class="story-photo" loading="lazy" src="/api/stories/'+p.id+'/photo" alt="მოგონება">':''
  const caption='<p class="live-description">'+safe(p.body)+'</p>'
  const body=(photo?'<div class="story-frame">'+(single?'<button class="open-shot" aria-label="ფოტოს გადიდება">'+photo+'</button>':link('post/'+p.id,photo,'story-picture'))+venue+'</div>':'')+
   (single?caption:link('post/'+p.id,caption,'story-caption'))+(!photo?venue:'')
  return box(`<div class="story-person"><span class="story-avatar"${lookup}>${safe(initials)}${portrait}</span><div><b>${safe(author)}</b><small>${stamp(p.created)}${p.audience==='public'&&!p.mine?'':' · '+labels[p.audience]}</small></div>
    <div class="story-meta">${icon('clock-3')}${time}</div>
    ${!p.mine&&p.audience==='public'?`<button type="button" class="story-author-open" aria-label="პროფილის ნახვა · ${safe(author)}" onclick="stories.authorPreview('${p.id}')"></button>`:''}</div>
   ${body}
   ${!single&&p.comments>0?`<div class="top-comment" ${p.preview_replies?.length?'':'hidden data-preview-story="'+p.id+'"'}>${commentPreview(p.preview_replies,previewCount(p),p.id)}</div>`:''}
   <div class="story-actions"><button aria-label="მოწონება" aria-pressed="${p.liked}" class="${p.liked?'liked':''}" onclick="stories.react(this,'${p.id}')">${icon('heart')}<span>${p.likes}</span></button>
   ${single?'<button class="focus-reply" aria-label="კომენტარის დაწერა">'+icon('message-circle')+p.comments+'</button>':link('post/'+p.id,icon('message-circle')+' '+p.comments+' კომენტარი')}${p.audience==='public'?`<button class="story-save" aria-label="${saved?'შენახულიდან ამოღება':'შენახვა'}" aria-pressed="${saved}" onclick="stories.toggle(this,'${p.id}','save')">${icon('bookmark')}</button>`:''}</div>`,'story-box post-card')
 }
 function replyRow(c){
  const name=(c.mine?db.name:c.name)|| (c.author?'ავტორი':'წამოს წევრი')
  const src=c.mine&&accounts.hasPhoto?'/api/avatar':c.photo?'/api/replies/'+c.id+'/avatar':''
  return `<article class="thread-row">
   ${commentFace(c,safe(Array.from(name)[0])+(src?'<img loading="lazy" alt="" src="'+src+'" onerror="this.remove()">':''))}
   <div class="reply-byline"><strong>${safe(name)}</strong>${c.author&&name!=='ავტორი'?'<small>ავტორი</small>':''}</div>
   <div class="reply-content"><p>${safe(c.body)}</p><div class="reply-meta"><time class="story-age" datetime="${new Date(c.created).toISOString()}">${elapsed(c.created,new Date())}</time>${c.mine?remove('replies',c.id):''}</div>
   </div>
   ${typeof c.likes==='number'?`<button class="reply-love" aria-label="კომენტარის მოწონება" aria-pressed="${!!c.liked}" onclick="stories.likeReply(this,'${c.id}')">${icon('heart')}<span>${c.likes}</span></button>`:''}
  </article>`
 }
 function thread(p){
  const empty='<div class="empty-thread">'+icon('message-circle')+'დაწერე პირველი კომენტარი</div>'
  return card(p,true)+`<section class="discussion">
   <h2>კომენტარები <span>${p.comments}</span></h2>
   ${p.replies.map(replyRow).join('')||empty}</section>
   <form id="reply-form"><span class="comment-face">${accounts.hasPhoto?'<img alt="" src="/api/avatar">':icon('user')}</span>
   <textarea rows="1" required maxlength="500" name="body" aria-label="დაწერე კომენტარი" placeholder="დაწერე კომენტარი…"></textarea>
   <button type="submit" aria-label="გაგზავნა">${icon('arrow-up')}</button></form>
   ${p.photo?'<dialog class="full-shot"><button aria-label="დახურვა">'+icon('x')+'</button><img alt="მოგონება" src="/api/stories/'+p.id+'/photo"></dialog>':''}`
 }
 async function preview(target,q=''){
  try{
   const list=await call('stories?q='+encodeURIComponent(q))
   if(page==='home'&&target.isConnected){target.innerHTML=list.length?list.slice(0,2).map(p=>card(p)).join(''):link('community','გააზიარე პირველი მოგონება','entry');previewComments(target);icons();return}
   if(target.isConnected)target.innerHTML=list.length?'<h2>ჩვენი ამბები</h2>'+list.slice(0,3).map(p=>link('post/'+p.id,safe(p.body.slice(0,100)),'entry')).join(''):''
  }catch{target.textContent=''}
 }
 function submit(form,fn){
  form.onsubmit=async e=>{
   e.preventDefault()
   const b=form.querySelector('button[type=submit],button.cta')
   b.disabled=true
   try{await fn(Object.fromEntries(new FormData(form)))}catch{toast('ვერ შეინახა. შეამოწმე მონაცემები და სცადე ხელახლა.')}finally{b.disabled=false}
  }
 }
 async function mount(){
  const root=$('#stories')
  if(!root)return
  try{
   if(page==='business-panel'){
    const rows=await call('suggestions')
    root.innerHTML='<div class="biz-totals">'+[['ყველა',rows.length],...Object.entries(states).map(([k,t])=>[t,rows.filter(r=>r.status===k).length])].map(([t,n])=>box('<b>'+n+'</b><small>'+t+'</small>')).join('')+'</div><h2>ბოლო განაცხადები</h2>'+rows.map(r=>box('<b>'+safe(r.name)+'</b><p>'+states[r.status]+'</p>')).join('')
   }else if(page==='suggest'){
    const getPhoto=attach($('#suggestion'))
    submit($('#suggestion'),async data=>{await call('suggestions',{...data,photo:getPhoto()});liveWamo.render(false)})
    root.innerHTML=(await call('suggestions')).map(x=>box(safe(x.name)+' · '+states[x.status])).join('')||'განაცხადები ჯერ არ გაქვს.'
   }else if(page==='post'){
    const key=id
    const p=await call('stories/'+encodeURIComponent(key))
    if(!root.isConnected)return
    root.innerHTML=thread(p)
    const heading=$('.detail-heading')
    heading.querySelector('.post-owner-actions')?.remove()
    if(p.mine)heading.insertAdjacentHTML('beforeend','<div class="post-owner-actions">'+remove('stories',p.id)+'</div>')
    const frame=root.querySelector('.story-frame')
    if(frame){
     frame.after(root.querySelector('.story-actions'))
     const dialog=root.querySelector('dialog')
     frame.querySelector('button').onclick=()=>dialog.showModal()
     dialog.onclick=()=>dialog.close()
    }
    const field=root.querySelector('textarea')
    root.querySelector('.focus-reply').onclick=()=>{root.querySelector('.discussion').scrollIntoView({block:'start'});field.focus({preventScroll:true})}
    field.oninput=()=>{field.style.height='auto';field.style.height=field.scrollHeight+'px'}
    submit($('#reply-form'),async data=>{await call('stories/'+p.id+'/reply',data);mount()})
   }else{
    const feed=page==='community'
    const search=$('#story-query')
    search.value=filters.storyQuery||''
    let seq=0,timer,nearIds
    const panel=$('.feed-filters')
    if(panel)panel.onclick=e=>{
     const button=e.target.closest('button[data-view]')
     if(!button)return
     filters.storyView=button.dataset.view;liveWamo.rememberFilters()
     for(const el of panel.querySelectorAll('[data-view]'))el.ariaPressed=String(el===button)
     panel.querySelector('small').textContent=button.textContent
     panel.open=false
     panel.querySelector('summary').focus({preventScroll:true})
     clearTimeout(timer);nearIds=null;load()
    }
    async function load(offset=0){
     const n=++seq
     try{
      const view=feed?(filters.storyView||'all'):page==='archive'?'archive':'pair'
      if(feed&&!offset)root.textContent='იტვირთება…'
      if(view==='nearby'&&!nearIds){
       root.textContent='მდებარეობის განსაზღვრა…'
       try{
        const pos=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{timeout:12000,maximumAge:60000}))
        if(n!==seq||!root.isConnected)return
        nearIds=liveWamo.nearbyStoryVenues(pos.coords)
       }catch{
        if(n!==seq||!root.isConnected)return
        root.innerHTML='<div class="nothing">ახლომდებარე ამბების სანახავად დაუშვი მდებარეობაზე წვდომა.<button>ხელახლა ცდა</button></div>'
        root.querySelector('button').onclick=()=>load()
        return
       }
      }
      const url='stories'+(view==='nearby'?'/nearby':'')+'?view='+view+'&offset='+offset+'&q='+encodeURIComponent(search.value)
      const list=view==='archive'?(await call(url)).filter(p=>p.mine):await feedPage(url,view==='nearby'?{venues:nearIds}:undefined,view,offset,search.value)
      if(n!==seq||!root.isConnected)return
      if(!offset)root.innerHTML=''
      root.querySelector('.story-more')?.remove()
      root.insertAdjacentHTML('beforeend',list.slice(0,12).map(p=>card(p)).join('')||(!offset?'<section class="nothing"><span>'+icon('archive')+'</span><b>'+(page==='archive'?(search.value.trim()?'არქივში პოსტი ვერ მოიძებნა':'არქივი ცარიელია'):view==='nearby'?'10 კმ-ის რადიუსში ამბები ვერ მოიძებნა':view==='saved'?'შენახული ამბები არ გაქვს':view==='following'?(search.value.trim()?'გამოწერილი ავტორების ამბები ვერ მოიძებნა':'აქ გამოჩნდება იმ ავტორების ამბები, რომლებსაც გამოიწერ'):'ამბები ვერ მოიძებნა')+'</b></section>':''))
      previewComments(root)
      if(list.length>12){
       root.insertAdjacentHTML('beforeend','<button class="story-more">მეტის ნახვა</button>')
       root.querySelector('.story-more').onclick=()=>load(offset+12)
      }
      icons()
     }catch{if(n===seq)root.textContent='ამბები ვერ ჩაიტვირთა.'}
    }
    if(page==='archive')root.onclick=async e=>{
     const button=e.target.closest('[data-restore],[data-erase]')
     if(!button)return
     const {restore,erase}=button.dataset
     if(!confirm(restore?'აღვადგინოთ პოსტი თავდაპირველი ხილვადობით?':'სამუდამოდ წავშალოთ პოსტი? მისი აღდგენა შეუძლებელი იქნება.'))return
     const actions=button.parentElement.querySelectorAll('button')
     actions.forEach(b=>b.disabled=true)
     try{
      await call('stories/'+(restore||erase)+(restore?'/restore':'/permanent'),{},restore?'POST':'DELETE')
      toast(restore?'პოსტი აღდგენილია':'პოსტი სამუდამოდ წაიშალა')
      if(root.isConnected)await load()
     }catch{toast('ცვლილება ვერ შესრულდა');actions.forEach(b=>b.disabled=false)}
    }
    search.oninput=()=>{filters.storyQuery=search.value;liveWamo.rememberFilters();seq++;clearTimeout(timer);timer=setTimeout(()=>load(),300)}
    await load()
   }
   icons()
  }catch{root.textContent='ჩანაწერი მიუწვდომელია.'}
 }
 function compose(){
  modal('ახალი მოგონება',`<form id="new-story">
   <textarea required maxlength="1500" name="body" placeholder="როგორ ჩაიარა პაემანმა?"></textarea>
   ${upload()}
   <label>ადგილი (არასავალდებულო)<select name="venue_id"><option value="">ადგილის გარეშე</option>${liveWamo.storyVenues().map(v=>`<option value="${v.id}">${safe(v.name)}</option>`).join('')}</select></label>
   <label>ვის შეუძლია ნახვა?<select name="audience"><option value="private">მხოლოდ მე</option>${couples.linked?'<option value="pair">მე და ჩემი პარტნიორი</option>':''}<option value="public">ყველა წევრი</option></select></label>
   <button class="cta">შენახვა</button></form>`)
  const form=$('#new-story'),getPhoto=attach(form)
  submit(form,async data=>{
   if(data.audience==='public'&&!confirm('ამბავი და ფოტო გამოჩნდება ყველა წევრთან. გამოვაქვეყნოთ?'))return
   const p=await call('stories',{...data,photo:getPhoto()})
   go('post/'+p.id)
  })
 }
 function upload(){
  return `<label class="story-upload">${icon('camera')} ფოტოს არჩევა<input hidden type="file" accept="image/jpeg,image/webp,image/png"></label>
  <img class="story-photo" hidden alt="ფოტოს გადახედვა"><button hidden type="button" class="drop-photo">ფოტოს წაშლა</button>`
 }
 function attach(form){
  const file=form.querySelector('[type=file]'),img=form.querySelector('img'),b=form.querySelector('.cta'),drop=form.querySelector('.drop-photo')
  let photo
  drop.onclick=()=>{photo=null;file.value="";img.hidden=drop.hidden=true}
  file.onchange=async()=>{
   photo=null;img.hidden=drop.hidden=true
   if(!file.files.length)return
   b.disabled=true;file.disabled=true
   try{
    const bitmap=await createImageBitmap(file.files[0])
    const c=document.createElement('canvas'),scale=Math.min(1,1080/Math.max(bitmap.width,bitmap.height))
    c.width=bitmap.width*scale;c.height=bitmap.height*scale
    c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close()
    img.src=c.toDataURL('image/jpeg',.76)
    if(img.src.length>790000)throw Error()
    photo=img.src.split(',')[1];img.hidden=drop.hidden=false
   }catch{toast('აირჩიე სხვა ფოტო.')}finally{b.disabled=false;file.disabled=false}
  }
  return ()=>photo
 }
 async function advice(){
  const target=$('#advice')
  try{
   if(!(await call('advice')).enabled||!target.isConnected)return
   let messages=[]
   target.innerHTML=box('<h2>AI ასისტენტი</h2><div class="dialogue"></div><form><textarea maxlength="2000" required placeholder="როგორ წარმოგიდგენია შენი საღამო?"></textarea><label class="story-upload"><input required type="checkbox">თანახმა ვარ, რომ საუბარი პასუხის მისაღებად გადაეცეს AI სერვისს.</label><button class="cta">გაგზავნა</button></form><button type="button">ახალი საუბარი</button>')
   const form=target.querySelector('form'),input=form.querySelector('textarea'),log=target.querySelector('.dialogue'),reset=target.querySelector('[type=button]')
   reset.onclick=()=>{messages=[];log.replaceChildren();form.reset()}
   form.onsubmit=async e=>{
    e.preventDefault()
    const next=[...messages.slice(-18),{role:'user',content:input.value.trim()}]
    reset.disabled=form.querySelector('button').disabled=true
    const wait=document.createElement('p');wait.textContent='პასუხი მზადდება…';log.append(wait)
    try{
     const {answer}=await call('advice',{consent:true,messages:next})
     messages=[...next,{role:'assistant',content:answer}]
     log.innerHTML=messages.map(m=>'<p class="live-description"><b>'+(m.role==='user'?'მე':'წამო')+'</b><br>'+safe(m.content)+'</p>').join('')
     input.value=''
    }catch{wait.textContent='პასუხი ვერ მივიღეთ. სცადე მოგვიანებით.'}
    finally{reset.disabled=form.querySelector('button').disabled=false}
   }
  }catch{}
 }
 async function authorPreview(key){
  modal('პროფილი','<div class="story-profile">იტვირთება…</div>')
  const target=sheet.querySelector('.story-profile')
  try{
   const post=await call('stories/'+key)
   if(!target.isConnected||!sheet.open)return
   if(post.mine||post.audience!=='public')throw Error()
   const name=post.author_name||'წამოს წევრი'
   const face=post.author_photo?`<img src="${safe(post.author_photo)}" alt="">`:safe(Array.from(name)[0])
   target.innerHTML=`<div class="story-profile-face">${face}</div><h3>${safe(name)}</h3>
    <button type="button" class="story-follow" aria-pressed="${!!post.following}" onclick="stories.toggle(this,'${key}','follow')">${post.following?'გამოწერილია':'გამოწერა'}</button>`
  }catch{target.textContent='პროფილი მიუწვდომელია'}
 }
 async function replyProfile(key){
  modal('პროფილი','<div class="story-profile">იტვირთება…</div>')
  const target=sheet.querySelector('.story-profile')
  try{
   const profile=await call('replies/'+key+'/profile')
   if(!target.isConnected||!sheet.open)return
   const face=profile.photo?'<img src="/api/replies/'+key+'/avatar" alt="">':safe(Array.from(profile.name)[0])
   target.innerHTML='<div class="story-profile-face">'+face+'</div><h3>'+safe(profile.name)+'</h3>'
  }catch{target.textContent='პროფილი მიუწვდომელია'}
 }
 return {replyProfile,authorPreview,advice,call,mount,page:pageBody,compose,preview,async toggle(b,key,kind){
  b.disabled=true
  try{
   const active=b.getAttribute('aria-pressed')!=='true'
   const synced=kind==='save'?await bookmark(key,active,accounts.viewer):await call('stories/'+key+'/'+kind,{active})
   b.setAttribute('aria-pressed',String(active))
   if(kind==='save'){
    b.setAttribute('aria-label',active?'შენახულიდან ამოღება':'შენახვა')
    toast(active?(synced?'ამბავი შენახულია':'შენახულია ამ მოწყობილობაზე'):'ამბავი ამოღებულია შენახულებიდან')
   }
   if(kind==='follow')b.textContent=active?'გამოწერილია':'გამოწერა'
   if(page==='community'&&(kind==='follow'||filters.storyView==='saved'))await mount()
  }catch(e){
   toast(e.missingRoute?'სერვერს განახლება სჭირდება':e.status===401?'გთხოვ, თავიდან შედი ანგარიშში':'სცადე ხელახლა')
  }finally{b.disabled=false}
 },async likeReply(b,key){
  b.disabled=true
  try{
   const data=await call('replies/'+key+'/react',{like:b.getAttribute('aria-pressed')!=='true'})
   b.setAttribute('aria-pressed',String(data.liked))
   b.querySelector('span').textContent=data.likes
  }catch{toast('სცადე ხელახლა')}finally{b.disabled=false}
 },async react(b,key){
  const like=b.ariaPressed!=='true'
  b.disabled=true
  try{await call('stories/'+key+'/react',{like});b.ariaPressed=String(like);b.classList.toggle('liked',like)
   const n=b.querySelector('span');n.textContent=+n.textContent+(like?1:-1)
  }catch{toast('სცადე ხელახლა')}finally{b.disabled=false}
 },async remove(path){
  if(path.startsWith('stories/')){
   if(!confirm('წავშალოთ პოსტი? მის აღდგენას ჩემი არქივიდან 30 დღის განმავლობაში შეძლებ.'))return
   try{await call(path+'/trash',{});go('archive')}
   catch(e){toast(e.missingRoute?'სერვერს განახლება სჭირდება':'წაშლა ვერ მოხერხდა')}
   return
  }
  if(!confirm('წავშალოთ ჩანაწერი?'))return
  try{await call(path,{},'DELETE');mount()}catch{toast('წაშლა ვერ მოხერხდა')}
 }}
})()
