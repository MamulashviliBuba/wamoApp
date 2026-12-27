const stories=(()=>{
 const labels={private:'მხოლოდ მე',pair:'მე და ჩემი პარტნიორი',public:'ყველა წევრი'}
 const states={pending:'განიხილება',approved:'დამტკიცდა',declined:'უარყოფილია'}
 const stamp=x=>new Date(x).toLocaleDateString('en-GB',{timeZone:'Asia/Tbilisi'})
 async function call(path,body,method=body?'POST':'GET'){
  const res=await fetch('/api/'+path,{method,headers:body?{'X-Wamo':'1','Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined})
  if(!res.ok)throw Error()
  return res.json()
 }
 function pageBody(){
  if(page==='suggest')return ''+
   '<form id="suggestion">'+box('<h2>'+icon('store')+' ადგილის ინფორმაცია</h2>'+input('name','ადგილის სახელი')+input('address','ქალაქი და მისამართი')+input('contact','ბიზნესის საკონტაქტო ინფორმაცია'))+box('<h2>ფოტო</h2><p>ატვირთე ადგილის ან ბიზნესის ფოტო.</p>'+upload())+'<button class="cta">გაგზავნა</button></form>'+'<h2>ჩემი განაცხადები</h2><div id="stories"></div>'
  const single=page==='post'
  return (single?backBtn():(page==='archive'?'':'<div class="intro between"><div><small class="kicker">საზოგადოება</small><h1>ფიდი</h1><p>წყვილების ისტორიები და მოგონებები</p></div><button class="circle accent-btn" aria-label="მოგონების დამატება" onclick="stories.compose()">'+icon('plus')+'</button></div>')+
   '<div class="scroll story-tabs">'+[['community','ფიდი'],['archive','ჩემი არქივი'],...(couples.linked?[['together','წყვილი']]:[]),['feed','იდეები']].map(([p,t])=>link(p,t,page===p?'selected':'')).join('')+'</div>'+
   (page==='archive'?btn(icon('camera')+' მოგონების დამატება','stories.compose()','primary'):'')+
   '<div class="search">'+icon('search')+'<input type="search" placeholder="მოძებნე ამბავი" aria-label="მოძებნე ამბავი" maxlength="150" id="story-query"></div>')+
   '<div id="stories" aria-live="polite">იტვირთება…</div>'
 }
 function remove(kind,key){
  return btn(icon('trash-2')+' წაშლა',"stories.remove('"+kind+"/"+key+"')")
 }
 function card(p,single=false){
  const author=p.mine?'მე':p.audience==='pair'?'პარტნიორი':'წამოს წევრი'
  const body=(p.photo?'<img class="story-photo" loading="lazy" src="/api/stories/'+p.id+'/photo" alt="მოგონება">':'')+
   '<p class="live-description">'+safe(p.body)+'</p>'
  return box(`<div class="story-person"><span>${author[0]}</span><div><b>${author}</b><small>${stamp(p.created)} · ${labels[p.audience]}</small></div></div>
   ${single?body:link('post/'+p.id,body)}
   <div class="story-actions"><button aria-label="მოწონება" aria-pressed="${p.liked}" class="${p.liked?'liked':''}" onclick="stories.react(this,'${p.id}')">${icon('heart')}<span>${p.likes}</span></button>
   ${link('post/'+p.id,icon('message-circle')+' '+p.comments+' კომენტარი')}${p.mine?remove('stories',p.id):''}</div>`,'story-box')
 }
 function thread(p){
  return card(p,true)+box('<form id="reply-form"><textarea required maxlength="500" name="body" placeholder="დაწერე კომენტარი"></textarea><button class="cta">დამატება</button></form>')+
   p.replies.map(c=>box('<small>'+(c.mine?'მე':c.author?'ავტორი':'წამოს წევრი')+' · '+stamp(c.created)+'</small><p class="live-description">'+safe(c.body)+'</p>'+(c.mine?remove('replies',c.id):''),'story-box')).join('')
 }
 async function preview(target,q=''){
  try{
   const list=await call('stories?q='+encodeURIComponent(q))
   if(page==='home'&&target.isConnected){target.innerHTML=list.length?list.slice(0,2).map(p=>card(p)).join(''):link('community','გააზიარე პირველი მოგონება','entry');icons();return}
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
    submit($('#reply-form'),async data=>{await call('stories/'+p.id+'/reply',data);mount()})
   }else{
    const view=page==='archive'?'archive':page==='together'?'pair':'public'
    const search=$('#story-query')
    let seq=0,timer
    async function load(offset=0){
     const n=++seq
     try{
      const list=await call('stories?view='+view+'&offset='+offset+'&q='+encodeURIComponent(search.value))
      if(n!==seq||!root.isConnected)return
      if(!offset)root.innerHTML=''
      root.querySelector('.story-more')?.remove()
      root.insertAdjacentHTML('beforeend',list.slice(0,12).map(p=>card(p)).join('')||(!offset?'<section class="nothing"><span>'+icon('archive')+'</span><b>'+(page==='archive'?'არქივი ცარიელია':'ამბები ჯერ არ არის')+'</b><p>დაამატე პირველი მოგონება</p></section>':''))
      if(list.length>12){
       root.insertAdjacentHTML('beforeend','<button class="story-more">მეტის ნახვა</button>')
       root.querySelector('.story-more').onclick=()=>load(offset+12)
      }
      icons()
     }catch{root.textContent='ამბები ვერ ჩაიტვირთა.'}
    }
    search.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>load(),300)}
    await load()
   }
   icons()
  }catch{root.textContent='ჩანაწერი მიუწვდომელია.'}
 }
 function compose(){
  modal('ახალი მოგონება',`<form id="new-story">
   <textarea required maxlength="1500" name="body" placeholder="როგორ ჩაიარა პაემანმა?"></textarea>
   ${upload()}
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
 return {advice,call,mount,page:pageBody,compose,preview,async react(b,key){
  const like=b.ariaPressed!=='true'
  b.disabled=true
  try{await call('stories/'+key+'/react',{like});b.ariaPressed=String(like);b.classList.toggle('liked',like)
   const n=b.querySelector('span');n.textContent=+n.textContent+(like?1:-1)
  }catch{toast('სცადე ხელახლა')}finally{b.disabled=false}
 },async remove(path){
  if(!confirm('წავშალოთ ჩანაწერი?'))return
  try{await call(path,{},'DELETE');if(page==='post'&&path.startsWith('stories/'))go('archive');else mount()}catch{toast('წაშლა ვერ მოხერხდა')}
 }}
})()
