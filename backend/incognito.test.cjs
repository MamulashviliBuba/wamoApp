const test=require('node:test')
const assert=require('node:assert/strict')
const {setup,pool}=require('./local.cjs')
const {build}=require('./api.cjs')
const {randomUUID}=require('node:crypto')
test('Member-only itineraries, private stages, nearby confirmation and emergency reveal',async()=>{
 await setup()
 const pg=pool(),db=await pg.connect(),owner=randomUUID(),key=randomUUID()
 const api=build(db,key,false,async()=>Response.json({user:{id:owner,emailVerified:true}}))
 const headers={host:'127.0.0.1:4178',origin:'http://127.0.0.1:4178',cookie:'__Host-wamo=fixture','x-wamo':'1'}
 const list=async()=> (await api.inject({url:'/api/ideas?collection=1',headers})).json()
 try{
  await db.query('BEGIN')
  const stops=[]
  for(let i=0;i<3;i++){
   const venue=await db.query("INSERT INTO wamo.venues(name,city,address,category,source,published,latitude,longitude) VALUES($1,'Secret city','One','Cafe','https://example.org',true,41.7,44.8) RETURNING id",[randomUUID()])
   stops.push({venue_id:venue.rows[0].id,minutes:30,travel:10,activity:randomUUID(),budget:25})
  }
  const result=await api.inject({method:'POST',url:'/api/admin/ideas',headers:{...headers,authorization:'Bearer '+key},payload:{title:'Secret',description:'Three clues',guide:{incognito:true},image:'park',stops,published:true}})
  assert.equal(result.statusCode,200,result.body)
  const id=result.json().id
  const reveal=payload=>api.inject({method:'POST',url:'/api/incognito/'+id+'/reveal',headers,payload})
  const preview=auth=>api.inject({method:'POST',url:'/api/admin/idea-preview',headers:{...headers,authorization:auth}})
  assert.equal((await preview('Bearer wrong')).statusCode,401)
  const cookie=(await preview('Bearer '+key)).headers['set-cookie'].split(';')[0]
  const studio=async query=>(await api.inject({url:'/api/ideas?collection=1'+query,headers:{...headers,cookie}})).json()
  assert.equal((await studio('')).access,false)
  assert.equal((await studio('&studio=1')).access,true)
  assert.equal((await list()).access,false)
  assert.equal((await reveal({confirmed:true,emergency:true})).statusCode,403)
  await db.query("INSERT INTO wamo.memberships(owner,plan,revision,months,amount,trial,terms,state,due) SELECT $1,id,revision,months,regular,trial,'test','active',now()+interval '1 day' FROM wamo.membership_plans LIMIT 1",[owner])
  const card=async()=> (await list()).surprises.find(x=>x.id===id)
  assert.deepEqual((await card()).revealed,[])
  assert(!JSON.stringify(await list()).includes(stops[0].venue_id))
  assert.equal((await reveal({previous:0})).statusCode,400)
  const point={latitude:42,longitude:43,accuracy:10,timestamp:Date.now()}
  assert.equal((await reveal({...point,previous:0,timestamp:Date.now()-120000})).statusCode,400)
  assert.equal((await reveal({...point,previous:0,accuracy:150})).statusCode,400)
  assert.equal((await reveal({...point,previous:0})).json().length,1)
  assert.equal((await reveal({...point,previous:0})).statusCode,409)
  assert.equal((await reveal({...point,previous:1})).statusCode,422)
  assert.equal((await card()).revealed.length,1)
  assert.equal((await reveal({...point,previous:1,latitude:41.7,longitude:44.8})).json().length,2)
  assert.equal((await reveal({emergency:true})).statusCode,400)
  assert.equal((await reveal({emergency:true,confirmed:true})).json().length,3)
  await db.query("UPDATE wamo.memberships SET due=now()-interval '1 minute' WHERE owner=$1",[owner])
  assert.equal((await list()).access,false)
  assert.equal((await reveal({confirmed:true,emergency:true})).statusCode,403)
 }finally{await api.close();await db.query('ROLLBACK');db.release();await pg.end()}
})
