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

  const session=await request()
  if(session.user){
   await couples.init(session.user.id)
   guest={saved:db.saved,dates:db.dates}
   dob=session.dob||'';gender=session.data.gender||'';visible=!!session.is_public;shareId=session.share_id;age=session.age;hasPhoto=session.photo
   user=session.user;version=session.version
   Object.assign(db,{name:session.data.name,saved:session.data.saved,dates:session.data.dates})
  }
  window.addEventListener('beforeunload',e=>{if(pending||failure){e.preventDefault();e.returnValue=true}})
 }
 function status(){
  return failure|| (pending?tr('ინახება…','Saving…','Сохранение…'):tr('შენახულია','Saved','Сохранено'))
 }
 function refresh(){document.querySelectorAll('.sync-state').forEach(el=>el.textContent=status())}
 function saveProfile(){
  if(!user)return false
  try{
   const guest=JSON.parse(localStorage.getItem('wamoLive1')||'{}')
   localStorage.setItem('wamoLive1',JSON.stringify({...guest,theme:db.theme,lang:db.lang}))
  }catch{}
  const snapshot=structuredClone({owner:user.id,dob,...(gender?{gender}:{}),name:db.name,saved:db.saved,dates:db.dates})
  pending++;refresh()
  queue=queue.then(async()=>{
   try{
    const result=await request('',{...snapshot,version})
    version=result.version;age=result.age;failure=''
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
  const intro={
   register:tr('შექმენი ანგარიში და დაიწყე ახალი თავგადასავალი.','Create an account and start your next adventure.','Создайте аккаунт и начните новое приключение.'),
   login:tr('მოხარული ვართ შენი დაბრუნებით.','Welcome back.','Рады вашему возвращению.'),
   forgot:tr('შეიყვანე ელფოსტა პაროლის აღსადგენად.','Enter your email to reset your password.','Введите почту для восстановления пароля.'),
   reset:tr('შეიყვანე ელფოსტაზე მიღებული კოდი და ახალი პაროლი.','Enter the code from your email and a new password.','Введите код из письма и новый пароль.'),
   verify:tr('შეიყვანე ელფოსტაზე მიღებული კოდი.','Enter the code sent to your email.','Введите код, отправленный на вашу почту.')
  }
  modal(L[mode],`<div class="auth-heading"><img src="/assets/logo.svg" alt="წამო"><h1>${L[mode]}</h1><p>${intro[mode]||''}</p></div>
   ${['register','login'].includes(mode)?'<button class="google" onclick="accounts.google(this)"><img src="/assets/google.svg" alt="">'+tr('Google-ით გაგრძელება','Continue with Google','Продолжить с Google')+'</button><div class="auth-divider">'+tr('ან','OR','ИЛИ')+'</div>':''}<form id="identity">
   <p class="auth-intro">${intro[mode]||''}</p>
   <label>Email<input type="email" name="email" value="${safe(email)}" autocomplete="email" placeholder="name@example.com" required></label>
   ${code?`<label>${tr('კოდი','Code','Код')}<input name="otp" inputmode="numeric" autocomplete="one-time-code" required></label>`:''}
   ${password?`<label>${tr('პაროლი','Password','Пароль')}<input name="password" type="password" autocomplete="${mode==='login'?'current-password':'new-password'}" minlength="8" maxlength="128" required>${mode==='login'?'':`<span class="auth-hint">${tr('8–128 სიმბოლო','8–128 characters','8–128 символов')}</span>`}</label>`:''}
   <p role="alert">${safe(notice)}</p><button class="cta">${L[mode]}</button></form>`+
   `<div class="auth-actions">${mode==='login'?btn(L.forgot,"accounts.open('forgot')")+`<div><span>${tr('არ გაქვს ანგარიში?','New to Wamo?','Нет аккаунта?')}</span>${btn(L.register,"accounts.open('register')")}</div>`:`<div><span>${mode==='register'?tr('უკვე გაქვს ანგარიში?','Already have an account?','Уже есть аккаунт?'):''}</span>${btn(L.login,"accounts.open('login')")}</div>`}`+
   (code?btn(L.resend,"accounts.resend('"+mode+"')"):'')+'</div>')
  sheet.querySelector('.between .circle').setAttribute('aria-label',tr('დახურვა','Close','Закрыть'))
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
 let dob="",gender="",visible=false,shareId="",age=null,hasPhoto=false,editing=false,unavailable=false
 function gate(){
  if(unavailable)return box(btn(tr('სცადე ხელახლა','Retry sign-in','Повторить вход'),'location.reload()','cta'))
  const L=labels()
  const choices=languages()
  if(!user)return `<main class="welcome-card" data-page="login">
   <div class="welcome-photo"><img src="/assets/dinner.jpg" alt=""><img class="brandmark" src="/assets/logo.svg" alt="Wamo"></div>
   <h1 lang="ka">წამო</h1>
   ${preview.get('signin')==='retry'?'<p role="alert">'+googleRetry()+'</p>':''}
   ${btn('<img src="/assets/google.svg" alt="" width="20" height="20">'+tr('Google-ით გაგრძელება','Continue with Google','Продолжить с Google'),'accounts.google(this)','google')}
   ${btn(L.register,"accounts.open('register')",'cta')}
   ${btn(L.login,"accounts.open('login')",'pill')}${choices}</main>`
  if(dob&&!editing)return ''
  return `<main data-page="setup" class="welcome-card setup-card"><h1>${dob?tr("პროფილის შეცვლა","Edit profile","Изменить профиль"):tr("შექმენი პროფილი","Set up your profile","Создайте профиль")}</h1>
  <form id="firstProfile" onsubmit="event.preventDefault();accounts.finish(this)">
  <div class="avatar-zone">
   <label class="portrait-picker">
    <span class="avatar-ring"><img alt="" ${hasPhoto?'src="/api/avatar"':'hidden'}><span class="avatar-camera">${icon('camera')}</span></span>
    <span class="photo-caption">${photoLabel(hasPhoto)}</span>
    <input type="file" accept="image/jpeg,image/png,image/webp" onchange="accounts.photo(this)">
   </label>
   <small class="photo-optional" ${hasPhoto?'hidden':''}>${tr('არასავალდებულო','Optional','По желанию')}</small>
   <button type="button" class="remove-photo" ${hasPhoto?'':'hidden'} onclick="accounts.clearPhoto(this.form)">${tr('ფოტოს წაშლა','Remove photo','Убрать фото')}</button>
  </div>
  <label>${tr('სახელი','Display name','Имя')} <span class="required-mark" aria-hidden="true">*</span>
   <span class="setup-field">${icon('user')}<input name="nickname" autocomplete="nickname" maxlength="80" value="${safe(db.name)}" required placeholder="${tr('შენი სახელი','Your name','Ваше имя')}"></span>
  </label>
  ${!dob||page==='settings'?`<label>${dobLabel()} <span class="required-mark" aria-hidden="true">*</span><span class="setup-field">${icon('cake')}<input type="date" name="dob" autocomplete="bday" value="${safe(dob)}" required max="${today()}" aria-describedby="birthday-hint"></span><small id="birthday-hint">${icon('lock-keyhole')}${tr('დაბადების თარიღს მხოლოდ შენ ხედავ.','Only you can see your birthday.','Дату рождения видите только вы.')}</small></label>`:''}
  <label>${tr('სქესი','Gender','Пол')} <span class="required-mark" aria-hidden="true">*</span><span class="setup-field">${icon('user-round')}<select name="gender" required>
  <option value="" disabled ${gender?'':'selected'}>${tr('აირჩიე სქესი','Select gender','Выберите пол')}</option>
  <option value="male" ${gender==='male'?'selected':''}>${tr('მამრობითი','Male','Мужской')}</option>
  <option value="female" ${gender==='female'?'selected':''}>${tr('მდედრობითი','Female','Женский')}</option></select></span></label>
  ${dob||couples.linked?'':`<label>${tr('პარტნიორი','Partner','Партнёр')} <small>· ${tr('არასავალდებულო','Optional','По желанию')}</small><span class="setup-field">${icon('heart')}<select name="partner">
  <option value="">${tr('მოგვიანებით','Skip for now','Позже')}</option>
  <option value="invite">${tr('მოწვევა','Invite my partner','Пригласить партнёра')}</option>
  <option value="accept">${tr('კოდის შეყვანა','I have a code','У меня есть код')}</option></select></span></label>`}
  ${version===0?`<small class="profile-notice">${tr('შენი სახელი და ფოტო საჯარო იქნება. ხილვადობის შეცვლა პარამეტრებში შეგიძლია.','Your name and photo will be public. You can change this in Settings.','Имя и фото будут публичными. Видимость можно изменить в настройках.')}</small>`:''}
  <p role="alert"></p><button type="submit" class="cta">${dob?tr('შენახვა','Save changes','Сохранить'):tr('გაგრძელება','Continue','Продолжить')}${icon(dob?'check':'arrow-right')}</button></form>
  ${dob?btn(tr('გაუქმება','Cancel','Отмена'),'accounts.edit(false)'):btn(L.logout,'accounts.logout()')}</main>`
 }
 function photoLabel(active){
  return active?tr('ფოტოს შეცვლა','Change photo','Сменить фото'):tr('ფოტოს დამატება','Add photo','Добавить фото')
 }
 function showPhoto(form,data){
  const img=form.querySelector('.avatar-ring img')
  img.hidden=!data
  if(data)img.src=data
  else img.removeAttribute('src')
  form.querySelector('.photo-caption').textContent=photoLabel(!!data)
  form.querySelector('.photo-optional').hidden=!!data
  form.querySelector('.remove-photo').hidden=!data
 }
 function clearPhoto(form){
  form.querySelector('[role=alert]').textContent=''
  form.imageData=''
  form.querySelector('input[type=file]').value=''
  showPhoto(form,null)
 }
 async function photo(input){
  const file=input.files[0],form=input.form,button=form.querySelector('.cta')
  if(!file)return
  button.disabled=true
  form.querySelector('[role=alert]').textContent=''
  try{
   if(file.size>20000000||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error()
   const img=await createImageBitmap(file),c=document.createElement('canvas'),n=Math.min(img.width,img.height)
   c.width=c.height=384
   c.getContext('2d').drawImage(img,(img.width-n)/2,(img.height-n)/2,n,n,0,0,384,384)
   img.close()
   if(input.files[0]!==file)return
   const data=c.toDataURL('image/jpeg',.86)
   form.imageData=data.split(',')[1];showPhoto(form,data)
  }catch{input.value='';form.querySelector('[role=alert]').textContent=tr('აირჩიე JPG, PNG ან WebP ფოტო (20 მბ-მდე).','Choose a JPG, PNG or WebP under 20 MB.','Выберите JPG, PNG или WebP до 20 МБ.')}
  finally{button.disabled=false}
 }
 async function finish(form){
  const f=form.elements,button=form.querySelector('.cta'),name=f.nickname.value.trim()
  const partner=f.partner?.value
  button.disabled=true
  try{
   await queue
   if(!name||name.length>80)throw Error('Enter a name up to 80 characters.')
   const result=await request('',{owner:user.id,version,name,dob:f.dob?.value??dob,gender:f.gender.value,photo:form.imageData,saved:db.saved,dates:db.dates})
   const first=!dob
   dob=f.dob?.value??dob;gender=f.gender.value;age=result.age;visible=result.is_public;shareId=result.share_id;db.name=name;version=result.version;editing=false;failure=''
   if(form.imageData!==undefined)hasPhoto=!!form.imageData
   if(partner)history.replaceState(null,'','/#profile')
   if(first)await liveWamo.sync()
   liveWamo.render()
   if(partner)couples.open(partner)
  }catch(e){form.querySelector('[role=alert]').textContent=e.message}
  finally{button.disabled=false}
 }
 const googleRetry=()=>tr('Google-ით შესვლა ვერ დასრულდა. სცადე ხელახლა ამავე ჩანართში ან შედი ელფოსტით.','Google sign-in was interrupted. Retry in this tab or sign in with email.','Вход через Google прерван. Повторите в этой вкладке или войдите по почте.')
 let googleAttempt
 function resetGoogle(){
  googleAttempt?.abort()
  googleAttempt=null
  document.querySelectorAll('button.google').forEach(b=>b.disabled=false)
 }
 // Safari may restore the disabled button and old JS state from its back/forward cache.
 window.addEventListener('pagehide',resetGoogle)
 window.addEventListener('pageshow',event=>{if(event.persisted)resetGoogle()})
 async function google(){
  if(googleAttempt)return
  const attempt=googleAttempt=new AbortController()
  document.querySelectorAll('button.google').forEach(b=>b.disabled=true)
  const timeout=setTimeout(()=>attempt.abort(),30000)
  try{
   const r=await fetch('/api/google',{method:'POST',headers:{'X-Wamo':'1'},credentials:'same-origin',cache:'no-store',redirect:'error',signal:attempt.signal})
   if(!r.ok)throw Error()
   const {url}=await r.json()
   if(attempt===googleAttempt)location.assign(url)
  }catch{
   if(attempt===googleAttempt){resetGoogle();toast(googleRetry())}
  }finally{clearTimeout(timeout)}
 }
 function panel(){
  const initials=db.name.trim().split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]).join('').toUpperCase()
  const label=tr('პარამეტრები','Settings','Настройки')
  return `<section class="person">
   <div class="person-cover">${round('settings','settings',label,'person-gear')}</div>
   <div class="person-face">${hasPhoto?'<img src="/api/avatar" alt="">':safe(initials)||icon('user')}</div>
   <h1>${safe(db.name)}</h1>
   <div class="profile-actions">${btn(icon('pencil')+tr('პროფილის შეცვლა','Edit profile','Изменить профиль'),'accounts.edit()','person-edit')}${link('settings',icon('settings')+label,'settings-link')}</div>
   <div class="person-links">
   ${link('favorites',`<span class="icon-label">${icon('heart')}<b class="icon-count">${db.saved.length}</b></span><small>${tr('ფავორიტები','Favorites','Избранное')}</small>`)}
   ${link('calendar',`<span class="icon-label">${icon('calendar-days')}<b class="icon-count">${db.dates.length}</b></span><small>${tr('ჩემი პაემნები','My dates','Мои свидания')}</small>`)}
   </div></section>`
 }
 const dobLabel=()=>tr('დაბადების თარიღი','Date of birth','Дата рождения')
 const passwordLabel=()=>tr('პაროლის შეცვლა','Change password','Сменить пароль')
 const emailLabel=()=>tr('ელფოსტის შეცვლა','Change email','Сменить почту')
 function security(action,newEmail=''){
  const pass=action==='password',code=action==='confirmEmail'
  const show=tr('პაროლის ჩვენება','Show password','Показать пароль')
  const hide=tr('პაროლის დამალვა','Hide password','Скрыть пароль')
  function passwordField(name,title){
   return `<div class="pw-group"><label for="pw-${name}">${title}</label>
    <div class="pw-field"><input id="pw-${name}" name="${name}" type="password" required autocomplete="${name==='currentPassword'?'current-password':'new-password'}" ${name==='newPassword'?'minlength="8" maxlength="128" aria-describedby="pw-rule"':''}>
    <button type="button" class="pw-eye" aria-label="${show}" aria-controls="pw-${name}">${icon('eye')}</button></div></div>`
  }
  const fields=()=>`<div class="password-fields">
    ${passwordField('currentPassword',tr('მიმდინარე პაროლი','Current password','Текущий пароль'))}
    ${passwordField('newPassword',tr('ახალი პაროლი','New password','Новый пароль'))}
    <small id="pw-rule">${icon('info')}<span>${tr('გამოიყენე 8–128 სიმბოლო','Use 8–128 characters','Используйте 8–128 символов')}</span></small>
    ${passwordField('repeat',tr('გაიმეორე ახალი პაროლი','Confirm new password','Повторите новый пароль'))}
    </div>`
  modal(pass?passwordLabel():emailLabel(),`<form id="security-form">`+
   (pass?fields():
   (code?input('otp',tr('ელფოსტაზე მიღებული კოდი','Code sent to your new email','Код из письма')):input('newEmail',tr('ახალი ელფოსტა','New email','Новая почта'),'email')))+
   `<p role="alert"></p><button class="cta">${code?labels().verify:pass?passwordLabel():emailLabel()}</button></form>`+
   (pass?btn(labels().forgot,"accounts.open('forgot')","pw-forgot"):''))
  const form=$('#security-form')
  if(pass){
   const heading=sheet.querySelector('.between h2')
   heading.insertAdjacentHTML('afterbegin',`<span>${icon('key-round')}</span>`)
   sheet.querySelector('.between .circle').setAttribute('aria-label',tr('დახურვა','Close','Закрыть'))
   icons()
   for(const toggle of form.querySelectorAll('.pw-eye')){
    const input=toggle.previousElementSibling
    toggle.onclick=()=>{
     const reveal=input.type==='password'
     input.type=reveal?'text':'password'
     toggle.setAttribute('aria-label',reveal?hide:show)
     toggle.innerHTML=icon(reveal?'eye-off':'eye')
     icons()
    }
   }
   form.oninput=()=>{form.querySelector('[role=alert]').textContent=''}
  }
  form.onsubmit=async e=>{
   e.preventDefault()
   const data=Object.fromEntries(new FormData(form)),button=form.querySelector('.cta')
   button.disabled=true
   try{
    if(pass&&data.repeat!==data.newPassword)throw Error(tr('პაროლები არ ემთხვევა','Passwords do not match','Пароли не совпадают'))
    delete data.repeat
    if(code)data.newEmail=newEmail
    const result=await request(action,{owner:user.id,...data})
    if(result.code)return security('confirmEmail',data.newEmail)
    if(result.link)return modal(labels().verify,`<p>${tr('შეამოწმე ორივე საფოსტო ყუთი და მიჰყევი ინსტრუქციას.','Check both inboxes and follow the verification instructions. Reload after confirming.','Проверьте оба почтовых ящика и подтвердите смену адреса.')}</p>`)
    if(code)return changed()
    sheet.close();toast(tr('პაროლი შეიცვალა','Password changed','Пароль изменён'))
   }catch(err){form.querySelector('[role=alert]').textContent=err.message}
   finally{button.disabled=false}
  }
 }
 async function visibility(value,button){
  if(value===visible)return
  button.disabled=true
  try{
   const r=await fetch('/api/visibility',{method:'PUT',headers:{'Content-Type':'application/json','X-Wamo':'1'},body:JSON.stringify({owner:user.id,visible:value})})
   const result=await r.json()
   if(!r.ok)throw Error(result.error)
   visible=result.is_public;shareId=result.share_id;render(false)
  }catch(e){button.disabled=false;toast(e.message)}
 }
 function privacy(){
  const url=location.origin+'/p/'+shareId
  return box(`<h2>${tr('პროფილის ხილვადობა','Profile visibility','Видимость профиля')}</h2>
   <div class="visibility">${[tr('პირადი','Private','Личный'),tr('საჯარო','Public','Публичный')].map((text,i)=>`<button aria-pressed="${!!i===visible}" onclick="accounts.visibility(${!!i},this)">${icon(i?'globe':'lock')}${text}</button>`).join('')}</div>
   <p>${tr('საჯარო ბმულზე მხოლოდ სახელი და ფოტო გამოჩნდება. ელფოსტა, ასაკი და გეგმები პირადია.','Anyone with a public link can see your name and photo only. Your email, birthday, age and plans stay private.','По публичной ссылке видны только имя и фото. Почта, дата рождения, возраст и планы скрыты.')}</p>
   ${visible?`<a class="entry" href="${url}" target="_blank" rel="noopener">${icon('external-link')}${tr('პროფილის ნახვა','View public profile','Открыть профиль')}</a>
   <div class="pref-copy"><input readonly aria-label="Profile link" onclick="this.select()" value="${url}">${btn(icon("copy")+tr("კოპირება","Copy","Копировать"),"accounts.copyLink(this)")}</div>`:`<small>${tr('პირად რეჟიმში ძველი ბმული გაუქმდება.','Switching to private disables the old link.','Личный режим отключает прежнюю ссылку.')}</small>`}`,'private-info')
 }
 const prefKey=k=>'wamo:prefs:1:'+user?.id+':'+k
 function option(k){
  try{return localStorage.getItem(prefKey(k))==='1'}catch{return false}
 }
 function toggle(k,b){
  const value=!option(k)
  try{localStorage.setItem(prefKey(k),value?'1':'0')}catch{return toast(tr('ვერ შეინახა','Could not save','Ошибка сохранения'))}
  b.setAttribute('aria-checked',String(k==='reduce'?value:!value))
  document.documentElement.classList.toggle('reduce-motion',option('reduce'))
 }
 function resetFilters(){
  if(!confirm(tr('გავასუფთაო ამ მოწყობილობაზე შენახული ყველა ფილტრი?','Reset all saved filters on this device?','Сбросить все фильтры на устройстве?')))return
  for(const scope of ['catalog','random','archive','favorites','community'])localStorage.removeItem('wamo:filters:1:'+user.id+':'+scope)
  location.reload()
 }
 async function copyLink(b){
  const field=b.previousElementSibling
  try{await navigator.clipboard.writeText(field.value);toast(tr('ბმული დაკოპირდა','Link copied','Ссылка скопирована'))}
  catch{field.select();toast(tr('დააკოპირე მონიშნული ბმული','Copy the selected link','Скопируйте выделенную ссылку'))}
 }
 function settings(){
  const row=(k,i,t)=>`<button class="pref-switch" role="switch" aria-checked="${k==='reduce'?option(k):!option(k)}" onclick="accounts.toggle('${k}',this)">${icon(i)}<span>${t}</span><i></i></button>`
  return `<div class="prefs"><div class="settings-title">${round('profile','arrow-left',tr('პროფილი','Profile','Профиль'))}<h1>${tr('პარამეტრები','Settings','Настройки')}</h1></div>
   <button class="pref-person" onclick="accounts.edit()"><span>${hasPhoto?'<img src="/api/avatar" alt="">':icon('user-round')}</span><div>${safe(db.name)}<small>${tr('პროფილის შეცვლა','Edit profile','Изменить профиль')}</small></div>${icon('pencil')}</button>`+
   box(`<h2>${tr('პირადი ინფორმაცია','Private details','Личные данные')}</h2>
   <div class="private-row">${icon('mail')}<div><small>${tr('ელფოსტა','Email','Почта')}</small><b>${safe(user.email)}</b></div></div>
   <div class="security-actions">${btn(emailLabel(),"accounts.security('emailChange')")}${btn(passwordLabel(),"accounts.security('password')")}</div>
   <div class="private-row">${icon('cake')}<div><small>${dobLabel()}</small><b>${safe(dob)}</b><small>${tr('ასაკი','Age','Возраст')}</small><b>${age}</b></div>
   ${btn(tr('შეცვლა','Edit','Изменить'),'accounts.edit()')}</div>`,'private-info')+
   box(entry('subscription','crown',tr('წევრობა','Membership','Подписка'))+entry('couple','heart',tr('წყვილის ანგარიში','Partner settings','Настройки пары'))+entry('archive','images',tr('ჩემი არქივი','My archive','Мой архив')),'pref-links')+
   privacy()+
   box(`<h2>${tr('შეტყობინებები','Notifications','Уведомления')}</h2><p>${tr('აირჩიე, რა გამოჩნდეს აპის შეტყობინებებში ამ მოწყობილობაზე.','Choose what appears in the notification list on this device.','Что показывать в уведомлениях приложения на этом устройстве.')}</p>`+
    row('dates','calendar-days',tr('პაემნები','Dates','Свидания'))+row('saved','heart',tr('რჩეულები','Favorites','Избранное'))+row('offers','ticket-percent',tr('შეთავაზებები','Offers','Предложения')),'pref-links')+
   box(`<h2>${tr('გარეგნობა','Appearance','Оформление')}</h2>
    <div class="pref-line">${tr('ენა','Language','Язык')}${languages()}</div><div class="pref-line">${tr('თემა','Theme','Тема')}${themes()}</div>`,'pref-links')+
   box(`<h2>${tr('ამ მოწყობილობაზე','On this device','На этом устройстве')}</h2>`+
    row('reduce','wind',tr('ნაკლები ანიმაცია','Reduce motion','Меньше анимации'))+
    row('weather','cloud-sun',tr('ამინდი ზედა ზოლში','Weather in header','Погода в шапке'))+
    row('location','locate-fixed',tr('მდებარეობის ავტომატური მოთხოვნა','Automatic location requests','Автозапрос геопозиции'))+
    `<p>${tr('გამორთვისას რუკაზე მდებარეობას ხელით მიუთითებ. ბრაუზერის ნებართვა უცვლელი რჩება.','When off, request your location manually on the map. Browser permissions stay unchanged.','При отключении запросите позицию на карте вручную. Разрешения браузера не изменятся.')}</p>`+
    btn(icon('rotate-ccw')+tr('ფილტრების გასუფთავება','Reset saved filters','Сбросить фильтры'),'accounts.resetFilters()','pref-reset'),'pref-links')+
   box(`<p class="sync-state">${safe(status())}</p>`+
    (guest&&(guest.saved.length||guest.dates.length)?btn(tr('სტუმრის გეგმების კოპირება','Copy guest favorites and dates','Скопировать данные гостя'),'accounts.copyGuest()'):'')+
    (failure?btn(tr('თავიდან ცდა','Retry save','Повторить сохранение'),'accounts.saveProfile()'):'')+
    btn(icon('log-out')+labels().logout,'accounts.logout()','sign-out'),'private-info')+'</div>'
 }
 return {option,toggle,resetFilters,copyLink,settings,visibility,security,isBirthday:day=>!!user&&!!dob&&dob.slice(5,10)===day.slice(5,10),get hasPhoto(){return hasPhoto},get viewer(){return user?.id},get ready(){return !!user&&!!dob&&!editing},gate,clearPhoto,photo,finish,google,edit(v=true){editing=v;liveWamo.render(false)},error(){unavailable=true},init,open,panel,saveProfile,local:()=>user?`<span class="sync-state">${safe(status())}</span>`:'',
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
