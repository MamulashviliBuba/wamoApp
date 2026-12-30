const origin='https://wamoapp.onrender.com'
const endpoint='https://ep-frosty-bread-bgnbhna0.neonauth.c-9.eu-central-1.aws.neon.tech/neondb/auth/'
const upstream='__Secure-neon-auth.session_token'
const cookie='__Host-wamo'
module.exports=function accounts(api,db,fail,request=fetch,cloud=true){
 const attempts=new Map()
 function guard(req){
  const local=!cloud&&/^(127\.0\.0\.1|localhost):\d+$/.test(req.headers.host)&&req.headers.origin==='http://'+req.headers.host
  if((!local&&req.headers.origin!==origin)||req.headers['x-wamo']!=='1')fail(403,'Invalid origin')
 }
 async function auth(req,res,path,body){
  const token=req.headers.cookie?.split(/; */).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)
  if(!body&&!token)return null
  const headers={origin}
  if(token)headers.cookie=upstream+'='+token
  if(body)headers['content-type']='application/json'
  const r=await request(endpoint+path,{headers,method:body?'POST':'GET',body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(15000)}).catch(()=>fail(503,'Account service unavailable'))
  const data=await r.json().catch(()=>fail(503,'Account service unavailable'))
  if(!r.ok){
   if(data?.code==='EMAIL_NOT_VERIFIED')return {verify:true}
   if(r.status===429)fail(429,'Please wait before trying again.')
   fail(r.status>=500?503:400,'Check your details or request a new code.')
  }
  const set=r.headers.getSetCookie().find(v=>v.startsWith(upstream+'='))
  if(set||path==='sign-out'){
   const value=path==='sign-out'?'':set.split(';')[0].slice(upstream.length+1)
   res.header('Set-Cookie',cookie+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+(value?604800:0))
  }
  if(path==='sign-in/email'&&!set)fail(503,'Session unavailable')
  return data
 }
 api.post('/api/account/:action',async(req,res)=>{
  guard(req)
  const action=req.params.action
  if(action==='logout'){await auth(req,res,'sign-out',{});return {ok:true}}
  const now=Date.now()
  for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k)
  const ip=req.headers['x-forwarded-for']?.split(',').pop().trim()||req.ip
  const item=attempts.get(ip)||{until:now+600000,n:0}
  attempts.set(ip,item)
  if(++item.n>25)fail(429,'Try again in ten minutes.')
  if(['password','emailChange','confirmEmail'].includes(action)){
   const u=await user(req,res)
   const {owner,currentPassword,newPassword,newEmail,otp}=req.body||{}
   if(!u||u.id!==owner)fail(401,'Sign in again')
   if(action==='password'){
    if(!currentPassword||typeof currentPassword!=='string'||typeof newPassword!=='string'||newPassword.length<8||newPassword.length>128||currentPassword===newPassword)fail(400,'Use a different password with 8–128 characters.')
    await auth(req,res,'change-password',{currentPassword,newPassword,revokeOtherSessions:true})
    return {ok:true}
   }
   if(typeof newEmail!=='string'||newEmail.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)||newEmail.toLowerCase()===u.email.toLowerCase())fail(400,'Enter a different email address.')
   if(action==='confirmEmail'){
    if(typeof otp!=='string'||!otp.trim())fail(400,'Enter the verification code.')
    await auth(req,res,'email-otp/change-email',{newEmail,otp})
    return {ok:true}
   }
   try{
    await auth(req,res,'change-email',{newEmail,callbackURL:origin+'/#settings'})
    return {link:true}
   }catch(e){
    if(e.statusCode!==400)throw e
    await auth(req,res,'email-otp/request-email-change',{newEmail})
    return {code:true}
   }
  }
  const {email,password,otp}=req.body||{}
  const name='Wamo member'
  if(typeof email!=='string'||email.length>254||!email.includes('@'))fail(400,'Check email')
  const options={
   register:['sign-up/email',{name,email,password}],login:['sign-in/email',{email,password}],
   verify:['email-otp/verify-email',{email,otp}],forgot:['email-otp/request-password-reset',{email}],
   reset:['email-otp/reset-password',{email,otp,password}],resend:['email-otp/send-verification-otp',{email,type:'email-verification'}]
  }
  if(!Object.hasOwn(options,action))fail(404,'Unknown action')
  if(['register','login','reset'].includes(action)&&(typeof password!=='string'||password.length<8||password.length>128))fail(400,'Use 8–128 characters.')
  if(action==='register'&&(typeof name!=='string'||!name.trim()||name.length>80))fail(400,'Check name')
  const data=await auth(req,res,...options[action])
  return {verify:action==='register'||data?.verify===true}
 })
 async function user(req,res){
  const session=await auth(req,res,'get-session')
  return session?.user?.emailVerified?session.user:null
 }
 const challenge=/^__Secure-neon-auth\.session_chall[ae]nge=/
 const flags='; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='
 const headers={origin,'x-neon-auth-proxy':'fastify'}
 const retry='/?signin=retry'
 const challengeCookies=req=>(req.headers.cookie||'').split(/; */).filter(c=>challenge.test(c)&&!c.endsWith('='))
 const clearChallenges=['session_challenge','session_challange'].map(name=>'__Secure-neon-auth.'+name+'='+flags+0)
 const proxyHeaders=req=>({...headers,...(req.headers['user-agent']?{'user-agent':req.headers['user-agent']}:{})})
 api.post('/api/google',async(req,res)=>{
  guard(req)
  const r=await request(endpoint+'sign-in/social',{method:'POST',headers:{...proxyHeaders(req),'content-type':'application/json'},redirect:'manual',signal:AbortSignal.timeout(15000),
   body:JSON.stringify({provider:'google',callbackURL:origin+'/account/callback',errorCallbackURL:origin+'/account/callback',disableRedirect:true})}).catch(()=>fail(503,'Google sign-in unavailable'))
  const data=await r.json().catch(()=>null)
  const cookies=r.headers.getSetCookie().filter(c=>challenge.test(c)).map(c=>c.split(';')[0]+flags+600)
  if(!r.ok||!cookies.length||!URL.canParse(data?.url))fail(503,'Google sign-in unavailable')
  const next=new URL(data.url)
  if(next.username||next.password||![new URL(endpoint).origin,'https://accounts.google.com'].includes(next.origin))fail(503,'Google sign-in unavailable')
  // Expire obsolete cookie spellings if the provider now sets only one of them.
  res.header('Set-Cookie',[...cookies,...clearChallenges.filter(old=>!cookies.some(c=>c.split('=')[0]===old.split('=')[0]))])
  return {url:next.href}
 })
 api.get('/account/callback',async(req,res)=>{
  const verifier=req.query.neon_auth_session_verifier
  const cookies=challengeCookies(req)
  const interrupted=()=>res.header('Set-Cookie',clearChallenges).redirect(retry)
  if(!cookies.length||req.query.error||typeof verifier!=='string'||!verifier)return interrupted()
  try{
   const r=await request(endpoint+'get-session?neon_auth_session_verifier='+encodeURIComponent(verifier),{
    headers:{...proxyHeaders(req),cookie:cookies.join('; ')},redirect:'error',signal:AbortSignal.timeout(15000)})
   const set=r.headers.getSetCookie().find(c=>c.startsWith(upstream+'='))
   const data=await r.json()
   const token=set?.split(';')[0].slice(upstream.length+1)
   if(!r.ok||!token||!data?.user?.emailVerified)return interrupted()
   res.header('Set-Cookie',[cookie+'='+token+flags+604800,...clearChallenges])
   return res.redirect('/')
  }catch{return interrupted()}
 })
 api.get('/api/avatar',async(req,res)=>{
  const u=await user(req,res)
  if(!u)fail(401,'Sign in')
  const {rows}=await db.query('SELECT avatar FROM wamo.profiles WHERE owner=$1',[u.id])
  if(!rows[0]?.avatar?.length)fail(404,'No photo')
  return res.type('image/jpeg').send(rows[0].avatar)
 })
 require('./advice.cjs')(api,db,fail,user,guard)
 require('./stories.cjs').routes(api,db,fail,user,guard)
 require('./billing.cjs').routes(api,db,fail,user,guard)
 require('./couples.cjs')(api,db,fail,user,guard)
 api.put('/api/visibility',async(req,res)=>{
  guard(req)
  const u=await user(req,res)
  if(!u||u.id!==req.body?.owner)fail(401,'Sign in again')
  if(typeof req.body.visible!=='boolean')fail(400,'Choose visibility')
  const result=await db.query(`UPDATE wamo.profiles SET is_public=$2,
    share_id=CASE WHEN $2 THEN share_id ELSE gen_random_uuid() END
    WHERE owner=$1 AND dob IS NOT NULL RETURNING is_public,share_id`,[u.id,req.body.visible])
  return result.rows[0]||fail(409,'Complete your profile first')
 })
 api.get('/p/:id',async(req,res)=>{
  const {id}=req.params
  if(!/^[a-f0-9-]{36}$/.test(id))fail(404,'Profile unavailable')
  const {rows}=await db.query("SELECT data->>'name' AS name,avatar FROM wamo.profiles WHERE share_id=$1 AND is_public",[id])
  if(!rows.length)fail(404,'Profile unavailable')
  const {name,avatar}=rows[0]
  const photo=avatar?.length?'data:image/jpeg;base64,'+avatar.toString('base64'):'/assets/logo.svg'
  const escaped=name.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  return res.header('X-Robots-Tag','noindex, nofollow').header('Content-Security-Policy',"default-src 'none'; img-src 'self' data:; style-src 'self'; font-src 'self'").type('text/html; charset=utf-8').send(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Wamo</title><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/live.css"></head><body><main class="welcome-card"><section class="person"><div class="person-cover"></div><div class="person-face"><img alt="" src="${photo}"></div><h1>${escaped}</h1><a href="/" class="pill">Wamo</a></section></main></body></html>`)
 })
 api.get('/api/account',async(req,res)=>{
  const u=await user(req,res)
  if(!u)return {user:null}
  const {rows}=await db.query('SELECT version,data,dob::text AS dob,extract(year FROM age(current_date,dob))::int AS age,is_public,share_id,octet_length(avatar)>0 AS photo FROM wamo.profiles WHERE owner=$1',[u.id])
  return {user:{id:u.id,email:u.email},...(rows[0]||{version:0,data:{name:u.name==='Wamo member'?'':u.name,saved:[],dates:[]}})}
 })
 api.put('/api/account',{bodyLimit:1100000},async(req,res)=>{
  guard(req)
  const u=await user(req,res)
  if(!u||req.body?.owner!==u.id)fail(401,'Sign in again')
  const {version,name,saved,dates}=req.body
  if(typeof name!=='string'||name.length>150||!Array.isArray(saved)||!saved.every(x=>typeof x==='string')||
    !Array.isArray(dates)||!dates.every(x=>typeof x?.when==='string'&&(!x.stops||Array.isArray(x.stops)&&x.stops.every(s=>s&&Number.isInteger(s.minutes)&&Number.isInteger(s.travel)&&(s.budget===null||Number.isInteger(s.budget)))))||!Number.isInteger(version))fail(400,'Invalid profile')
  const {dob,gender,photo}=req.body
  if((version===0||gender!==undefined)&&!['male','female'].includes(gender))fail(400,'Choose a valid gender')
  const date=new Date(dob+'T00:00:00Z'),now=new Date()
  if(typeof dob!=='string'||!/^\d{4}-\d\d-\d\d$/.test(dob)||!Number.isFinite(+date)||date.toISOString().slice(0,10)!==dob||date>now||now.getUTCFullYear()-date.getUTCFullYear()>120)fail(400,'Enter a valid date of birth')
  if(!name.trim())fail(400,'Enter your name')
  const data={name:name.trim(),saved,dates}
  if(gender!==undefined)data.gender=gender
  const args=[u.id,data,dob,require('./photos.cjs').picture({photo},fail)]
  const result=version===0?await db.query('INSERT INTO wamo.profiles(owner,data,dob,avatar) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING version,share_id,is_public,extract(year FROM age(current_date,dob))::int AS age',args):
    await db.query('UPDATE wamo.profiles SET data=data || $2::jsonb,dob=$3,age=NULL,avatar=CASE WHEN $5 THEN $4 ELSE avatar END,version=version+1,updated_at=now() WHERE owner=$1 AND version=$6 RETURNING version,share_id,is_public,extract(year FROM age(current_date,dob))::int AS age',[...args,photo!==undefined,version])
  return result.rows[0]||fail(409,'Reload to see newer changes')
 })
 return {user,guard}
}
