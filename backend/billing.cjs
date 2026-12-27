const crypto=require('node:crypto')
const site='https://wamoapp.onrender.com'
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x)
function same(a,b){
 const x=Buffer.from(a||''),y=Buffer.from(b||'')
 return x.length===y.length&&crypto.timingSafeEqual(x,y)
}
function errors(api){
 api.setErrorHandler((e,req,res)=>{
  const code=e.code==='23505'?409:e.statusCode||500
  res.code(code).send({error:code===409?'მონაცემები შეიცვალა. განაახლე გვერდი.':'მოთხოვნა ვერ შესრულდა. სცადე ხელახლა.'})
 })
}
exports.admin=(admin,db,fail)=>admin.register(async a=>{
 errors(a)
 a.get('/plans',async()=> (await db.query('SELECT * FROM wamo.membership_plans ORDER BY months')).rows)
 a.post('/plans',async req=>{
  const {id,revision,months,regular,promo,trial,enabled,available}=req.body||{}
  if(![months,regular,trial].every(Number.isInteger)||months<1||months>120||regular<1||regular>9999999||
    trial<0||trial>365||(promo!==null&&(!Number.isInteger(promo)||promo<1||promo>regular))||
    typeof enabled!=='boolean'||typeof available!=='boolean'||(id!==undefined&&(!uuid(id)||!Number.isInteger(revision))))fail(400)
  const args=[months,regular,promo,trial,enabled,available]
  const result=id?await db.query(`UPDATE wamo.membership_plans SET months=$1,regular=$2,promo=$3,trial=$4,enabled=$5,available=$6,
   revision=revision+1 WHERE id=$7 AND revision=$8 RETURNING *`,[...args,id,revision]):
   await db.query('INSERT INTO wamo.membership_plans(months,regular,promo,trial,enabled,available) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',args)
  return result.rows[0]||fail(409)
 })
})
exports.routes=(api,db,fail,user,guard,env=process.env,request=fetch)=>api.register(async b=>{
 errors(b)
 const {QUICKPAY_API_KEY:key,QUICKPAY_WEBHOOK_SECRET:secret,QUICKPAY_GATEWAY:gateway,BILLING_RUN_SECRET:run,BILLING_TOKEN_KEY:hex,BILLING_MODE:mode}=env
 const ready=Boolean(['test','live'].includes(mode)&&key?.startsWith('qpk_'+mode+'_')&&secret&&run?.length>=32&&
  /^[a-f0-9]{64}$/i.test(hex||'')&&/^[a-z0-9_]+_subscriptions$/.test(gateway)&&gateway!=='paypal_subscriptions')
 const one=async(sql,...args)=>(await db.query(sql,args)).rows[0]
 const owner=async(req,res)=>{
  const u=await user(req,res)
  if(!u?.id||!u.email)fail(401)
  return u
 }
 function seal(value,id,open=false){
  id=mode+':'+id
  const data=Buffer.from(value,open?'base64':'utf8'),iv=open?data.subarray(0,12):crypto.randomBytes(12)
  const c=(open?crypto.createDecipheriv:crypto.createCipheriv)('aes-256-gcm',Buffer.from(hex,'hex'),iv)
  c.setAAD(Buffer.from(id))
  if(open)c.setAuthTag(data.subarray(12,28))
  const out=Buffer.concat([c.update(open?data.subarray(28):data),c.final()])
  return open?out.toString():Buffer.concat([iv,c.getAuthTag(),out]).toString('base64')
 }
 async function quick(path,body,id){
  const headers={Authorization:'Bearer '+key}
  if(body)Object.assign(headers,{'Content-Type':'application/json','Idempotency-Key':id})
  const r=await request('https://api.quickpay.ge/v1/payments'+path,{method:body?'POST':'GET',headers,
   body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(9000)})
  if(!r.ok)fail(502)
  const data=await r.json()
  if(!uuid(data.uuid))fail(502)
  return data
 }
 async function expire(id){
  await one(`UPDATE wamo.memberships SET state='ended',token=NULL WHERE owner=$1 AND
   ((state='pending' AND authorized_at<now()-interval '30 minutes') OR
    (state IN ('trial','active') AND cancelled_at IS NOT NULL AND due<=now()))`,id)
 }
 b.get('/api/membership',async(req,res)=>{
  const u=await owner(req,res)
  await expire(u.id)
  const current=await one(`SELECT id,months,amount,trial,state,due,cancelled_at FROM wamo.memberships
   WHERE owner=$1 AND state!='ended' ORDER BY (state='failed'),authorized_at DESC LIMIT 1`,u.id)
  const plans=(await db.query('SELECT * FROM wamo.membership_plans WHERE enabled AND available ORDER BY months')).rows
  return {plans,current,ready,test:mode==='test'}
 })
 b.post('/api/membership',async(req,res)=>{
  guard(req)
  const u=await owner(req,res),{plan,revision,authorize}=req.body||{}
  if(!ready)fail(503)
  if(authorize!==true||!uuid(plan)||!Number.isInteger(revision))fail(400)
  await expire(u.id)
  const m=await one(`INSERT INTO wamo.memberships(owner,plan,revision,months,amount,trial,terms)
    SELECT $1,id,revision,months,coalesce(promo,regular),trial,'ka-v1' FROM wamo.membership_plans
    WHERE id=$2 AND revision=$3 AND enabled AND available ON CONFLICT DO NOTHING RETURNING *`,u.id,plan,revision)
  if(!m)fail(409)
  try{
   const p=await quick('',{amount:0,tokenize_only:true,currency:'GEL',gateway_slug:gateway,language:'ka',
    customer_email:u.email,description:'წამო · ბარათის დამატება',merchant_order_id:m.id,
    return_url:site+'/#subscription',webhook_url:site+'/api/billing/webhook',
    expires_at:new Date(Date.now()+1800000).toISOString()},m.id)
   if(Number(p.amount)!==0||p.currency!=='GEL'||new URL(p.payment_url).protocol!=='https:')fail(502)
   if(!await one("UPDATE wamo.memberships SET checkout=$1 WHERE id=$2 AND state='pending' RETURNING id",p.uuid,m.id))fail(409)
   return {url:p.payment_url}
  }catch(e){
   await one("UPDATE wamo.memberships SET state='ended' WHERE id=$1 AND state='pending'",m.id)
   throw e
  }
 })
 b.post('/api/membership/cancel',async(req,res)=>{
  guard(req)
  const u=await owner(req,res)
  if(!uuid(req.body?.id))fail(400)
  await one(`UPDATE wamo.memberships SET cancelled_at=now(),token=NULL,
   state=CASE WHEN state='pending' THEN 'ended' ELSE state END
   WHERE owner=$1 AND id=$2 AND cancelled_at IS NULL`,u.id,req.body.id)
  return {ok:true}
 })
 async function settle(p){
  if(!uuid(p.uuid))return
  if(['failed','cancelled','expired'].includes(p.status)){
   await one(`UPDATE wamo.memberships SET state='failed',token=NULL
    WHERE (checkout=$1 AND state='pending') OR (payment=$1 AND state='processing')`,p.uuid)
   return
  }
  if(p.status!=='paid'||p.currency!=='GEL'||p.amount==null)return
  const amount=Math.round(Number(p.amount)*100)
  if(amount===0&&uuid(p.subscription_token)&&uuid(p.merchant_order_id)){
   const start="now()+trial*interval '24 hours'"
   await one(`UPDATE wamo.memberships SET state='trial',token=$3,anchor=${start},due=${start}
    WHERE id=$1 AND checkout=$2 AND state='pending' AND cancelled_at IS NULL
    AND authorized_at>=now()-interval '30 minutes'`,p.merchant_order_id,p.uuid,seal(p.subscription_token,p.merchant_order_id))
  }else if(amount>0){
   await one(`UPDATE wamo.memberships SET state='active',cycle=cycle+1,attempt=NULL,attempted_at=NULL,
    due=((anchor AT TIME ZONE 'Asia/Tbilisi')+make_interval(months=>months*(cycle+1))) AT TIME ZONE 'Asia/Tbilisi'
    WHERE payment=$1 AND state='processing' AND amount=$2`,p.uuid,amount)
  }
 }
 b.register(async hook=>{
  hook.removeContentTypeParser('application/json')
  hook.addContentTypeParser('application/json',{parseAs:'buffer'},(req,body,done)=>done(null,body))
  hook.post('/api/billing/webhook',async req=>{
   if(!ready)fail(503)
   const parts=Object.fromEntries((req.headers['quickpay-signature']||'').split(',').map(s=>s.trim().split('=')))
   if(!Buffer.isBuffer(req.body)||!/^\d{10}$/.test(parts.t)||Math.abs(Date.now()/1000-Number(parts.t))>300||
    !same(parts.v1,crypto.createHmac('sha256',secret).update(parts.t+'.').update(req.body).digest('hex')))fail(401)
   const p=JSON.parse(req.body)
   if(p.event==='payment.'+p.status||['subscription.charged','subscription.failed'].includes(p.event))await settle(p)
   return {ok:true}
  })
 })
 async function renew(){
  // An uncertain POST is held for reconciliation, never blindly submitted again.
  const rows=(await db.query(`SELECT id FROM wamo.memberships WHERE
   (state IN ('trial','active') AND due<=now() AND cancelled_at IS NULL AND token IS NOT NULL)
   OR (state='processing' AND payment IS NOT NULL AND attempted_at<now()-interval '2 minutes')
   ORDER BY attempted_at NULLS FIRST,due LIMIT 25`)).rows
  let errors=0
  for(const {id} of rows){
   try{
    const m=await one(`UPDATE wamo.memberships SET state='processing',attempt=gen_random_uuid(),attempted_at=now(),payment=NULL
     WHERE id=$1 AND state IN ('trial','active') AND due<=now() AND cancelled_at IS NULL AND token IS NOT NULL RETURNING *`,id)
    if(m){
     const token=seal(m.token,m.id,true)
     const p=await quick('/charge',{subscription_token:token,amount:m.amount/100,description:'წამო · '+m.months+' თვე'},m.attempt)
     if(p.currency!=='GEL'||Math.round(Number(p.amount)*100)!==m.amount)fail(502)
     await one('UPDATE wamo.memberships SET payment=$1 WHERE attempt=$2',p.uuid,m.attempt)
     await settle(p)
    }else{
     const row=await one("UPDATE wamo.memberships SET attempted_at=now() WHERE id=$1 AND state='processing' AND payment IS NOT NULL AND attempted_at<now()-interval '2 minutes' RETURNING payment",id)
     if(row)await settle(await quick('/'+row.payment))
    }
   }catch{errors++}
  }
  if(errors||await one("SELECT 1 FROM wamo.memberships WHERE state='processing' AND payment IS NULL AND attempted_at<now()-interval '2 minutes' LIMIT 1"))fail(502)
  return {ok:true}
 }
 b.post('/api/billing/run',async req=>{
  if(!ready||!same(req.headers.authorization,'Bearer '+run))fail(403)
  return renew()
 })
 if(ready){
  let timer,running=false
  b.addHook('onReady',async()=>{
   timer=setInterval(async()=>{
    if(running)return
    running=true
    try{await renew()}catch{console.error('Billing reconciliation required')}finally{running=false}
   },60000)
   timer.unref()
  })
  b.addHook('onClose',async()=>clearInterval(timer))
 }
})
