const {randomBytes,createHash,randomUUID}=require('node:crypto')
const digest=s=>createHash('sha256').update(s).digest('hex')
function validate(plan,fail){
 const bad=()=>fail(400,'Check your itinerary')
 const str=(s,n)=>typeof s==='string'&&s.length<=n?s:bad()
 const num=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max?n:bad()
 if(!plan||!Array.isArray(plan.stops)||plan.stops.length>20||
 !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(plan.when)||!Number.isFinite(Date.parse(plan.when)))bad()
 const stops=plan.stops.map(s=>{
  if(!s||!/^[a-f0-9-]{36}$/.test(s.venue_id))bad()
  return {venue_id:str(s.venue_id,36),activity:str(s.activity,3000),minutes:num(s.minutes,1440),travel:num(s.travel,1440),budget:s.budget===null?null:num(s.budget,100000)}
 })
 return {heading:str(plan.heading,180),note:str(plan.note,3000),when:str(plan.when,16),stops}
}
module.exports=function couples(api,db,fail,user,guard){
 async function identity(req,res){
  const u=await user(req,res)
  if(!u||req.headers['x-account']!==u.id)fail(401,'Sign in again')
  return u
 }
 api.get('/api/couple',async(req,res)=>{
  const u=await identity(req,res)
  const {rows}=await db.query(`SELECT m.pair,p.label partner,
   COALESCE((SELECT json_agg(json_build_object('id',d.id,'version',d.version,'plan',d.plan) ORDER BY d.plan->>'when')
   FROM wamo.shared_dates d WHERE d.pair=m.pair),'[]') dates
   FROM wamo.members m JOIN wamo.members p ON p.pair=m.pair AND p.owner<>m.owner WHERE m.owner=$1`,[u.id])
  if(rows.length)return rows[0]
  const invite=await db.query('SELECT expires FROM wamo.invites WHERE owner=$1 AND expires>now()',[u.id])
  return {dates:[],expires:invite.rows[0]?.expires}
 })
 api.post('/api/couple/:action',{bodyLimit:300000},async(req,res)=>{
  guard(req)
  const u=await identity(req,res),b=req.body||{},action=req.params.action
  const email=u.email.trim().toLowerCase()
  if(action==='invite'){
   const target=typeof b.email==='string'?b.email.trim().toLowerCase():''
   if(!/^\S+@\S+\.\S+$/.test(target)||target===email||target.length>254)fail(400,'Enter your partner’s email')
   const code=randomBytes(16).toString('hex')
   const result=await db.query(`INSERT INTO wamo.invites(owner,target,digest,expires)
    SELECT $1,$2,$3,now()+interval '24 hours' WHERE NOT EXISTS(SELECT FROM wamo.members WHERE owner=$1)
    ON CONFLICT(owner) DO UPDATE SET target=$2,digest=$3,expires=excluded.expires`,[u.id,digest(target),digest(code)])
   if(!result.rowCount)fail(409,'Already linked')
   return {code}
  }
  if(action==='cancel'){
   await db.query('DELETE FROM wamo.invites WHERE owner=$1',[u.id]);return {ok:true}
  }
  if(action==='accept'){
   const code=String(b.code||'').trim().toLowerCase()
   const result=await db.query(`WITH accepted AS (
    DELETE FROM wamo.invites WHERE digest=$1 AND target=$2 AND owner<>$3 AND expires>now() RETURNING owner
   ), both_users AS (SELECT owner FROM accepted UNION ALL SELECT $3 FROM accepted),
   clear_old AS (DELETE FROM wamo.invites WHERE owner=$3 AND EXISTS(SELECT FROM accepted))
   INSERT INTO wamo.members(owner,pair,label) SELECT a.owner,$4,COALESCE(NULLIF(left(p.data->>'name',80),''),CASE WHEN a.owner=$3 THEN $5 ELSE 'Partner' END)
   FROM both_users a LEFT JOIN wamo.profiles p ON a.owner=p.owner`,[digest(code),digest(email),u.id,randomUUID(),u.name||'Partner']).catch(e=>{
    if(e.code==='23505')fail(409,'Already linked');throw e
   })
   if(!result.rowCount)fail(400,'Check the code and invited email. Codes expire after 24 hours.')
   return {ok:true}
  }
  const args=[u.id,b.pair]
  const scope='pair=$2 AND EXISTS(SELECT FROM wamo.members WHERE owner=$1 AND pair=$2)'
  let result
  if(action==='disconnect'){
   result=await db.query(`DELETE FROM wamo.members WHERE ${scope}`,args)
  }else if(action==='add'){
   result=await db.query('INSERT INTO wamo.shared_dates(author,pair,plan) SELECT owner,pair,$3 FROM wamo.members WHERE owner=$1 AND pair=$2',[...args,validate(b.plan,fail)])
  }else if(action==='edit'||action==='remove'){
   const values=[...args,b.id,b.version]
   const sql=action==='edit'?'UPDATE wamo.shared_dates SET plan=$5,version=version+1':'DELETE FROM wamo.shared_dates'
   if(action==='edit')values.push(validate(b.plan,fail))
   result=await db.query(`${sql} WHERE ${scope} AND id=$3 AND version=$4`,values)
  }else fail(404,'Unknown action')
  if(!result.rowCount)fail(409,'Calendar changed. Refresh and try again.')
  return {ok:true}
 })
}