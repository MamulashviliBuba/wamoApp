(()=>{
 const panel=$('review'),root=panel.querySelector('div')
 async function loadReview(){
  if(!panel.open)return
  try{
   const result=await call('review')
   root.replaceChildren()
   for(const [kind,title] of Object.entries({suggestions:'ახალი განაცხადები',stories:'საჯარო პოსტები',replies:'კომენტარები'})){
    add(root,'h3',title+' ('+result[kind].length+')')
    for(const row of result[kind]){
     const article=document.createElement('article')
     root.append(article)
     add(article,'p',row.body||[row.name,row.address,row.contact].join(' · '))
     if(row.photo)add(article,'button','ფოტოს ნახვა',async e=>{
      const res=await fetch('/api/admin/review/'+kind+'/'+row.id+'/photo',{headers:{Authorization:'Bearer '+key}})
      if(!res.ok)return error(Error('ფოტო მიუწვდომელია'))
      const img=document.createElement('img')
      img.alt='ფოტო';img.src=URL.createObjectURL(await res.blob());img.onload=()=>URL.revokeObjectURL(img.src)
      article.prepend(img);e.target.remove()
     })
     const action=(label,status)=>add(article,'button',label,async()=>{
      if(!confirm(label+'?'))return
      try{await call('review','POST',{kind,id:row.id,status});await loadReview()}catch{error(Error('სცადე ხელახლა'))}
     })
     if(kind==='suggestions'){
      action('დამტკიცება გამოქვეყნების გარეშე','approved')
      action('უარყოფა','declined')
     }else action('წაშლა')
    }
   }
  }catch{root.textContent='მონაცემები ვერ ჩაიტვირთა.'}
 }
 panel.ontoggle=loadReview
})()
