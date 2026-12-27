(()=>{
 const panel=$('plans'),list=panel.querySelector('div'),note=panel.querySelector('[role=status]')
 function editor(p={}){
  const form=document.createElement('form')
  form.noValidate=true
  form.innerHTML=`<strong>${p.id?p.months+' თვე':'ახალი გეგმა'}</strong>
   <label>თვეების რაოდენობა<input name="months" type="number" min="1" max="120" required value="${p.months??''}"></label>
   <label>ფასი (₾)<input name="regular" type="number" step=".01" min=".01" max="99999.99" required value="${p.regular?p.regular/100:''}"></label>
   <label>აქციის ფასი (₾)<input name="promo" type="number" step=".01" min=".01" value="${p.promo?p.promo/100:''}"></label>
   <label>საცდელი დღეები<input name="trial" type="number" min="0" max="365" required value="${p.trial??7}"></label>
   <label><input name="enabled" type="checkbox" ${p.enabled?'checked':''}>ჩართულია</label>
   <label><input name="available" type="checkbox" ${p.available?'checked':''}>ახალი წევრებისთვის</label>
   <button class="accent">${p.id?'შენახვა':'დამატება'}</button><span role="alert"></span>`
  form.onsubmit=async e=>{
   e.preventDefault()
   const f=form.elements,button=form.querySelector('button'),msg=form.querySelector('span')
   if(!form.checkValidity()||+f.promo.value>+f.regular.value){msg.textContent='გადაამოწმე ფასები და ვადები.';return}
   button.disabled=true
   try{
    const saved=await call('plans','POST',{id:p.id,revision:p.revision,months:+f.months.value,trial:+f.trial.value,
     regular:Math.round(f.regular.value*100),promo:f.promo.value?Math.round(f.promo.value*100):null,
     enabled:f.enabled.checked,available:f.available.checked})
    const next=editor(saved)
    form.replaceWith(next)
    next.querySelector('span').textContent='შენახულია'
    if(!p.id)list.append(editor())
   }catch{msg.textContent='ვერ შეინახა. გადაამოწმე ვადა ან განაახლე გვერდი.';button.disabled=false}
  }
  return form
 }
 panel.ontoggle=async()=>{
  if(!panel.open||list.children.length)return
  try{list.replaceChildren(...(await call('plans')).map(editor),editor());note.textContent=''}
  catch{note.textContent='გეგმები ვერ ჩაიტვირთა.'}
 }
})()
