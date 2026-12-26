const {pool,setup}=require('./local.cjs')
const listings=[
 ['Fabrika Tbilisi','ეგნატე ნინოშვილის ქ. 8','კულტურული სივრცე','https://fabrikatbilisi.com/contact/'],
 ['Café Stamba','მერაბ კოსტავას ქ. 14','კაფე','https://guest.stambahotel.com/cafe-stamba'],
 ['Funicular Restaurant','მთაწმინდის პლატო','რესტორანი','https://restaurant.funicular.ge/']
]
async function seed(db){
 try{
  for(const [name,address,category,source] of listings){
   await db.query(`INSERT INTO wamo.venues(name,city,address,category,source,published)
   SELECT $1,'თბილისი',$2,$3,$4,true WHERE NOT EXISTS (SELECT FROM wamo.venues WHERE source=$4)
   ON CONFLICT DO NOTHING`,[name,address,category,source])
  }
  console.log('Directory rows:',(await db.query('SELECT count(*) FROM wamo.directory')).rows[0].count)
 }finally{await db.end()}
}
module.exports=seed
if(require.main===module)setup().then(()=>seed(pool())).catch(e=>{console.error(e.message);process.exitCode=1})
