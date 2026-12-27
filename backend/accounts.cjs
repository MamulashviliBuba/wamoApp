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
  const {email,password,otp,name}=req.body||{}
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
 require('./couples.cjs')(api,db,fail,user,guard)
 api.get('/api/account',async(req,res)=>{
  const u=await user(req,res)
  if(!u)return {user:null}
  const {rows}=await db.query('SELECT version,data FROM wamo.profiles WHERE owner=$1',[u.id])
  return {user:{id:u.id,email:u.email},...(rows[0]||{version:0,data:{name:u.name,saved:[],dates:[]}})}
 })
 api.put('/api/account',{bodyLimit:524288},async(req,res)=>{
  guard(req)
  const u=await user(req,res)
  if(!u||req.body?.owner!==u.id)fail(401,'Sign in again')
  const {version,name,saved,dates}=req.body
  if(typeof name!=='string'||name.length>150||!Array.isArray(saved)||!saved.every(x=>typeof x==='string')||
    !Array.isArray(dates)||!dates.every(x=>typeof x?.when==='string'&&(!x.stops||Array.isArray(x.stops)&&x.stops.every(s=>s&&Number.isInteger(s.minutes)&&Number.isInteger(s.travel)&&(s.budget===null||Number.isInteger(s.budget)))))||!Number.isInteger(version))fail(400,'Invalid profile')
  const args=[u.id,{name,saved,dates}]
  const result=version===0?await db.query('INSERT INTO wamo.profiles(owner,data) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING version',args):
    await db.query('UPDATE wamo.profiles SET data=$2,version=version+1,updated_at=now() WHERE owner=$1 AND version=$3 RETURNING version',[...args,version])
  return result.rows[0]||fail(409,'Reload to see newer changes')
 })
}
