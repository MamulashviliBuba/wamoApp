const {chromium}=require('playwright-core');
(async()=>{
const b=await chromium.launch({channel:'chrome'}),p=await b.newPage({offline:true}),url=require('url').pathToFileURL(require('path').resolve('index.html')).href
p.on('pageerror',e=>console.log(e.message))
await p.goto(url+'#home')
const routes=await p.evaluate(()=>Object.keys(pages))
let imgs=[]
for(let width of [375,1100]){
await p.setViewportSize({width,height:780})
for(let r of routes){
await p.evaluate(r=>{history.replaceState(null,'','#'+r);render()},r==='date'?'date/1':r)
await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))))
imgs.push((await p.screenshot({type:'jpeg',quality:72,path:'checks/'+process.argv[2]+'/'+width+'-'+r.replace('/','-')+'.jpg',animations:'disabled'})).toString('base64'))
}}
let data=await p.evaluate(async imgs=>{const routes=Object.keys(pages);let c=document.createElement('canvas');c.width=1440;c.height=5*300;let ctx=c.getContext('2d');for(let [i,s] of imgs.entries()){let im=new Image;im.src='data:image/jpeg;base64,'+s;await im.decode();let j=i%routes.length;ctx.drawImage(im,j%8*180,Math.floor(j/8)*300+(i>=routes.length?175:0),i>=routes.length?173:83,i>=routes.length?123:173)}return c.toDataURL('image/jpeg',.75).split(',')[1]},imgs)
require('fs').writeFileSync('checks/'+process.argv[2]+'.jpg',Buffer.from(data,'base64'))
await b.close()
})().catch(e=>{console.error(e);process.exit(1)})
