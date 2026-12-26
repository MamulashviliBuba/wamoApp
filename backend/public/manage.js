const $=id=>document.getElementById(id)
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
function edit(v={},offer=false){
 $('idea').hidden=true
 current=v.id||''
 $('venue').hidden=offer;$('offer').hidden=!offer
 const form=$(offer?'offer':'venue')
 form.reset()
 if(offer)$('offerTitle').textContent=v.name
 else{
  for(const n of ['name','address','category','city','source','agreement','outreach'])form.elements[n].value=v[n]??(n==='outreach'?'uncontacted':'')
  form.elements.published.checked=!!v.published
  form.elements.rechecked.required=!current
 }
 form.scrollIntoView();form.querySelector('input').focus()
}
function editIdea(i={}){
 current=i.id||''
 $('venue').hidden=$('offer').hidden=true
 const form=$('idea'),f=form.elements
 form.hidden=false;form.reset()
 for(const name of ['venue_id','title','description','minutes','budget','image'])if(i[name]!=null)f[name].value=i[name]
 f.published.checked=!!i.published
 f.image.onchange=()=>{$('sample').src='/assets/'+f.image.value+'.jpg'}
 f.image.onchange()
 form.scrollIntoView();f.title.focus()
}
$('addIdea').onclick=()=>editIdea()
async function load(){
 const [rows,ideas]=await Promise.all([call('venues'),call('ideas')])
 $('idea').hidden=true
 const f=$('idea').elements
 f.venue_id.replaceChildren(...rows.map(v=>new Option(v.name+' · '+v.address,v.id)))
 f.image.replaceChildren(...'coffee dinner park rooftop wine concert friends evening mountains movie boat sea spa party'.split(' ').map(n=>new Option(n,n)))
 $('ideas').replaceChildren()
 if(!ideas.length)add($('ideas'),'p','No ideas yet. Choose Add date idea to start your first draft.')
 for(const i of ideas){
  const v=rows.find(x=>x.id===i.venue_id)
  const card=document.createElement('article')
  add(card,'small',(!i.published?'Draft':v?.published?'Published':'Hidden venue')+' · '+v?.name)
  add(card,'h2',i.title);add(card,'p',i.description)
  add(card,'button','Edit idea',()=>editIdea(i));$('ideas').append(card)
 }
 $('private').hidden=false;$('auth').hidden=true;$('venue').hidden=$('offer').hidden=true
 $('list').replaceChildren()
 for(const v of rows){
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
  $('list').append(card)
 }
 $('message').textContent=rows.length+' venues'
}
$('new').onclick=()=>edit()
$('lock').onclick=()=>location.reload()
for(const id of ['auth','venue','offer','idea'])$(id).onsubmit=async e=>{
 e.preventDefault()
 const form=e.currentTarget,body=Object.fromEntries(new FormData(form)),button=form.querySelector('button')
 button.disabled=true
 try{
  if(id==='auth'){key=body.key.trim();form.reset()}
  if(id==='venue'){
   body.published=!!body.published;body.rechecked=!!body.rechecked
   await call('venues'+(current?'/'+current:''),current?'PUT':'POST',body)
  }
  if(id==='idea'){
   body.minutes=Number(body.minutes);body.budget=body.budget===''?null:Number(body.budget);body.published=!!body.published
   await call('ideas'+(current?'/'+current:''),current?'PUT':'POST',body)
  }
  if(id==='offer'){body.discount=Number(body.discount);await call('venues/'+current+'/offers','POST',body)}
  await load();window.scrollTo(0,0)
 }catch(err){error(err)}finally{button.disabled=false}
}
