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
   const {rows:[{day}]}=await db.query("SELECT to_char(created AT TIME ZONE 'Asia/Tbilisi','YYYY-MM-DD') AS day FROM wamo.stories WHERE id=$1",[made.json().id])
   for(const viewer of [a,b,stranger]){
    const memories=await call(viewer,'calendar/memories/'+day)
    assert.equal(memories.statusCode,200,memories.body)
    assert.equal(memories.json().some(x=>x.id===made.json().id&&x.photo),viewer===a||(viewer===b&&audience==='pair'))
   }
   assert.deepEqual((await call(a,'calendar/memories/2000-01-01')).json(),[])
   assert.equal((await call(a,'calendar/memories/2026-02-30')).statusCode,400)
   for(const kind of ['save','follow']){
    const response=await call(b,path+'/'+kind,{active:true})
    assert.equal(response.statusCode,audience==='public'?200:404,response.body)
   }
   if(audience==='public'){
    for(const view of ['all','popular','new','saved','following']){
     const res=await call(b,'stories?view='+view+'&q=Sample')
     assert.equal(res.statusCode,200,res.body)
     assert(res.json().some(x=>x.id===made.json().id&&x.saved&&x.following&&!x.owner))
    }
    for(const view of ['saved','following'])assert.deepEqual((await call(stranger,'stories?view='+view)).json(),[])
    for(const kind of ['save','follow'])await call(b,path+'/'+kind,{active:false})
    for(const view of ['saved','following'])assert.deepEqual((await call(b,'stories?view='+view)).json(),[])
   }
   for(const who of [a,b,stranger]){
    const allowed=who===a||audience==='public'||who===b&&audience==='pair'
    assert.equal((await call(who,path)).statusCode,allowed?200:404)
    assert.equal((await call(who,path+'/photo')).statusCode,allowed?200:404)
    assert.equal((await call(who,path+'/reply',{body:'Comment'})).statusCode,allowed?200:404)
    await call(who,path+'/react',{like:true});await call(who,path+'/react',{like:true})
   }
   const p=(await call(a,path)).json()
   const reply=p.replies.at(-1),reaction='replies/'+reply.id+'/react'
   if(audience!=='public')assert.equal((await call(stranger,reaction,{like:true})).statusCode,404)
   for(let i=0;i<2;i++)assert.deepEqual((await call(a,reaction,{like:true})).json(),{likes:1,liked:true})
   const summary=(await call(a,'stories?view=archive')).json().find(x=>x.id===p.id)
   const preview=summary.top_reply
   assert.equal(summary.preview_replies[0].id,reply.id)
   assert.equal(summary.preview_replies[0].likes,1)
   assert.equal(summary.preview_replies[0].photo,false)
   assert.equal((await call(stranger,'replies/'+reply.id+'/avatar')).statusCode,404)
   assert.deepEqual(preview,{id:reply.id,body:reply.body,likes:1})
   assert.deepEqual((await call(a,reaction,{like:false})).json(),{likes:0,liked:false})
   assert.equal(p.likes,p.comments)
   assert.equal(p.likes,{public:3,pair:2,private:1}[audience])
   assert.equal((await call(stranger,path,{},'DELETE')).statusCode,404)
   const deleted=await call(a,path+'/trash',{})
   assert.equal(deleted.statusCode,200,deleted.body)
   assert(Math.abs(Date.parse(deleted.json().expires_at)-Date.now()-30*86400000)<60000)
   assert.equal((await call(a,path)).statusCode,404)
   assert.equal((await call(b,path+'/photo')).statusCode,404)
   assert.equal((await call(a,path+'/photo')).statusCode,200)
   assert.equal((await call(b,path+'/restore',{})).statusCode,404)
   assert.equal((await call(b,path+'/permanent',{},'DELETE')).statusCode,404)
   const archive='stories?view=archive&q=Sample'
   assert.equal((await call(a,archive)).json()[0].id,p.id)
   assert.equal((await call(b,archive)).json().some(x=>x.id===p.id),false)
   assert.equal((await call(b,'stories')).json().some(x=>x.id===p.id),false)
   assert.equal((await call(a,path+'/restore',{})).statusCode,200)
   assert.equal((await call(a,path)).json().audience,audience)
   assert.equal((await call(a,path+'/permanent',{},'DELETE')).statusCode,404)
   if(audience==='pair'){
    await db.query('DELETE FROM wamo.members WHERE pair=$1',[pair])
    assert.equal((await call(b,path+'/photo')).statusCode,404)
    assert.equal((await call(a,path)).statusCode,200)
   }
   await call(a,'admin/review',{kind:'stories',id:p.id},'POST',true)
   assert.equal((await call(a,path)).statusCode,audience==='public'?404:200)
  }
  await db.query("INSERT INTO wamo.profiles(owner,data,avatar) VALUES($1,$2,$3)",[b,{name:'Test'},Buffer.from(photo,'base64')])
  const followTopic=randomUUID()
  const publish=async(owner,audience='public')=>(await call(owner,'stories',{body:followTopic,audience})).json().id
  const first=await publish(a),second=await publish(a)
  await publish(a,'private')
  const publicPost='stories/'+await publish(b)
  const author=(await call(stranger,publicPost)).json()
  assert.equal(author.author_name,'Test')
  assert(author.author_photo)
  await publish(stranger)
  const following=async()=> (await call(b,'stories?view=following&q='+followTopic)).json().map(p=>p.id).sort()
  assert.deepEqual(await following(),[])
  await call(b,'stories/'+first+'/follow',{active:true})
  assert.deepEqual(await following(),[first,second].sort())
  await call(b,'stories/'+second+'/follow',{active:false})
  assert.deepEqual(await following(),[])
  const erase='stories/'+first
  assert.equal((await call(a,erase,{},'DELETE')).statusCode,200)
  assert.equal((await call(a,erase+'/permanent',{},'DELETE')).statusCode,200)
  assert.equal((await call(a,erase+'/restore',{})).statusCode,404)
  await call(a,'stories/'+second+'/trash',{})
  await db.query('UPDATE wamo.stories SET expires_at=statement_timestamp() WHERE id=$1',[second])
  assert.equal((await call(a,'stories/'+second+'/restore',{})).statusCode,404)
  assert.equal((await call(a,'stories?view=archive&q='+followTopic)).json().some(x=>x.id===second),false)
  await require('./stories.cjs').purgeExpired(db)
  assert.equal((await db.query('SELECT id FROM wamo.stories WHERE id=ANY($1)',[[first,second]])).rowCount,0)
  const topic=randomUUID()
  const storyIds=[]
  for(let i=0;i<3;i++){
   const {rows}=await db.query("INSERT INTO wamo.stories(owner,body,audience,created) VALUES($1,$2,'public',now()-$3*interval '1 minute') RETURNING id",[a,topic,i])
   storyIds.push(rows[0].id)
  }
  await call(b,'stories/'+storyIds[0]+'/reply',{body:'One'})
  await call(b,'stories/'+storyIds[0]+'/reply',{body:'Two'})
  for(const key of storyIds.slice(1))await call(b,'stories/'+key+'/react',{like:true})
  const popular=(await call(b,'stories?view=popular&q='+topic)).json()
  assert.equal(popular.at(-1).preview_replies[0].photo,true)
  const avatarPath='replies/'+popular.at(-1).preview_replies[0].id+'/avatar'
  const profilePath=avatarPath.replace('/avatar','/profile')
  assert.deepEqual((await call(stranger,profilePath)).json(),{name:'Test',photo:true})
  assert.equal((await call(stranger,avatarPath)).statusCode,200)
  await db.query('UPDATE wamo.profiles SET is_public=false WHERE owner=$1',[b])
  assert.equal((await call(stranger,profilePath)).statusCode,404)
  assert.equal((await call(stranger,publicPost)).json().author_name,null)
  assert.equal((await call(stranger,avatarPath)).statusCode,404)
  assert.deepEqual(popular.map(p=>p.id),[storyIds[1],storyIds[2],storyIds[0]])
  const venueIds=[]
  for(const label of ['A','B']){
   const v=(await db.query("INSERT INTO wamo.venues(name,city,address,category,source,published) VALUES($1,'Test','Test','Cafe','https://example.org',true) RETURNING id",[randomUUID()])).rows[0]
   venueIds.push(v.id)
   const tagged=await call(a,'stories',{body:label,audience:'public',venue_id:v.id})
   assert.equal(tagged.statusCode,200,tagged.body)
  }
  const near=await call(b,'stories/nearby',{venues:venueIds})
  assert.equal(near.statusCode,200,near.body)
  assert.deepEqual(near.json().map(x=>x.venue_id),venueIds)
  assert.deepEqual((await call(b,'stories/nearby',{venues:[]})).json(),[])
  const id=(await call(a,'suggestions',{name:'Test',address:'City',contact:'Contact'})).json().id
  assert(id)
  assert.deepEqual((await call(b,'suggestions')).json(),[])
  await call(a,'admin/review',{kind:'suggestions',id,status:'approved'},'POST',true)
  assert.equal((await call(a,'suggestions')).json()[0].status,'approved')
 }finally{await db.query('ROLLBACK');await api.close();db.release();await pg.end()}
})
