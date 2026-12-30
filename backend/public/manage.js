const $=id=>document.getElementById(id)
let places=[],categories=[],moods=[],pendingDate=null
let key='',current=''
function error(e){$('message').textContent=e.message;$('message').scrollIntoView({block:'center'})}
async function call(path,method='GET',body){
 const headers={Authorization:'Bearer '+key}
 if(body)headers['Content-Type']='application/json'
 const res=await fetch('/api/admin/'+path,{method,headers,body:body?JSON.stringify(body):undefined})
 const result=await res.json()
 if(!res.ok)throw Error(result.error)
 return result
}
function add(parent,tag,text,fn){
 const el=document.createElement(tag);el.textContent=text
 if(fn)el.onclick=fn
 parent.append(el)
}
function removeButton(card,row,type){
 add(card,'button','Remove',async()=>{
  if(!confirm('Remove '+(row.name||row.title)+'? '+(type==='venues'?'Linked ideas will be hidden and offers withdrawn. ':'')+'You can restore this as a draft.'))return
  try{await call(type+'/'+row.id+'/archive','POST');await load()}catch(e){error(e)}
 })
 card.lastChild.className='danger'
}
function restore(row,type){
 const card=document.createElement('article')
 add(card,'h2',row.name||row.title)
 add(card,'button','Restore as draft',async()=>{
  try{await call(type+'/'+row.id+'/restore','POST');await load()}catch(e){error(e)}
 })
 $('removed').append(card)
}
async function photoData(selected){
   if(selected.size>20000000||!['image/jpeg','image/png','image/webp'].includes(selected.type))throw Error()
   const bitmap=await createImageBitmap(selected)
   const c=document.createElement('canvas'),scale=Math.min(1,960/Math.max(bitmap.width,bitmap.height))
   c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale))
   c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close()
   const data=c.toDataURL('image/jpeg',.8)
   if(data.length>800000)throw Error()
   return data
}
function setupGallery(form,v){
 const input=$('galleryFiles'),grid=$('galleryGrid'),note=$('galleryNote')
 const pending=[],removed=[],urls=new Set()
 const session=form.session
 form.clearGallery?.()
 form.clearGallery=()=>urls.forEach(url=>URL.revokeObjectURL(url))
 grid.replaceChildren();note.textContent=''
 input.closest('details').open=false
 const count=()=>{$('galleryCount').textContent='('+grid.childElementCount+')'}
 function tile(source,id){
  const item=document.createElement('div'),img=document.createElement('img')
  img.alt='Gallery photo';item.append(img);grid.append(item)
  function show(blob){
   if(!item.isConnected||session!==form.session)return
   img.src=URL.createObjectURL(blob);urls.add(img.src)
  }
  if(id)fetch('/api/admin/venues/'+v.id+'/gallery/'+id,{headers:{Authorization:'Bearer '+key}})
   .then(r=>{if(!r.ok)throw Error();return r.blob()}).then(show).catch(()=>{img.alt='Preview unavailable'})
  else show(source)
  add(item,'button','Remove',()=>{
   if(id)removed.push(id)
   else pending.splice(pending.indexOf(source),1)
   URL.revokeObjectURL(img.src);item.remove();count()
  })
  item.querySelector('button').type='button'
 }
 for(const id of v.gallery||[])tile(null,id)
 count()
 input.onchange=()=>{
  for(const file of input.files){
   if(file.size>20000000||!['image/jpeg','image/png','image/webp'].includes(file.type)){note.textContent='Skipped an unsupported file. Choose JPG, PNG or WebP under 20 MB.';continue}
   pending.push(file);tile(file)
  }
  input.value='';count()
 }
 form.saveGallery=async venueId=>{
  const path='venues/'+venueId+'/gallery'
  const total=pending.length
  input.disabled=true;grid.inert=true
  try{
   while(pending.length){
    note.textContent='Uploading '+(total-pending.length+1)+' of '+total
    const data=await photoData(pending[0])
    const saved=await call(path,'POST',{photo:data.split(',')[1]})
    pending.shift()
    const item=grid.children[grid.childElementCount-pending.length-1]
    item.querySelector('button').onclick=()=>{removed.push(saved.id);item.remove();count()}
   }
   while(removed.length){await call(path+'/'+removed[0],'DELETE');removed.shift()}
   note.textContent=''
  }catch(err){
   note.textContent='Gallery incomplete. '+(pending[0]?.name||'')+' '+err.message
   throw Error('Venue saved. Check the remaining gallery photos and save again.')
  }finally{input.disabled=false;grid.inert=false}
 }
}
function preview(form,row){
 const box=form.querySelector('.preview'),find=s=>box.querySelector(s),f=form.elements
 const file=find('input'),img=find('img'),save=form.querySelector('.accent'),note=find('output')
 const idea=form.id==='idea'
 let cover=row.photo_size===0?'/assets/logo.svg':''
 let version=0
 form.photo=undefined
 save.disabled=false
 note.textContent=''
 function draw(){
  const stock=idea?f.image.value:({'Café Stamba':'coffee','Funicular Restaurant':'dinner','Fabrika Tbilisi':'friends'}[f.name.value.trim()]||'evening')
  const src=cover||'/assets/'+stock+'.jpg'
  if(img.getAttribute('src')!==src)img.src=src
  find('b').textContent=idea?f.title.value||'Date idea':f.name.value||'Venue name'
  find('.tile small').textContent=idea?form.duration:[f.city.value||'City',f.main_category.value||f.category.value||'Category'].join(' · ')
  find('p').textContent=idea?f.description.value:f.address.value
 }
 form.oninput=draw
 function choose(value,url){
  version++;form.photo=value;cover=url;file.value='';save.disabled=false;note.textContent='';draw()
 }
 find('.remove').onclick=()=>choose('','/assets/logo.svg')
 find('.stock').onclick=()=>choose(null,'')
 if(idea)f.image.onchange=()=>choose(null,'')
 file.onchange=async()=>{
  const selected=file.files[0]
  if(!selected)return
  const ticket=++version
  save.disabled=true
  note.textContent='Preparing photo…'
  try{
   const data=await photoData(selected)
   if(ticket===version&&session===form.session)choose(data.split(',')[1],data)
  }catch{
   if(ticket===version&&session===form.session){file.value='';note.textContent='Photo unchanged. Try a smaller JPG, PNG or WebP under 20 MB.';save.disabled=false}
  }
 }
 const session=form.session={}
 if(row.photo_size){
  cover='/assets/logo.svg'
  fetch('/api/admin/'+form.id+'s/'+row.id+'/photo',{headers:{Authorization:'Bearer '+key}})
   .then(r=>{if(!r.ok)throw Error();return r.blob()}).then(blob=>{
    const reader=new FileReader()
    reader.onload=()=>{if(!version&&session===form.session){cover=reader.result;draw()}}
    reader.readAsDataURL(blob)
   }).catch(()=>{if(!version&&session===form.session)note.textContent='Saved photo could not be previewed.'})
 }
 draw()
}
function subcategories(selected=''){
 const f=$('venue').elements,group=categories.find(c=>c.name===f.main_category.value)
 f.subcategory.replaceChildren(new Option('Not specified',''),...(group?.subcategories||[]).map(name=>new Option(name,name)))
 f.subcategory.value=selected
}
function moodFields(selected=[]){
 const root=$('moodOptions')
 root.replaceChildren()
 for(const mood of moods){
  const label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span')
  label.className='mood-option';input.type='checkbox';input.name='mood_tags';input.value=mood.name;input.checked=selected.includes(mood.name)
  add(text,'b',mood.name);add(text,'small',mood.activities.join(', '))
  label.append(input,text);root.append(label)
 }
}
$('venue').elements.main_category.onchange=()=>subcategories()
function edit(v={},offer=false){
 if(v.id)pendingDate=null
 $('returnDate').hidden=!pendingDate
 $('idea').hidden=true
 current=v.id||''
 $('venue').hidden=offer;$('offer').hidden=!offer
 const form=$(offer?'offer':'venue')
 form.reset()
 if(offer)$('offerTitle').textContent=v.name
 else{
  for(const n of ['name','address','category','city','source','agreement','outreach','phone','hours','included_items','bring_items','popularity_count','rating','price_for_two','latitude','longitude'])form.elements[n].value=v[n]??(n==='outreach'?'uncontacted':'')
  form.elements.main_category.replaceChildren(new Option('Choose a main category',''),...categories.map(c=>new Option(c.name,c.name)))
  form.elements.main_category.value=v.main_category||''
  subcategories(v.subcategory||'')
  moodFields(v.mood_tags||[])
  form.elements.birthday_suitable.checked=!!v.birthday_suitable
  for(const box of form.elements.space){
   box.checked=v.environment==='both'||v.environment===box.value
   box.setCustomValidity('')
   box.onchange=()=>form.elements.space[0].setCustomValidity('')
  }
  for(const option of form.elements.weather_suitability)option.checked=v.weather_suitability?.includes(option.value)??false
  $('legacyCategory').textContent=v.category&&!v.main_category?'Previous category: '+v.category+'. Choose a main category to classify this place.':''
  form.elements.published.checked=!!v.published
  form.elements.rechecked.required=!current
  preview(form,v)
  setupGallery(form,v)
  const hours=form.elements.hours
  function checkHours(){
   const result=venueHours.read(hours.value)
   hours.setCustomValidity(hours.value&&!result?'Enter valid opening hours for the whole week.':'')
   $('hoursCheck').textContent=!hours.value.trim()?'':result?(result.active?'Open now':'Closed now'):'Use the format above for all seven days.'
  }
  hours.oninput=checkHours
  checkHours()
 }
 form.scrollIntoView();form.querySelector('input:not([type=file])').focus()
}
function resumeDate(place){
 current=pendingDate.id
 pendingDate=null
 $('returnDate').hidden=$('venue').hidden=true
 $('idea').hidden=false
 if(place){
  places.push(place)
  const open=Array.from($('routeEditor').querySelectorAll('select')).find(s=>!s.value)
  if(!open&&$('idea').readStops().length<20)$('routeEditor').querySelector(':scope > button').click()
  let assigned=false
  for(const select of $('routeEditor').querySelectorAll('select')){
   const search=select.closest('.day-stop').querySelector('input[type=search]')
   const fill=!assigned&&!select.value
   if(fill){assigned=true;search.value=''}
   search.dispatchEvent(new Event('input',{bubbles:true}))
   if(fill){select.value=place.id;select.dispatchEvent(new Event('input',{bubbles:true}))}
  }
 }
 $('routeEditor').scrollIntoView({block:'center'})
}
$('newStop').onclick=()=>{
 pendingDate={id:current}
 edit()
 $('returnDate').hidden=false
}
$('returnDate').onclick=()=>resumeDate()
function editIdea(i={}){
 pendingDate=null
 current=i.id||''
 $('venue').hidden=$('offer').hidden=true
 const form=$('idea'),f=form.elements
 form.hidden=false;form.reset()
 for(const name of ['title','description','image'])if(i[name]!=null)f[name].value=i[name]
 f.published.checked=!!i.published
 f.incognito.checked=!!i.guide?.incognito
 for(const [key,val] of Object.entries(i.guide||{}))if(val&&key!=='incognito'&&f[key])f[key].value=val
 form.readStops=dayEditor($('routeEditor'),places,i.stops,f.start,(stops,total)=>{
  form.duration=total
  form.querySelector('.tile small').textContent=total
  const panel=$('routePreview')
  panel.replaceChildren()
  let elapsed=0
  stops.forEach((s,n)=>{
   elapsed+=s.travel
   add(panel,'div',dayTime(f.start.value,elapsed)+' · '+(places.find(v=>v.id===s.venue_id)?.name||'Stop '+(n+1)))
   elapsed+=s.minutes
  })
 })
 preview(form,i)
 form.scrollIntoView();f.title.focus()
}
$('addIdea').onclick=()=>editIdea()
async function load(){
 pendingDate=null
 const get=async(path,label)=>{const r=await fetch(path);if(!r.ok)throw Error(label+' could not be loaded');return r.json()}
 const [rows,ideas,taxonomy,moodList]=await Promise.all([call('venues'),call('ideas'),get('/api/categories','Categories'),get('/api/moods','Moods')])
 categories=taxonomy;moods=moodList
 $('idea').hidden=true
 const f=$('idea').elements
 places=rows.filter(v=>!v.archived)
 f.image.replaceChildren(...'coffee dinner park rooftop wine concert friends evening mountains movie boat sea spa party'.split(' ').map(n=>new Option(n,n)))
 $('removed').replaceChildren()
 $('ideas').replaceChildren()
 if(!ideas.length)add($('ideas'),'p','Choose Add date to build your first itinerary. Add places to the library first.')
 for(const i of ideas){
  if(i.archived){restore(i,"ideas");continue}
  const route=i.stops.map(s=>rows.find(v=>v.id===s.venue_id))
  const card=document.createElement('article')
  add(card,'small',(!i.published?'Draft':route.every(v=>v?.published)?'Published':'Hidden place')+' · '+route.map(v=>v?.name).join(' → '))
  add(card,'h2',i.title);add(card,'p',i.description)
  add(card,'button','Edit date',()=>editIdea(i));removeButton(card,i,'ideas');$('ideas').append(card)
 }
 $('private').hidden=false;$('auth').hidden=true;$('venue').hidden=$('offer').hidden=true
 $('list').replaceChildren()
 for(const v of rows){
  if(v.archived){restore(v,"venues");continue}
  const card=document.createElement('article')
  add(card,'small',(v.published?'Published':'Hidden')+' · '+v.outreach)
  add(card,'h2',v.name);add(card,'p',v.city+' · '+v.address)
  add(card,'button','Edit',()=>edit(v))
  if(v.outreach==='partner'&&v.published)add(card,'button','Add offer',()=>edit(v,true))
  for(const o of v.offers){
   add(card,'p',o.title+' · '+o.discount+'% · '+o.starts_on+' → '+o.ends_on+(o.active?'':' · withdrawn'))
   if(o.active)add(card,'button','Withdraw offer',async()=>{
    if(confirm('Withdraw this offer?'))try{await call('offers/'+o.id,'DELETE');await load()}catch(e){error(e)}
   })
  }
  removeButton(card,v,'venues')
  $('list').append(card)
 }
 $('message').textContent=rows.filter(v=>!v.archived).length+' venues'
}
$('new').onclick=()=>{if(!$('idea').hidden)$('newStop').click();else edit()}
if(['127.0.0.1','localhost'].includes(location.hostname)){
 const launch=document.createElement('button')
 launch.type='button';launch.textContent='Preview Date Ideas';launch.id='previewDates'
 $('lock').before(launch)
 launch.onclick=async()=>{
  const tab=window.open('about:blank','_blank')
  try{
   await call('idea-preview','POST',{})
   const url='/?preview=studio#feed'
   if(tab){tab.opener=null;tab.location.replace(url)}else location.href=url
  }catch(e){tab?.close();error(e)}
 }
}
$('lock').onclick=()=>location.reload()
for(const id of ['auth','venue','offer','idea'])$(id).onsubmit=async e=>{
 e.preventDefault()
 if(id==='venue'&&!e.currentTarget.querySelector('[name=space]:checked')){
  const box=e.currentTarget.elements.space[0]
  box.setCustomValidity('აირჩიე სივრცის ტიპი');box.reportValidity();return
 }
 const form=e.currentTarget,body=Object.fromEntries(new FormData(form)),button=form.querySelector('button.accent')
 if(form.photo!==undefined)body.photo=form.photo
 button.disabled=true
 try{
  if(id==='auth'){key=body.key.trim();form.reset()}
  if(id==='venue'){
   $('private').inert=true
   body.published=!!body.published;body.rechecked=!!body.rechecked
   body.category=body.category||body.main_category
   body.environment=new FormData(form).getAll('space').length===2?'both':body.space
   delete body.space
   body.birthday_suitable=!!body.birthday_suitable
   body.weather_suitability=new FormData(form).getAll('weather_suitability')
   body.mood_tags=new FormData(form).getAll('mood_tags')
   const metricNames=['popularity_count','rating','price_for_two','latitude','longitude']
   body.sort_metrics=Object.fromEntries(metricNames.map(k=>[k,body[k]===''?null:Number(body[k])]))
   for(const k of metricNames)delete body[k]
   const saved=await call('venues'+(current?'/'+current:''),current?'PUT':'POST',body)
   current=saved.id
   await form.saveGallery(saved.id)
   form.clearGallery()
   if(pendingDate){
    resumeDate({id:saved.id,name:body.name,address:body.address,city:body.city,category:body.category})
    return
   }
  }
  if(id==='idea'){
   body.stops=form.readStops()
   body.guide=Object.fromEntries(['start','mood','difficulty','included','bring','tips'].map(k=>[k,body[k]]))
   body.guide.incognito=form.elements.incognito.checked
   body.published=!!body.published
   await call('ideas'+(current?'/'+current:''),current?'PUT':'POST',body)
  }
  if(id==='offer'){
   body.discount=Number(body.discount)
   for(const k of ['original_price_for_two','sale_price_for_two'])body[k]=body[k]===''?null:Number(body[k])
   await call('venues/'+current+'/offers','POST',body)
  }
  await load();window.scrollTo(0,0)
 }catch(err){error(err)}finally{if(id==='venue')$('private').inert=false;button.disabled=false}
}
