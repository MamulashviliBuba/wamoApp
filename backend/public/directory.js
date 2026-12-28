const $=id=>document.getElementById(id)
let deals=false,seq=0,timer
function add(parent,tag,text,cls=''){
 const el=document.createElement(tag)
 el.textContent=text;el.className=cls;parent.append(el);return el
}
async function refresh(){
 const request=++seq
 $('count').textContent='იტვირთება…'
 $('results').replaceChildren()
 try{
  const res=await fetch('/api/venues?'+new URLSearchParams({q:$('q').value,offers:deals?'1':'0'}))
  if(!res.ok)throw Error()
  const rows=await res.json()
  if(request!==seq)return
  $('count').textContent=rows.length?rows.length+' ადგილი':deals?'ამჟამად აქტიური ფასდაკლებები არ არის.':'ადგილი ვერ მოიძებნა.'
  for(const v of rows){
   const card=add($('results'),'article','')
   add(card,'span',v.partner?'წამოს პარტნიორი':'დამოუკიდებელი ჩანაწერი','tag')
   add(card,'h2',v.name)
   add(card,'small',v.main_category||v.category)
   add(card,'p',v.city+' · '+v.address)
   for(const o of v.offers){
    add(card,'strong','−'+o.discount+'% · '+o.title)
    add(card,'p',o.terms)
    add(card,'small',o.starts_on+' — '+o.ends_on)
   }
   const a=add(card,'a','ოფიციალური გვერდი ↗')
   a.href=v.source;a.target='_blank';a.rel='noopener noreferrer'
   add(card,'small','გადამოწმებულია '+v.checked_on)
  }
 }catch{if(request===seq)$('count').textContent='ჩატვირთვა ვერ მოხერხდა. სცადე ხელახლა.'}
}
for(const id of ['all','offers'])$(id).onclick=()=>{
 deals=id==='offers'
 $('all').setAttribute('aria-pressed',String(!deals));$('offers').setAttribute('aria-pressed',String(deals));refresh()
}
$('q').oninput=()=>{clearTimeout(timer);timer=setTimeout(refresh,220)}
refresh()
