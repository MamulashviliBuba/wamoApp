const {test}=require('node:test')
const assert=require('node:assert/strict')
const {setup,pool}=require('./local.cjs')
const {build}=require('./api.cjs')
const {randomUUID}=require('node:crypto')
test('Story visibility, pair separation, photos, reactions, moderation and suggestions',async()=>{
 await setup()
 const pg=pool(),db=await pg.connect(),key=randomUUID()
 const api=build(db,key,false,async(url,{headers})=>Response.json({user:{id:headers.cookie.split('=').pop(),emailVerified:true}}))
 const a=randomUUID(),b=randomUUID(),stranger=randomUUID(),pair=randomUUID()
 const call=(owner,path,payload,method=payload?'POST':'GET',admin=false)=>api.inject({
  method,url:'/api/'+path,payload,headers:{host:'localhost:4000',origin:'http://localhost:4000','x-wamo':'1',
  cookie:owner?'__Host-wamo='+owner:'',authorization:admin?'Bearer '+key:''}})
 try{
  await db.query('BEGIN')
  assert.equal((await call(null,'stories')).statusCode,401)
  assert.equal((await call(a,'admin/review')).statusCode,401)
  await db.query("INSERT INTO wamo.members(owner,pair,label) VALUES($1,$3,'Test'),($2,$3,'Test')",[a,b,pair])
  const photo=require('fs').readFileSync('assets/coffee.jpg','base64')
  for(const audience of ['public','pair','private']){
   const made=await call(a,'stories',{audience,body:'Sample '+audience,photo})
   assert.equal(made.statusCode,200,made.body)
   const path='stories/'+made.json().id
   for(const who of [a,b,stranger]){
    const allowed=who===a||audience==='public'||who===b&&audience==='pair'
    assert.equal((await call(who,path)).statusCode,allowed?200:404)
    assert.equal((await call(who,path+'/photo')).statusCode,allowed?200:404)
    assert.equal((await call(who,path+'/reply',{body:'Comment'})).statusCode,allowed?200:404)
    await call(who,path+'/react',{like:true});await call(who,path+'/react',{like:true})
   }
   const p=(await call(a,path)).json()
   assert.equal(p.likes,p.comments)
   assert.equal(p.likes,{public:3,pair:2,private:1}[audience])
   assert.equal((await call(stranger,path,{},'DELETE')).statusCode,404)
   if(audience==='pair'){
    await db.query('DELETE FROM wamo.members WHERE pair=$1',[pair])
    assert.equal((await call(b,path+'/photo')).statusCode,404)
    assert.equal((await call(a,path)).statusCode,200)
   }
   await call(a,'admin/review',{kind:'stories',id:p.id},'POST',true)
   assert.equal((await call(a,path)).statusCode,audience==='public'?404:200)
  }
  const id=(await call(a,'suggestions',{name:'Test',address:'City',contact:'Contact'})).json().id
  assert(id)
  assert.deepEqual((await call(b,'suggestions')).json(),[])
  await call(a,'admin/review',{kind:'suggestions',id,status:'approved'},'POST',true)
  assert.equal((await call(a,'suggestions')).json()[0].status,'approved')
 }finally{await db.query('ROLLBACK');await api.close();db.release();await pg.end()}
})
