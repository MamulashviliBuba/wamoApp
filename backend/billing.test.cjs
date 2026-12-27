const {test}=require('node:test')
const assert=require('node:assert/strict')
const {randomUUID,createHmac}=require('node:crypto')
const {setup,pool}=require('./local.cjs')
const billing=require('./billing.cjs')
test('Individual trial, immutable terms, authorization, settlement and cancellation',async()=>{
 await setup()
 const pg=pool(),db=await pg.connect(),api=require('fastify')()
 const env={BILLING_MODE:'test',QUICKPAY_API_KEY:'qpk_test_fixture',QUICKPAY_GATEWAY:'tbc_card_subscriptions',
  QUICKPAY_WEBHOOK_SECRET:'fixture',BILLING_TOKEN_KEY:'ab'.repeat(32),BILLING_RUN_SECRET:randomUUID()}
 const checkout=randomUUID(),token=randomUUID(),payment=randomUUID(),alice=randomUUID()
 let order,charges=0
 function fail(statusCode){throw Object.assign(Error(),{statusCode})}
 billing.admin(api,db,fail)
 billing.routes(api,db,fail,async req=>({id:req.headers.owner||alice,email:'test@example.invalid'}),()=>{},env,async(url,opt)=>{
  const p=JSON.parse(opt.body)
  if(url.endsWith('/charge')){
   assert.equal(p.subscription_token,token)
   assert.equal(p.amount,40)
   charges++
   return Response.json({uuid:payment,status:'pending',amount:40,currency:'GEL'},{status:202})
  }
  assert.equal(p.tokenize_only,true)
  assert.equal(p.amount,0)
  order=p.merchant_order_id
  return Response.json({uuid:checkout,amount:0,currency:'GEL',payment_url:'https://qpy.ge/pay/'+checkout})
 })
 const post=(url,payload,headers={})=>api.inject({url,method:'POST',payload,headers})
 const get=async()=> (await api.inject('/api/membership')).json()
 const run=()=>post('/api/billing/run',undefined,{authorization:'Bearer '+env.BILLING_RUN_SECRET})
 const hook=p=>{
  const t=Math.floor(Date.now()/1000)
  const mac=createHmac('sha256','fixture').update(t+'.'+JSON.stringify(p)).digest('hex')
  return post('/api/billing/webhook',p,{'quickpay-signature':'t='+t+',v1='+mac})
 }
 try{
  await db.query('BEGIN')
  const {plans}=await get()
  assert.deepEqual(plans.map(p=>[p.months,p.promo,p.trial]),[[1,1000,7],[3,2700,7],[5,4000,7],[6,4800,7],[12,8400,7]])
  const p=plans[2],body={plan:p.id,revision:p.revision}
  assert.equal((await post('/api/membership',body)).statusCode,400)
  body.authorize=true
  assert.equal((await post('/api/membership',body)).statusCode,200)
  assert.equal((await post('/api/membership',body)).statusCode,409)
  assert.equal((await post('/plans',{...p,promo:5000,available:false})).statusCode,200)
  assert.equal((await get()).plans.length,4)
  const saved={event:'payment.paid',status:'paid',currency:'GEL',uuid:checkout,amount:0,merchant_order_id:order,subscription_token:token}
  assert.equal((await post('/api/billing/webhook',saved)).statusCode,401)
  assert.equal((await hook(saved)).statusCode,200)
  const m=(await get()).current
  assert.equal(m.state,'trial')
  assert.equal(m.amount,4000)
  assert(Math.abs(Date.parse(m.due)-Date.now()-7*86400000)<30000)
  await run()
  assert.equal(charges,0)
  await db.query("UPDATE wamo.memberships SET anchor='2026-01-31 23:00:00+04',due=now() WHERE id=$1",[order])
  await Promise.all([run(),run()])
  assert.equal(charges,1)
  const paid={event:'payment.paid',status:'paid',currency:'GEL',uuid:payment,amount:40}
  await hook({...paid,amount:39})
  assert.equal((await get()).current.state,'processing')
  await hook(paid);await hook(paid);await hook(saved)
  assert.equal((await get()).current.due,'2026-06-30T19:00:00.000Z')
  await post('/api/membership/cancel',{id:order},{owner:'other'})
  assert.equal((await get()).current.cancelled_at,null)
  await post('/api/membership/cancel',{id:order})
  await run()
  assert.equal(charges,1)
  assert.equal((await db.query('SELECT token FROM wamo.memberships WHERE id=$1',[order])).rows[0].token,null)
 }finally{await db.query('ROLLBACK');await api.close();db.release();await pg.end()}
})
