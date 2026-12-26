
function postActions(i){
 const p=db.posts[i]
 return `<div class="wrap">${btn(icon('message-circle'),`modal('კომენტარები',comments('p${i}'))`)}${btn(icon('share-2'),`sharePost(${i})`)}${btn(icon('expand'),`fullPhoto(this.closest('section').querySelector('.photo').src)`)}${p.own?btn(icon('pencil'),`editPost(${i})`)+btn(icon('trash'),`erasePost(${i})`):''}</div>`
}
function sharePost(i){modal('გაზიარება','<p>'+safe(db.posts[i].text)+'</p>'+btn('კოპირება','copyOffer()','cta'))}
function editPost(i){
 const p=db.posts[i]
 modal('პოსტი',form(input('text','პოსტი','text',p.text)+privacy(p.visibility),'edit:'+i))
}
function privacy(value){return selectField('visibility',['ყველა','გამომწერები','წყვილი','მხოლოდ მე'],value)+'<small>დემო · მხოლოდ ამ მოწყობილობაზე</small>'}
function erasePost(i){
 if(!confirm(localText('წაშლა')+'?'))return
 db.posts.splice(i,1)
 for(const key of ['bookmarks','likes'])db[key]=db[key].filter(n=>n!==i).map(n=>n>i?n-1:n)
 for(let n=i;n<db.posts.length;n++)db.comments['p'+n]=db.comments['p'+(n+1)]||[]
 delete db.comments['p'+db.posts.length];save();go('feed')
}
function draftPhoto(file){
 if(!file)return
 const img=$('#preview')
 img.onload=()=>URL.revokeObjectURL(img.src)
 img.src=URL.createObjectURL(file)
}
function coupleSpace(){
 const days=db.since?Math.max(0,Math.floor((Date.parse(today())-Date.parse(db.since))/86400000)):0
 return title(safe(db.couple),'დემო · მხოლოდ ამ მოწყობილობაზე')+stats([[days,'დღე'],[db.history.length,'პაემანი'],['₾'+savings(),'დანაზოგი']])+countdown()+entry('favorites','heart','ფავორიტები')+entry('calendar','calendar','ჩემი პაემნები')+entry('archive','camera','არქივი')+
 box(input('since','ერთად','date',db.since).replace('<input',`<input onchange="pref('since',this.value)"`)+
 (db.linked?btn('გაუქმება',`if(confirm(localText('გაუქმება')+'?')){db.invite='';pref('linked',false)}`):db.invite?`<p>${safe(db.code||'DEMO-024')}</p>`+btn('კოპირება',`navigator.clipboard.writeText(db.code||'DEMO-024').then(()=>toast('✓')).catch(()=>toast('DEMO'))`)+btn('მიღება',`pref('linked',true)`)+btn('უარი',`pref('invite','')`):''))
}
function insights(){
 const n=[1,4,12][filters.range||0]
 return '<small>DEMO · WAMO STUDIO</small>'+chips('range',['7 d','28 d','84 d'])+box(`<div class="bars">${[39,22,47,80,64,45,95].map((x,i)=>`<i style="height:${(x+i*n)%100}%"></i>`).join('')}</div>`)+stats([[2712*n,'ნახვები'],[226*n,'შენახვები'],[29*n,'ჯავშნები']])+box('<b class="gold">₾'+2465*n+'</b> · შემოსავალი')
}
function offerEditor(i=-1){
 const o=db.offers[i]||{}
 modal('შეთავაზება',form(input('title','სათაური','text',o.title)+input('price','ფასი ₾','number',o.price)+input('off','ფასდაკლება %','number',o.off||0).replace('min="0"','min="0" max="100"'),'offer:'+i))
}
function offerList(){
 return db.offers.map((o,i)=>box(`<b>${safe(o.title)}</b> · <del>₾${safe(o.price)}</del> → ₾${(+o.price*(100-(+o.off||0))/100).toFixed(2)}<br>`+btn(icon('pencil'),`offerEditor(${i})`)+btn(o.disabled?'OFF':'ON',`db.offers[${i}].disabled=!db.offers[${i}].disabled;save();render(false)`))).join('')
}
function moderation(){
 const records=[db.name,db.application?.name,...db.offers.map(x=>x.title),...db.posts.map(x=>x.text)].filter(Boolean)
 return '<details><summary>DEMO · '+localText('ადმინ პანელი')+'</summary>'+records.map((x,i)=>box(safe(x)+btn(icon('flag'),`flagRecord(${i})`,db.flags?.includes(x)?'on':''))).join('')+(db.audit||[]).map(x=>`<small>${safe(x)}</small>`).join('')+'</details>'
}
function flagRecord(i){
 const name=[db.name,db.application?.name,...db.offers.map(x=>x.title),...db.posts.map(x=>x.text)].filter(Boolean)[i]
 db.flags??=[];db.audit??=[]
 db.audit.unshift(stamp()+' · '+(db.flags.includes(name)?'−':'+')+' '+name)
 toggle('flags',name);$('main details').open=true
}

