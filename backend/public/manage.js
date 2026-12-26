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
async function load(){
 const rows=await call('venues')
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
for(const id of ['auth','venue','offer'])$(id).onsubmit=async e=>{
 e.preventDefault()
 const form=e.currentTarget,body=Object.fromEntries(new FormData(form)),button=form.querySelector('button')
 button.disabled=true
 try{
  if(id==='auth'){key=body.key.trim();form.reset()}
  if(id==='venue'){
   body.published=!!body.published;body.rechecked=!!body.rechecked
   await call('venues'+(current?'/'+current:''),current?'PUT':'POST',body)
  }
  if(id==='offer'){body.discount=Number(body.discount);await call('venues/'+current+'/offers','POST',body)}
  await load();window.scrollTo(0,0)
 }catch(err){error(err)}finally{button.disabled=false}
}
