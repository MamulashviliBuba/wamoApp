const {test}=require('node:test')
const assert=require('node:assert/strict')
const {setup,pool}=require('./local.cjs')
const {randomUUID}=require('node:crypto')
test('Optional advice requires consent, caps usage and excludes account details',async()=>{
 await setup()
 const pg=pool(),db=await pg.connect(),app=require('fastify')(),owner=randomUUID()
 let calls=0
 const fail=statusCode=>{throw Object.assign(Error(),{statusCode})}
 require('./advice.cjs')(app,db,fail,async()=>({id:owner}),()=>{},
  {WAMO_CHAT_ENDPOINT:'https://example.invalid/chat',WAMO_CHAT_KEY:'fixture',WAMO_CHAT_MODEL:'test'},
  async(url,options)=>{
   assert(!options.body.includes(owner))
   assert(!options.body.includes('fixture'))
   calls++
   return Response.json({choices:[{message:{content:'გამარჯობა'}}]})
  })
 try{
  await db.query('BEGIN')
  const ask=consent=>app.inject({method:'POST',url:'/api/advice',payload:{consent,messages:[{role:'user',content:'თბილისი'}]}})
  assert.equal((await ask(false)).statusCode,400)
  assert.equal((await ask(true)).json().answer,'გამარჯობა')
  await db.query('UPDATE wamo.advice_usage SET requests=20 WHERE owner=$1',[owner])
  assert.equal((await ask(true)).statusCode,429)
  assert.equal(calls,1)
 }finally{await db.query('ROLLBACK');await app.close();db.release();await pg.end()}
})
