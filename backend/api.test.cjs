const test=require('node:test'),assert=require('node:assert/strict')
const {setup,pool}=require('./local.cjs')
const {build}=require('./api.cjs')
const {randomUUID}=require('node:crypto')
test('Directory privacy, lifecycle, offer validity and isolation',async()=>{
 await setup()
 const pg=pool(),db=await pg.connect(),key=randomUUID(),app=build(db,key,true)
 const req=(method,url,payload)=>app.inject({method,url,payload,headers:{authorization:'Bearer '+key}})
 try{
  await db.query('BEGIN')
  const root='/api/admin/venues'
  assert.equal((await app.inject(root)).statusCode,401)
  assert.equal((await app.inject('/demo/')).statusCode,404)
  assert.equal((await app.inject('/.wamo-local/config.json')).statusCode,404)
  const venue={name:randomUUID(),city:'თბილისი',address:'Test',category:'Cafe',source:'https://example.org',outreach:'uncontacted'}
  const {id}=(await req('POST',root,venue)).json()
  assert.ok(id)
  const publicPath='/api/venues/'+id,edit=root+'/'+id
  assert.equal((await app.inject(publicPath)).statusCode,404)
  const offer={title:'Demo',terms:'Lunch',discount:20,starts_on:'2020-01-01',ends_on:'2099-12-31',approval:'private'}
  venue.published=true;venue.outreach='declined'
  assert.equal((await req('PUT',edit,venue)).statusCode,200)
  const read=async()=> (await app.inject(publicPath)).json()
  assert.equal((await read()).partner,false)
  assert.equal((await read()).outreach,undefined)
  assert.equal((await req('POST',edit+'/offers',offer)).statusCode,409)
  venue.outreach='partner'
  assert.equal((await req('PUT',edit,venue)).statusCode,400)
  venue.agreement='evidence'
  await req('PUT',edit,venue)
  assert.equal((await req('POST',edit+'/offers',{...offer,approval:''})).statusCode,400)
  await req('POST',edit+'/offers',{...offer,ends_on:'2020-03-31'})
  const result=await req('POST',edit+'/offers',offer)
  assert.equal(result.statusCode,200)
  const v=await read()
  assert.equal(v.offers.length,1)
  assert.equal(v.agreement,undefined);assert.equal(v.offers[0].approval,undefined)
  await req('PUT',edit,{...venue,outreach:'declined'})
  await req('PUT',edit,venue)
  assert.equal((await read()).offers.length,0)
  await req('PUT',edit,{...venue,outreach:'removed'})
  assert.equal((await app.inject(publicPath)).statusCode,404)
 }finally{await db.query('ROLLBACK');db.release();await pg.end();await app.close()}
})
