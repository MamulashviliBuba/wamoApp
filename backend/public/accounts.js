const accounts=(()=>{
 const events=typeof BroadcastChannel==='function'?new BroadcastChannel('wamo-session'):null
 if(events)events.onmessage=()=>location.reload()
 function changed(){events?.postMessage('changed');location.reload()}
 let guest=null
 let user=null,version=0,email='',queue=Promise.resolve(),failure='',pending=0
 async function request(action='',body){
  const r=await fetch('/api/account'+(action?'/'+action:''),{method:body?action?'POST':'PUT':'GET',headers:{'X-Wamo':'1','Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'})
  const data=await r.json()
  if(!r.ok)throw Error(data.error||'Try again')
  return data
 }
 async function init(){
  if(preview.has('preview'))return
  const session=await request()
  if(session.user){
   await couples.init(session.user.id)
   guest={saved:db.saved,dates:db.dates}
   user=session.user;version=session.version
   Object.assign(db,{name:session.data.name,saved:session.data.saved,dates:session.data.dates})
  }
  window.addEventListener('beforeunload',e=>{if(pending||failure){e.preventDefault();e.returnValue=true}})
 }
 function status(){
  return failure|| (pending?tr('ინახება…','Saving…','Сохранение…'):tr('პირადი ანგარიში','Private account','Личный аккаунт'))
 }
 function refresh(){document.querySelectorAll('.sync-state').forEach(el=>el.textContent=status())}
 function saveProfile(){
  if(!user)return false
  try{
   const guest=JSON.parse(localStorage.getItem('wamoLive1')||'{}')
   localStorage.setItem('wamoLive1',JSON.stringify({...guest,theme:db.theme,lang:db.lang}))
  }catch{}
  const snapshot=structuredClone({owner:user.id,name:db.name,saved:db.saved,dates:db.dates})
  pending++;refresh()
  queue=queue.then(async()=>{
   try{
    const result=await request('',{...snapshot,version})
    version=result.version;failure=''
   }catch(e){failure='Unsaved • '+e.message;toast(failure)}
   finally{pending--;refresh()}
  })
  return true
 }
 function labels(){
  return {login:tr('შესვლა','Sign in','Войти'),register:tr('რეგისტრაცია','Create account','Регистрация'),
   verify:tr('ელფოსტის დადასტურება','Verify email','Подтвердить почту'),forgot:tr('დაგავიწყდა პაროლი?','Forgot password?','Забыли пароль?'),
   reset:tr('ახალი პაროლი','Reset password','Сбросить пароль'),resend:tr('კოდის ხელახლა გაგზავნა','Resend code','Отправить код ещё раз'),
   logout:tr('გასვლა','Sign out','Выйти')}
 }
 function open(mode,notice=''){
  const L=labels(),code=['reset','verify'].includes(mode)
  const password=['login','register','reset'].includes(mode)
  modal(L[mode],`<form id="identity">
   ${mode==='register'?input('name',tr('სახელი','Name','Имя')):''}
   ${input('email','Email','email',email)}
   ${code?`<p>${tr('შეამოწმე ელფოსტა','Check your email for a code.','Проверьте почту.')}</p><label>${tr('კოდი','Code','Код')}<input name="otp" inputmode="numeric" autocomplete="one-time-code" required></label>`:''}
   ${password?`<label>${tr('პაროლი','Password','Пароль')} · 8–128<input name="password" type="password" autocomplete="${mode==='login'?'current-password':'new-password'}" minlength="8" maxlength="128" required></label>`:''}
   <p role="alert">${safe(notice)}</p><button class="cta">${L[mode]}</button></form>`+
   (mode==='login'?btn(L.forgot,"accounts.open('forgot')")+btn(L.register,"accounts.open('register')"):btn(L.login,"accounts.open('login')"))+
   (code?btn(L.resend,"accounts.resend('"+mode+"')"):''))
  const form=$('#identity')
  form.onsubmit=async e=>{
   e.preventDefault()
   const payload=Object.fromEntries(new FormData(form))
   email=payload.email.trim();payload.email=email
   const button=form.querySelector('button')
   button.disabled=true
   try{
    const result=await request(mode,payload)
    if(result.verify)return open('verify')
    if(mode==='forgot')return open('reset')
    if(mode==='reset')return open('login',tr('პაროლი შეიცვალა','Password changed. Sign in again.','Пароль изменён. Войдите снова.'))
    if(mode==='verify'&&!(await request()).user)return open('login','Email verified')
    changed()
   }catch(err){form.querySelector('[role=alert]').textContent=err.message}
   finally{button.disabled=false}
  }
 }
 function panel(){
  const l=labels()
  if(!user)return box(btn(l.login,"accounts.open('login')",'cta')+btn(l.register,"accounts.open('register')",'pill'))
  return box(`<b>${safe(user.email)}</b><p>${tr('ფავორიტები და კალენდარი','Favorites and calendar','Избранное и календарь')}</p>`+
   (guest&&(guest.saved.length||guest.dates.length)?btn(tr('სტუმრის გეგმების კოპირება','Copy guest favorites and dates','Скопировать данные гостя'),'accounts.copyGuest()'):'')+
   btn(l.logout,'accounts.logout()')+(failure?btn(tr('თავიდან ცდა','Retry save','Повторить сохранение'),'accounts.saveProfile()'):''))
 }
 return {init,open,panel,saveProfile,local:()=>user?`<span class="sync-state">${safe(status())}</span>`:'',
 copyGuest(){
  if(!guest||!confirm(tr('დავაკოპირო სტუმრის მონაცემები?','Copy guest favorites and dates from this device to your account?','Скопировать данные гостя в аккаунт?')))return
  db.saved=[...new Set([...db.saved,...guest.saved])]
  const seen=new Set(db.dates.map(d=>JSON.stringify(d)))
  db.dates.push(...guest.dates.filter(d=>!seen.has(JSON.stringify(d))))
  db.dates.sort((a,b)=>a.when.localeCompare(b.when))
  guest=null;saveProfile();render(false)
 },
 async resend(mode){
  try{await request(mode==='reset'?'forgot':'resend',{email:$('#identity').elements.email.value.trim()});toast(tr('გაგზავნილია','Code requested','Код запрошен'))}catch(e){toast(e.message)}
 },async logout(){
  await queue
  if(failure&&!confirm('Unsaved changes will be lost. Sign out?'))return
  try{await request('logout',{});failure='';changed()}catch(e){toast(e.message)}
 }}
})()