const {setup,pool,adminKey}=require('./local.cjs')
const {build}=require('./api.cjs')
async function start(){
 await setup()
 const db=pool()
 const server=build(db,adminKey())
 server.addHook('onClose',async()=>db.end())
 await server.listen({host:'127.0.0.1',port:4178})
 console.log('Directory http://127.0.0.1:4178/  |  Admin /manage  |  Original prototype /demo/')
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close())
}
start().catch(e=>{console.error(e.message);process.exitCode=1})
