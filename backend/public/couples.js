const couples=(()=>{
 let owner='',state={dates:[]},code='',offline=false,sequence=0
 const label=()=>tr('ჩვენი კალენდარი','Our calendar','Наш календарь')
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
   if(action==='invite'&&page==='profile')go('couple')
   return true
  }catch(e){toast(e.message);return false}
 }
 function panel(){
  if(!owner)return ''
  const invite=tr('პარტნიორის მოწვევა','Invite partner','Пригласить партнёра')
  const accept=tr('კოდის შეყვანა','Enter code','Ввести код')
  const refresh=tr('განახლება','Refresh','Обновить')
  const header=`<header class="detail-heading pair-head">
   <a class="circle" href="#profile" aria-label="${tr('პროფილი','Profile','Профиль')}">${icon('arrow-left')}</a>
   <h1>${tr('წყვილის ანგარიში','Partner settings','Настройки пары')}</h1>
   <button class="circle" aria-label="${refresh}" onclick="couples.refresh()">${icon('refresh-cw')}</button>
  </header>`
  if(offline)return header+box(btn(icon('refresh-cw')+tr('ხელახლა ცდა','Retry connection','Повторить'),'couples.refresh()','cta'))
  const initials=value=>safe((value||'').trim().split(/\s+/).slice(0,2).map(x=>Array.from(x)[0]).join('').toUpperCase())
  const people=`<div class="pair-art" aria-hidden="true">
   <span>${accounts.hasPhoto?'<img src="/api/avatar" alt="">':initials(db.name)||icon('user')}</span>
   <span>${state.pair?initials(state.partner)||icon('user'):icon('user-plus')}</span>
   <i>${icon('heart')}</i>${icon('sparkles')}
  </div>`
  const privacy='<div class="pair-privacy">'+icon('lock')+tr('პირად გეგმებს ხედავ მხოლოდ შენ.','Only you can see your private plans.','Личные планы видны только вам.')+'</div>'
  const card=body=>header+'<section class="pair-card">'+people+body+privacy+'</section>'
  if(state.pair)return card('<h2>'+safe(db.name)+' &amp; '+safe(state.partner)+'</h2>'+
   '<div class="pair-links">'+entry('calendar','calendar-days',label())+entry('together','images',tr('საერთო მოგონებები','Shared memories','Общие воспоминания'))+'</div>')+
   btn(icon('unlink')+tr('კავშირის გაუქმება','Disconnect','Отключиться'),'couples.disconnect()','pair-disconnect')
  const pending=state.expires
  const title=pending?tr('მოწვევა შექმნილია','Invitation ready','Приглашение создано'):tr('დაუკავშირდი პარტნიორს','Connect with your partner','Подключите партнёра')
  const expiry=pending&&new Date(pending).toLocaleString(['en-GB','en-GB','ru-RU'][db.lang],{dateStyle:'short',timeStyle:'short',hour12:false})
  const description=pending?'<p>'+tr('კოდი მოქმედებს','Code expires','Код действует до')+' · '+safe(expiry)+'</p>':''
  const actions=pending?
   (code?'<input readonly aria-label="Invite code" value="'+safe(code)+'" onclick="this.select()">'+btn(icon('copy')+tr('კოდის კოპირება','Copy code','Скопировать код'),'couples.copy()','cta'):
   btn(icon('refresh-cw')+tr('ახალი კოდის შექმნა','Create a new code','Создать новый код'),"couples.open('invite')",'cta'))+
   btn(tr('მოწვევის გაუქმება','Cancel invitation','Отменить приглашение'),"couples.run('cancel')"):
   btn(icon('user-plus')+invite,"couples.open('invite')",'cta')
  return card('<h2>'+title+'</h2>'+description+'<div class="pair-actions">'+actions+
   btn(icon('key-round')+accept,"couples.open('accept')")+'</div>')
 }
 function open(action){
  const invite=action==='invite'
  modal(invite?tr('პარტნიორის მოწვევა','Invite partner','Пригласить партнёра'):tr('კოდის შეყვანა','Enter code','Ввести код'),`<p>${invite?tr('კოდი აქტიურია შემდეგი <span class="invite-hours">24</span> საათი.','The code is valid for 24 hours.','Код действует 24 часа.'):tr('ორივეს შეგიძლიათ საერთო გეგმების შეცვლა.','Both of you can edit or remove shared dates.','Оба смогут редактировать общие планы.')}</p>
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
  setInterval(()=>{if(!document.hidden&&!sheet.open&&['profile','calendar','couple'].includes(page)&&!document.activeElement.matches('input,textarea,select'))load('poll')},30000)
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
