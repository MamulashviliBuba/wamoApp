const fs=require('node:fs'),path=require('node:path'),{randomBytes}=require('node:crypto')
const {spawnSync}=require('node:child_process')
const {Pool}=require('pg')
const dir=path.resolve(__dirname,'../.wamo-local'),data=path.join(dir,'data'),port=55438
const bin=process.env.WAMO_PG_BIN||(process.platform==='win32'?'C:/Program Files/PostgreSQL/19/bin':'')
const file=n=>path.join(dir,n)
function run(name,args,quiet=false){
 const r=spawnSync(path.join(bin,name+(process.platform==='win32'?'.exe':'')),args,{stdio:args.includes('start')?'ignore':'pipe',encoding:'utf8',windowsHide:true,timeout:90000})
 if(r.error)throw r.error
 if(r.status!==0&&!quiet)throw Error(r.stderr||r.stdout||name+' failed')
 return r.status
}
function config(){
 return JSON.parse(fs.readFileSync(file('config.json'),'utf8'))
}
function pool(role='app',database='wamo'){
 const credentials=config()
 return new Pool({host:'127.0.0.1',port,user:'wamo_'+role,password:credentials[role],database,max:5,connectionTimeoutMillis:5000})
}
async function setup(){
 fs.mkdirSync(dir,{recursive:true,mode:0o700})
 if(!fs.existsSync(file('config.json'))){
  if(fs.existsSync(data))throw Error('Existing database without credentials. Restore config.json first.')
  const token=()=>randomBytes(32).toString('hex')
  fs.writeFileSync(file('config.json'),JSON.stringify({owner:token(),app:token()}),{mode:0o600,flag:'wx'})
 }
 if(!fs.existsSync(file('admin-key.txt')))fs.writeFileSync(file('admin-key.txt'),randomBytes(32).toString('hex'),{mode:0o600,flag:'wx'})
 const credentials=config()
 if(!fs.existsSync(path.join(data,'PG_VERSION'))){
  const pw=file('init-password.tmp')
  fs.writeFileSync(pw,credentials.owner+'\n',{mode:0o600,flag:'wx'})
  try{run('initdb',['-D',data,'-U','wamo_owner','--auth=scram-sha-256','--encoding=UTF8','--locale=C','--pwfile='+pw])}
  finally{fs.unlinkSync(pw)}
  fs.appendFileSync(path.join(data,'postgresql.conf'),"\nlisten_addresses='127.0.0.1'\nport=55438\nshared_buffers='32MB'\nmax_connections=25\n")
 }
 if(run('pg_ctl',['-D',data,'status'],true)!==0)run('pg_ctl',['-D',data,'-l',file('postgres.log'),'-w','start'])
 const owner=pool('owner','postgres')
 try{
  // A running PostgreSQL process may still be recovering after a restart.
  for(let attempt=0;;attempt++){
   try{await owner.query('SELECT 1');break}
   catch(err){
    if(err.code!=='57P03'||attempt>=40)throw err
    await new Promise(resolve=>setTimeout(resolve,250))
   }
  }
  if(!(await owner.query("select 1 from pg_roles where rolname='wamo_app'")).rowCount){
   if(!/^[a-f0-9]{64}$/.test(credentials.app))throw Error('Invalid local configuration')
   await owner.query("CREATE ROLE wamo_app LOGIN PASSWORD '"+credentials.app+"'")
  }
  if(!(await owner.query("select 1 from pg_database where datname='wamo'")).rowCount)await owner.query('CREATE DATABASE wamo')
 }finally{await owner.end()}
 await migrate(pool('owner'))
}
async function migrate(migrationPool,cloud=false){
 // The advisory lock and every migration must share one transaction and connection.
 let db
 try{
  db=await migrationPool.connect()
  await db.query('BEGIN')
  await db.query('SELECT pg_advisory_xact_lock(55438)')
  if(cloud){
   if(!(await db.query("select 1 from pg_roles where rolname='wamo_app'")).rowCount)await db.query('CREATE ROLE wamo_app NOLOGIN')
   await db.query('GRANT wamo_app TO CURRENT_USER')
  }
  await db.query('CREATE TABLE IF NOT EXISTS wamo_versions (name text primary key, applied_at timestamptz default now())')
  for(const n of fs.readdirSync(path.join(__dirname,'migrations')).filter(x=>x.endsWith('.sql')).sort()){
   if((await db.query('select 1 from wamo_versions where name=$1',[n])).rowCount)continue
   await db.query(fs.readFileSync(path.join(__dirname,'migrations',n),'utf8'))
   await db.query('insert into wamo_versions(name) values($1)',[n])
  }
  await db.query('COMMIT')
 }catch(e){
  if(db)await db.query('ROLLBACK')
  throw e
 }finally{db?.release();await migrationPool.end()}
}
module.exports={pool,setup,migrate,adminKey:()=>fs.readFileSync(file('admin-key.txt'),'utf8').trim()}
if(require.main===module){
 if(process.argv[2]==='stop')run('pg_ctl',['-D',data,'-m','fast','-w','stop'])
 else setup().then(()=>console.log('Wamo database ready on localhost:'+port)).catch(e=>{console.error(e.message);process.exitCode=1})
}
