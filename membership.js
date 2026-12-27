const membership=(()=>{
 const demo=[ [1,15,10],[3,45,27],[5,75,40],[6,90,48],[12,180,84] ].map(([months,r,p])=>({months,regular:r*100,promo:p*100,trial:7}))
 const gel=n=>Number((n/100).toFixed(2))+' ₾'
 const date=d=>new Intl.DateTimeFormat('ka-GE',{timeZone:'Asia/Tbilisi',dateStyle:'long',timeStyle:'short'}).format(new Date(d))
 const every=n=>n===1?'ყოველთვე':'ყოველ '+n+' თვეში'
 const page=()=>'<section lang="ka" id="membership" aria-live="polite">იტვირთება…</section>'
 async function request(path='',body){
  const res=await fetch('/api/membership'+path,body?{method:'POST',headers:{'Content-Type':'application/json','X-Wamo':'1'},body:JSON.stringify(body)}:{})
  if(!res.ok)throw Error()
  return res.json()
 }
 function card(p,i){
  const {months:n,regular:r,promo,trial}=p,a=promo??r
  const tag=n===3?'პოპულარული':n===12?'საუკეთესო ფასი':''
  return `<label class="mp-card"><span class="mp-choice"><input type="radio" name="duration" value="${i}">
   <span class="mp-title"><strong>${n} თვე</strong>${tag?'<em>'+tag+'</em>':''}</span></span>
   <span class="mp-cost">${a<r?'<s>'+gel(r)+'</s>':''}<b>${gel(a)}</b> / ${n} თვე</span>
   <span class="mp-value">თვეში საშუალოდ<b>${gel(a/n)}</b></span><span class="mp-save">დაზოგავ<b>${gel(r-a)}</b></span>
   <span class="mp-foot"><em>${trial?trial+' დღე უფასოდ':'საცდელი პერიოდის გარეშე'}</em>ავტომატური განახლება ${every(n)}</span>
   <span class="mp-select">გეგმის არჩევა</span></label>`
 }
 async function mount(live=true,tick=0){
  const root=document.getElementById('membership')
  if(!root)return
  const find=s=>root.querySelector(s)
  function retry(){
   root.innerHTML='<p role="alert">მოთხოვნა ვერ შესრულდა. გადაამოწმე გამოწერის სტატუსი.</p><button class="cta">განახლება</button>'
   find('button').onclick=()=>mount(live)
  }
  let data
  try{data=live?await request():{plans:demo}}catch{return retry()}
  if(!root.isConnected)return
  const {plans,current:m,ready,test}=data
  const intro='<h1>ჩემი გამოწერა</h1>'+(test?'<p>სატესტო რეჟიმი · თანხა არ ჩამოგეჭრება</p>':'')
  if(m&&m.state!=='failed'){
   const pending=m.state==='pending',busy=m.state==='processing',cancel=m.cancelled_at
   const state=pending?'ბარათის დადასტურების მოლოდინში':busy?'გადახდა მუშავდება':cancel?'განახლება გაუქმებულია':m.state==='trial'?'საცდელი პერიოდი':'აქტიური გამოწერა'
   root.innerHTML=intro+`<article><strong>${state}</strong><h2>${m.months} თვე · ${gel(m.amount)}</h2>
   ${pending?'ბარათის დამატების შემდეგ სტატუსი ავტომატურად განახლდება.':busy?'მიმდინარე გადახდა უკვე დაწყებულია.'+(cancel?' მომდევნო განახლება გაუქმებულია.':''):
    cancel?'სარგებლობა შეგიძლია ამ დრომდე — '+date(m.due):'შემდეგი გადახდა · '+gel(m.amount)+'<br>'+date(m.due)+' (თბილისი)<br>ავტომატური განახლება '+every(m.months)}
    ${!cancel?'<button class="mp-stop">'+(pending?'ბარათის დამატების გაუქმება':'ავტომატური განახლების გაუქმება')+'</button>':''}</article>`
   if(!cancel)find('button').onclick=async e=>{
    if(!confirm(pending?'გავაუქმოთ ბარათის დამატება?':'გავაუქმოთ მომდევნო განახლებები?'))return
    e.currentTarget.disabled=true
    try{await request('/cancel',{id:m.id});mount()}catch{retry()}
   }
   const article=find('article')
   if((pending||busy)&&tick<12)setTimeout(()=>{if(root.isConnected&&root.querySelector('article')===article)mount(true,tick+1)},5000)
   return
  }
  root.innerHTML=intro+(!ready?'<div class="billing-note">გადახდები ჯერ მიუწვდომელია. თანხა არ ჩამოგეჭრება.</div>':'')+(m?'<p>გადახდა ვერ შესრულდა. შეგიძლია თავიდან აირჩიო გეგმა.</p>':'')+
   '<p>აირჩიე შენთვის სასურველი პერიოდი. გამოწერა ინდივიდუალურია.</p>'+
   '<div class="mp-list" role="radiogroup" aria-label="გამოწერის პერიოდი">'+plans.map(card).join('')+'</div>'+
   (plans.length?`<article><strong id="mp-summary"></strong><p id="mp-next"></p>
   ${ready?'<label class="mp-consent"><input type="checkbox"><span></span></label>':'<p>ბარათის დამატება ჯერ მიუწვდომელია. თანხა არ ჩამოგეჭრება.</p>'}
   <button class="cta" disabled>ბარათის დამატება</button></article>`:'<p>ამჟამად გამოწერა მიუწვდომელია.</p>')
  if(!plans.length)return
  const consent=find('[type=checkbox]'),button=find('button')
  function select(i){
   const p=plans[i],amount=gel(p.promo??p.regular)
   find('[value="'+i+'"]').checked=true
   find('#mp-summary').textContent=p.months+' თვე · '+amount
   find('#mp-next').textContent=(p.trial?'ბარათის დადასტურებიდან '+p.trial+' დღის შემდეგ':'ბარათის დადასტურებისთანავე')+' სრულად ჩამოგეჭრება '+amount+'. განახლების გაუქმება ნებისმიერ დროს შეგიძლია.'
   if(!ready)return
   consent.checked=false
   button.disabled=true
   find('.mp-consent span').textContent='ვეთანხმები ბარათის შენახვას და '+(p.trial?p.trial+' უფასო დღის შემდეგ ':'')+amount+'-ის ავტომატურ ჩამოჭრას '+every(p.months)+', გაუქმებამდე.'
   consent.onchange=()=>button.disabled=!consent.checked
   button.onclick=async()=>{
    if(!consent.checked)return
    root.querySelectorAll('button,input').forEach(el=>el.disabled=true)
    try{
     const {url}=await request('',{plan:p.id,revision:p.revision,authorize:true})
     if(root.isConnected)location.assign(url)
    }catch{retry()}
   }
  }
  find('.mp-list').onchange=e=>select(+e.target.value)
  select(Math.max(0,plans.findIndex(p=>p.months===3)))
 }
 return {page,mount}
})()
