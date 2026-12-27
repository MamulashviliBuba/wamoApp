const {setup,pool}=require('./local.cjs')
const {build}=require('./api.cjs')
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {test}=require('node:test')
test('Verified accounts, cloud saves, stale writes, logout and recovery',async()=>{
 await setup()
 const pg=pool(),db=await pg.connect()
 const calls=[]
 const provider=async(url,{headers,body})=>{
  const path=new URL(url).pathname.split('/auth/')[1]
  calls.push(path)
  if(path==='get-session'){
   const id=headers.cookie.split('=').pop()
   return Response.json({user:{id,email:id+'@example.invalid',name:id,emailVerified:id!=='unverified'}})
  }
  const data=JSON.parse(body)
  if(path==='email-otp/verify-email'||path==='sign-in/email'){
   return Response.json({token:'private'},{headers:{'set-cookie':'__Secure-neon-auth.session_token='+data.email.split('@')[0]+'; HttpOnly'}})
  }
  return Response.json({ok:true})
 }
 const api=build(db,require('node:crypto').randomUUID(),false,provider)
 let browser
 try{
  await db.query('BEGIN')
  const url=await api.listen({host:'127.0.0.1',port:0})
  browser=await chromium.launch({channel:'chrome'})
  const p=await browser.newPage({viewport:{width:375,height:740}})
  p.setDefaultTimeout(5000)
  p.on('pageerror',err=>console.error(err.message))
  await p.goto(url+'/#profile')
  const click=action=>p.click('button[onclick*="'+action+'"]')
  const submit=()=>p.click('#identity button')
  const fill=(k,v)=>p.fill('#identity [name='+k+']',v)
  await click('register')
  await fill('name','Alice')
  await fill('email','alice@example.invalid')
  await fill('password','temporary-fixture')
  await submit()
  await fill('otp','123456')
  await submit()
  await p.waitForSelector('button[onclick*="accounts.logout"]')
  const session=async()=>await (await p.request.get(url+'/api/account')).json()
  assert.equal((await session()).user.id,'alice')
  const headers={origin:url,'x-wamo':'1'}
  const data={owner:'alice',name:'A',version:0,saved:['one'],dates:[{when:'2027-01-01T11:00'}]}
  const save=()=>p.request.put(url+'/api/account',{headers,data})
  assert.equal((await save()).status(),200)
  assert.equal((await save()).status(),409)
  await p.reload()
  await p.waitForSelector('button[onclick*="accounts.logout"]')
  assert.equal(await p.inputValue('[name=nickname]'),'A')
  await click('accounts.logout')
  await p.waitForSelector('button[onclick*="accounts.open"]')
  assert.equal((await session()).user,null)
  await click('login')
  await click('forgot')
  await fill('email','alice@example.invalid')
  await submit()
  await fill('otp','123456')
  await fill('password','another-fixture')
  await submit()
  await p.waitForSelector('#identity input[autocomplete=current-password]')
  assert(calls.includes('email-otp/reset-password'))
  await fill('email','bob@example.invalid')
  await fill('password','another-fixture')
  await submit()
  await p.waitForSelector('button[onclick*="accounts.logout"]')
  assert.deepEqual((await session()).data.saved,[])
  assert.equal((await save()).status(),401)
  assert.equal((await p.request.put(url+'/api/account',{data})).status(),403)
 }finally{
  await browser?.close();await api.close();await db.query('ROLLBACK');db.release();await pg.end()
 }
})