const couples=(()=>{
 let owner='',state={dates:[]},code='',offline=false,sequence=0
 const label=()=>tr('ჩვენი კალენდარი','Our calendar','Наш календарь')
 const refresh=()=>btn(icon('refresh-cw'),'couples.refresh()','circle')
 async function call(action='',body={}){
  const r=await fetch('/api/couple'+(action?'/'+action:''),{method:action?'POST':'GET',
   headers:{'X-Wamo':'1','X-Account':owner,'Content-Type':'application/json'},
   body:action?JSON.stringify({...body,pair:state.pair}):undefined,cache:'no-store'})
  const data=await r.json()
  if(!r.ok)throw Error(data.error)
  return data
 }
 async function load(redraw=true){
  const n=++sequence
  try{
   const next=await call()
   if(n!==sequence)return
   if(!next.expires)code=''
   if(offline||JSON.stringify(next)!==JSON.stringify(state)||redraw===true){
    state=next;offline=false
    if(redraw&&!sheet.open)render(false)
   }
  }catch{
   offline=true
   if(redraw===true)render(false)
  }
 }
 async function run(action,data={}){
  try{
   const result=await call(action,data)
   code=result.code||''
   sheet.close()
   await load()
   return true
  }catch(e){toast(e.message);return false}
 }
 function panel(){
  if(!owner)return ''
  const head=`<div class="between"><h2>${icon('heart')} ${label()}</h2>${refresh()}</div>`
  if(offline)return box(head+tr('განაახლე','Refresh to reconnect','Обновите страницу'))
  if(state.pair)return box(head+`<p>${safe(state.partner)} · ${state.dates.length}</p>`+entry('calendar','calendar',label())+
   btn(tr('კავშირის გაუქმება','Disconnect','Отключиться'),'couples.disconnect()'))
  return box(head+`<p>${tr('პირადი გეგმები არ გაზიარდება.','Your private plans stay private. Only dates you share appear together.','Личные планы останутся личными.')}</p>`+
   (state.expires?`<p>${tr('კოდი მოქმედებს','Code expires','Код действует до')} ${safe(new Date(state.expires).toLocaleString())}</p>`+
    (code?`<input readonly aria-label="Invite code" value="${code}" onclick="this.select()">`+
     btn(icon('copy')+tr('კოპირება','Copy code','Копировать'),'couples.copy()'):'<p>'+tr('ახალი კოდისთვის გაიმეორე მოწვევა.','Code shown once. Create another invitation if needed.','Код показан один раз. При необходимости создайте новый.')+'</p>')+
    btn(tr('გაუქმება','Cancel invitation','Отменить приглашение'),"couples.run('cancel')"):'')+
   btn(tr('პარტნიორის მოწვევა','Invite partner','Пригласить партнёра'),"couples.open('invite')",'cta')+
   btn(tr('კოდის შეყვანა','Enter partner code','Ввести код'),"couples.open('accept')"))
 }
 function open(action){
  const invite=action==='invite'
  modal(label(),`<p>${invite?tr('გაუგზავნე კოდი პარტნიორს. მოქმედებს 24 საათი.','Send the code yourself. It expires in 24 hours and replaces any earlier code.','Отправьте код партнёру. Он действует 24 часа.'):tr('ორივეს შეგიძლიათ საერთო გეგმების შეცვლა.','Both of you can edit or remove shared dates.','Оба смогут редактировать общие планы.')}</p>
   <form id="pairForm">${invite?input('email',tr('პარტნიორის ელფოსტა','Partner email','Почта партнёра'),'email'):input('code',tr('კოდი','Invitation code','Код'))}
   <button class="cta">${invite?tr('კოდის შექმნა','Create code','Создать код'):tr('დაკავშირება','Connect','Подключиться')}</button></form>`)
  $('#pairForm').onsubmit=async e=>{
   e.preventDefault()
   const form=e.currentTarget,button=form.querySelector('button')
   button.disabled=true
   await run(action,Object.fromEntries(new FormData(form)))
   button.disabled=false
  }
 }
 return {panel,open,run,refresh:()=>load(),label,
 async init(id){
  owner=id
  await load(false)
  setInterval(()=>{if(!document.hidden&&!sheet.open&&['profile','calendar'].includes(page)&&!document.activeElement.matches('input,textarea,select'))load('poll')},30000)
 },
 get linked(){return !!state.pair&&!offline},
 get dates(){return state.dates},
 async copy(){try{await navigator.clipboard.writeText(code);toast(tr('კოპირებულია','Copied','Скопировано'))}catch{document.querySelector('[aria-label="Invite code"]').select()}},
 disconnect(){
  if(confirm(tr('კავშირის გაუქმება ორივეს საერთო გეგმებს წაშლის. პირადი გეგმები დარჩება.','Disconnect and permanently delete all shared dates for both of you? Private plans will stay.','Удалить все общие планы и отключиться? Личные планы останутся.')))run('disconnect')
 },
 remove(i){
  if(confirm(tr('საერთო გეგმის წაშლა?','Remove this date for both of you?','Удалить для обоих?')))run('remove',state.dates[i])
 }}
})()