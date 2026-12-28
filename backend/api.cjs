const fastify=require('fastify')
const {timingSafeEqual}=require('node:crypto')
const fs=require('node:fs'),path=require('node:path')
const categories=require('./categories.json')
const moods=require('./moods.json')
function fail(statusCode,message){throw Object.assign(new Error(message),{statusCode})}
function field(x,max=180,optional=false){
 if(optional&&x===undefined)return ''
 if(typeof x!=='string'||x.length>max||(!optional&&!x.trim()))fail(400,'Check required fields and lengths')
 return x.trim()
}
function uuid(x){
 if(!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(x))fail(400,'Invalid ID')
 return x
}
function build(db,key,cloud=false,authRequest){
 const api=fastify({bodyLimit:16384})
 const secret=Buffer.from('Bearer '+key)
 api.addHook('onRequest',async(req,res)=>{
  res.header('Cache-Control','no-store').header('X-Content-Type-Options','nosniff').header('Referrer-Policy','no-referrer').header('X-Frame-Options','DENY')
  if(!cloud&&!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host||''))fail(403,'Local use only')
  if(req.url.split('?')[0]==='/manage'||req.url==='/directory')res.header('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
 })
 api.setErrorHandler((err,req,res)=>{
  if(err.code==='23505')return res.code(409).send({error:'This venue is already listed'})
  if(['23514','22007','22008','22P02'].includes(err.code))return res.code(400).send({error:'Invalid data or dates'})
  const code=err.statusCode||500
  res.code(code).send({error:code<500?err.message:'Database request failed'})
 })
 function file(route,filename){
  const ext=path.extname(filename)
  const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.ttf':'font/ttf','.woff2':'font/woff2'}[ext]
  if(mime)api.get(route,async(req,res)=>res.type(mime).send(fs.createReadStream(path.join(__dirname,filename))))
 }
 require('./accounts.cjs')(api,db,fail,authRequest,cloud)
 file('/couples.js','public/couples.js')
 file('/accounts.js','public/accounts.js')
 file('/directory','public/directory.html')
 api.get('/',async(req,res)=>res.type('text/html; charset=utf-8').send(
  fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')
   .replace('src="data.js"','src="stories.js"></script><script src="couples.js"></script><script src="accounts.js"></script><script src="day.js"></script><script src="live.js"')
   .replace('</head>','<link rel="stylesheet" href="/live.css"><link rel="stylesheet" href="/day.css"><link rel="stylesheet" href="/theme.css"></head>')))
 for(const name of ['membership.js','membership.css','app.js','community.js','design.css','discovery.js','games.js','locale.js','planning.js','state.js','style.css','flags.css'])file('/'+name,'../'+name)
 file('/offline/','public/offline.html')
 file('/offline/play.js','public/play.js')
 file('/offline/sw.js','public/games-worker.js')
 file('/live.js','public/live.js')
 file('/theme.css','public/theme.css')
 file('/live.css','public/live.css')
 for(const font of ['georgianMain.ttf','numbersMain.ttf'])if(fs.existsSync(path.join(__dirname,'../assets/fonts',font))){
  file('/assets/fonts/'+font,'../assets/fonts/'+font)
  if(!cloud)file('/demo/assets/fonts/'+font,'../assets/fonts/'+font)
 }
 file('/manage','public/manage.html')
 for(const n of ['review.js','stories.js','plans.js','plans.css','day.js','day.css','directory.js','manage.js','catalog.css'])file('/'+n,'public/'+n)
 if(!cloud)file('/demo/','../index.html')
 if(!cloud)for(const n of ['membership.js','membership.css','app.js','community.js','data.js','design.css','discovery.js','games.js','locale.js','planning.js','state.js','style.css','flags.css'])file('/demo/'+n,'../'+n)
 for(const flag of ['Flag_of_Georgia.svg.webp','Flag_of_the_United_Kingdom.svg.webp','Flag_of_Russia.svg.webp']){
  file('/assets/flags/'+flag,'../assets/flags/'+flag)
  if(!cloud)file('/demo/assets/flags/'+flag,'../assets/flags/'+flag)
 }
 for(const n of fs.readdirSync(path.join(__dirname,'../assets'))){
  if(!cloud)file('/demo/assets/'+n,'../assets/'+n)
  if(n==='google.svg'||n==='logo.svg'||n==='lucide.min.js'||n.endsWith('.jpg')||n.endsWith('.woff2'))file('/assets/'+n,'../assets/'+n)
 }
 api.get('/health',async()=>({status:'ok'}))
 api.get('/api/categories',async()=>categories)
 api.get('/api/moods',async()=>moods)
 const venueColumns='d.*,v.hours,v.phone,v.main_category,v.subcategory,v.mood_tags,v.created_at,v.popularity_count,v.rating,v.price_for_two,v.latitude,v.longitude,octet_length(v.photo) AS photo_size,d.checked_on::text AS checked_on'
 api.get('/api/venues',async req=>{
  const q=field(req.query.q,120,true),city=field(req.query.city,100,true)
  const {rows}=await db.query(`SELECT ${venueColumns} FROM wamo.directory d JOIN wamo.venues v ON v.id=d.id
    WHERE ($1='' OR position(lower($1) in lower(concat_ws(' ',d.name,d.category,d.city,d.address,v.main_category,v.subcategory)))>0)
    AND ($2='' OR d.city=$2) AND ($3=false OR json_array_length(d.offers)>0)
    ORDER BY d.name,d.id LIMIT 500`,[q,city,req.query.offers==='1'])
  return rows
 })
 api.get('/api/venues/:id',async req=>{
  const result=await db.query(`SELECT ${venueColumns} FROM wamo.directory d JOIN wamo.venues v ON v.id=d.id WHERE d.id=$1`,[uuid(req.params.id)])
  return result.rows[0]||fail(404,'Venue not listed')
 })
 api.register(async admin=>{
  admin.addHook('onRequest',async req=>{
   const provided=Buffer.from(req.headers.authorization||'')
   if(secret.length!==provided.length||!timingSafeEqual(secret,provided))fail(401,'Enter the local admin key')
  })
  require('./photos.cjs').routes(api,admin,db,uuid,fail)
  require('./stories.cjs').admin(admin,db,fail)
  require('./billing.cjs').admin(admin,db,fail)
  require('./ideas.cjs')(api,admin,db,field,uuid,fail)
  admin.get('/venues',async()=> (await db.query(`SELECT v.id,v.name,v.phone,v.hours,v.city,v.address,v.category,v.main_category,v.subcategory,v.mood_tags,v.created_at,v.popularity_count,v.rating,v.price_for_two,v.latitude,v.longitude,v.source,v.outreach,v.published,v.agreement,v.archived,octet_length(v.photo) photo_size,v.checked_on::text AS checked_on,
   COALESCE((SELECT json_agg(o ORDER BY created_at DESC) FROM wamo.offers o WHERE o.venue_id=v.id),'[]'::json) offers
   FROM wamo.venues v ORDER BY updated_at DESC`)).rows)
  async function edit(req){
   const b=req.body||{},source=field(b.source,800)
   if(!URL.canParse(source)||new URL(source).protocol!=='https:'||new URL(source).username||new URL(source).password)fail(400,'Provide a public HTTPS source')
   const status=b.outreach??'uncontacted'
   if(!['uncontacted','contacted','declined','partner','removed'].includes(status))fail(400,'Invalid status')
   const classify=b.main_category!==undefined
   if(!classify&&b.subcategory!==undefined)fail(400,'Choose a main category')
   const main=classify?categories.find(c=>c.name===b.main_category):null
   if(classify&&(!main||typeof (b.subcategory??'')!=='string'||(b.subcategory&&!main.subcategories.includes(b.subcategory))))fail(400,'Choose a valid category and subcategory')
   const hasMoods=b.mood_tags!==undefined
   if(hasMoods&&(!Array.isArray(b.mood_tags)||b.mood_tags.length>moods.length||new Set(b.mood_tags).size!==b.mood_tags.length||!b.mood_tags.every(name=>moods.some(m=>m.name===name))))fail(400,'Choose valid moods')
   const metricNames=['popularity_count','rating','price_for_two','latitude','longitude'],hasMetrics=b.sort_metrics!==undefined
   const metrics=hasMetrics?b.sort_metrics:Object.fromEntries(metricNames.map(k=>[k,null]))
   if(!metrics||typeof metrics!=='object'||Array.isArray(metrics)||Object.keys(metrics).length!==metricNames.length||!metricNames.every(k=>Object.hasOwn(metrics,k)))fail(400,'Provide all sorting fields, using null for unknown values')
   const valid=(x,min,max)=>x===null||(typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max)
   if(!valid(metrics.popularity_count,0,2147483647)||(metrics.popularity_count!==null&&!Number.isInteger(metrics.popularity_count))||
    !valid(metrics.rating,0,5)||!valid(metrics.price_for_two,0,1000000000)||!valid(metrics.latitude,-90,90)||!valid(metrics.longitude,-180,180)||
    ((metrics.latitude===null)!==(metrics.longitude===null)))fail(400,'Check sorting values and provide both coordinates together')
   if((!req.params.id||hasMetrics)&&metrics.latitude===null)fail(400,'Latitude and longitude are required to place the venue on the map')
   const metricValues=metricNames.map(k=>metrics[k])
   const photo=require('./photos.cjs').picture(b,fail)
   const args=[field(b.name,150),field(b.city,100),field(b.address,300),field(b.category,90),source,status!=='removed'&&b.published===true,status,status==='partner'?field(b.agreement,300):'']
   const phone=field(b.phone,40,true),hours=field(b.hours,300,true)
   if(phone&&!/^\+?[0-9() -]{5,40}$/.test(phone))fail(400,'გადაამოწმე ტელეფონის ნომერი')
   let result
   if(req.params.id){
    result=await db.query(`UPDATE wamo.venues SET name=$1,city=$2,address=$3,category=$4,source=$5,published=$6,outreach=$7,agreement=$8,phone=coalesce($13,phone),hours=coalesce($14,hours),updated_at=now(),
    photo=CASE WHEN $12 THEN $11 ELSE photo END,checked_on=CASE WHEN $10 THEN current_date ELSE checked_on END,
    main_category=CASE WHEN $15 THEN $16 ELSE main_category END,subcategory=CASE WHEN $15 THEN $17 ELSE subcategory END,
    mood_tags=CASE WHEN $18 THEN $19 ELSE mood_tags END,
    popularity_count=CASE WHEN $20 THEN $21 ELSE popularity_count END,rating=CASE WHEN $20 THEN $22 ELSE rating END,
    price_for_two=CASE WHEN $20 THEN $23 ELSE price_for_two END,latitude=CASE WHEN $20 THEN $24 ELSE latitude END,longitude=CASE WHEN $20 THEN $25 ELSE longitude END
    WHERE id=$9 AND NOT archived RETURNING id`,[...args,uuid(req.params.id),b.rechecked===true,photo,b.photo!==undefined,b.phone===undefined?null:phone,b.hours===undefined?null:hours,classify,main?.name??null,b.subcategory||null,hasMoods,b.mood_tags??[],hasMetrics,...metricValues])
   }else result=await db.query('INSERT INTO wamo.venues(name,city,address,category,source,published,outreach,agreement,photo,phone,hours,main_category,subcategory,mood_tags,popularity_count,rating,price_for_two,latitude,longitude) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING id',[...args,photo,phone,hours,main?.name??null,b.subcategory||null,b.mood_tags??[],...metricValues])
   return result.rows[0]||fail(404,'Unknown venue')
  }
  admin.post('/venues',{bodyLimit:840000},edit)
  admin.put('/venues/:id',{bodyLimit:840000},edit)
  admin.post('/venues/:id/offers',async req=>{
   const b=req.body||{}
   if(!Number.isInteger(b.discount)||b.discount<1||b.discount>100||![b.starts_on,b.ends_on].every(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)))fail(400,'Check dates and discount')
   const original=b.original_price_for_two??null,sale=b.sale_price_for_two??null
   const money=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1000000000&&Math.abs(x-Math.round(x*100)/100)<1e-7
   if((original===null)!==(sale===null)||(original!==null&&(!money(original)||!money(sale)||original<=0||sale>=original||
    Math.round(Math.round(original*100)*(100-b.discount)/100)!==Math.round(sale*100))))fail(400,'Provide matching original and discounted prices for two')
   const result=await db.query(`WITH partner AS (SELECT id FROM wamo.venues WHERE id=$1 AND published AND outreach='partner' FOR UPDATE)
    INSERT INTO wamo.offers(venue_id,title,terms,discount,approval,starts_on,ends_on,original_price_for_two,sale_price_for_two)
    SELECT id,$2,$3,$4,$5,$6,$7,$8,$9 FROM partner RETURNING id`,[uuid(req.params.id),field(b.title),field(b.terms,1200),b.discount,field(b.approval,300),b.starts_on,b.ends_on,original,sale])
   return result.rows[0]||fail(409,'A published partner agreement is required')
  })
  admin.delete('/offers/:id',async req=>{
   const result=await db.query('UPDATE wamo.offers SET active=false WHERE id=$1 RETURNING id',[uuid(req.params.id)])
   return result.rows[0]||fail(404,'Unknown offer')
  })
 },{prefix:'/api/admin'})
 return api
}
module.exports={build}
