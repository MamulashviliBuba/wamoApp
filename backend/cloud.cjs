const {Pool}=require('pg')
const {migrate}=require('./local.cjs')
const {build}=require('./api.cjs')
async function start(){
 const {DATABASE_URL,ADMIN_KEY,PORT}=process.env
 if(!DATABASE_URL||!ADMIN_KEY||ADMIN_KEY.length<32)throw Error('Cloud secrets missing')
 const url=new URL(DATABASE_URL)
 if(!['postgresql:','postgres:'].includes(url.protocol)||url.hostname.includes('-pooler.'))throw Error('Use a direct PostgreSQL endpoint')
 for(const key of ['ssl','sslmode','sslcert','sslkey','sslrootcert','sslnegotiation','uselibpqcompat'])url.searchParams.delete(key)
 const opts={connectionString:url.href,ssl:{rejectUnauthorized:true},enableChannelBinding:true,connectionTimeoutMillis:15000}
 await migrate(new Pool({...opts,max:1}),true)
 const appPool=()=>new Pool({...opts,max:5,idleTimeoutMillis:10000,onConnect:client=>client.query('SET ROLE wamo_app')})
 if(process.env.WAMO_SEED==='yes')await require('./seed.cjs')(appPool())
 const db=appPool()
 db.on('error',()=>console.error('Idle database connection closed'))
 await db.query('SELECT id FROM wamo.directory LIMIT 1')
 const server=build(db,ADMIN_KEY,true)
 server.addHook('onClose',async()=>db.end())
 await server.listen({host:'0.0.0.0',port:Number(PORT||10000)})
 console.log('Wamo directory ready')
 process.once('SIGTERM',()=>server.close())
}
start().catch(err=>{console.error('Cloud startup failed. Check database, role grants and environment settings.',err.code||err.name);process.exitCode=1})
