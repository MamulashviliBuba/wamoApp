const membership=(()=>{
 const demo=[ [1,15,10],[3,45,27],[5,75,40],[6,90,48],[12,180,84] ].map(([months,r,p])=>({months,regular:r*100,promo:p*100,trial:7}))
 const gel=n=>Number((n/100).toFixed(2))+' ₾'
 const months='იანვარი თებერვალი მარტი აპრილი მაისი ივნისი ივლისი აგვისტო სექტემბერი ოქტომბერი ნოემბერი დეკემბერი'.split(' ')
 const date=d=>{
  const format=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tbilisi',day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  const v=Object.fromEntries(format.formatToParts(new Date(d)).map(({type,value})=>[type,value]))
  return v.day+' '+months[Number(v.month)-1]+' '+v.year+' · '+v.hour+':'+v.minute
 }
 const every=n=>n===1?'ყოველთვე':'ყოველ '+n+' თვეში'
 const page=()=>'<section lang="ka" id="membership" aria-live="polite">იტვირთება…</section>'
 async function request(path='',body){
  const res=await fetch('/api/membership'+path,body?{method:'POST',headers:{'Content-Type':'application/json','X-Wamo':'1'},body:JSON.stringify(body)}:{})
  if(!res.ok)throw Error()
  return res.json()
 }
 const price=n=>'<b class="mp-gold"><span>₾</span>'+Number((n/100).toFixed(2))+'</b>'
 const pass=()=>`<div class="mp-pass">
  <svg aria-hidden="true" class="mp-waves" viewBox="0 0 360 150" preserveAspectRatio="none">
   ${Array.from({length:20},(_,i)=>`<path d="M-10 ${112+i*3} C145 ${226+i*2} 245 ${178-i*7} 375 ${98-i*6}"/>`).join('')}
  </svg>
  <div class="mp-seal" aria-hidden="true">${icon('crown')}${icon('sparkle')}${icon('sparkle')}</div>
  <div class="mp-eyebrow">წამო <span></span> პრემიუმი</div>
  <h2>მეტი თავგადასავალი</h2>
  <div class="mp-perks"><span>${icon('calendar-heart')}მზა პაემნები</span><span>${icon('venetian-mask')}ინკოგნიტო</span></div>
 </div>`
 function card(p,i){
  const {months:n,regular:r,promo,trial}=p,a=promo??r
  const tag=n===3?'პოპულარული':n===12?'საუკეთესო ფასი':''
  return `<label class="mp-option" style="--order:${Math.min(i,5)}">
   <input type="radio" name="duration" value="${i}">
   <span class="mp-top"><span class="mp-check">${icon('check')}</span><strong>${n} თვე</strong>
    ${tag?'<em class="'+(n===12?'best':'hot')+'">'+icon(n===12?'sparkles':'flame')+tag+'</em>':''}</span>
   <span class="mp-prices"><span class="mp-total">${price(a)}${a<r?'<s>'+gel(r)+'</s>':''}</span>
    <span class="mp-month">${gel(a/n)} / თვე</span></span>
   <span class="mp-bottom"><span>${icon('gift')}${trial?trial+' დღე უფასოდ':'საცდელი პერიოდის გარეშე'}</span>
    ${r>a?'<span class="mp-saved">'+icon('tag')+'დაზოგავ '+gel(r-a)+'</span>':''}</span>
   <span class="mp-renew">${icon('refresh-cw')}ავტოგანახლება ${every(n)}</span>
  </label>`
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
  const intro=pass()+(test?'<p class="mp-note">სატესტო რეჟიმი · თანხა არ ჩამოგეჭრება</p>':'')
  if(m&&m.state!=='failed'){
   const pending=m.state==='pending',busy=m.state==='processing',cancel=m.cancelled_at
   const state=pending?'ბარათის დადასტურების მოლოდინში':busy?'გადახდა მუშავდება':cancel?'განახლება გაუქმებულია':m.state==='trial'?'საცდელი პერიოდი':'აქტიური გამოწერა'
   root.innerHTML=intro+`<article class="mp-panel"><div class="mp-status">${icon(cancel?'calendar-off':pending||busy?'clock':'badge-check')}${state}</div>
    <div class="mp-prices"><strong>${m.months} თვე</strong>${price(m.amount)}</div>
    <div class="mp-rule"></div>
    ${pending?'<p>ბარათის დამატების შემდეგ სტატუსი ავტომატურად განახლდება.</p>':busy?'<p>მიმდინარე გადახდა უკვე დაწყებულია.'+(cancel?' მომდევნო განახლება გაუქმებულია.':'')+'</p>':
     '<p>'+(cancel?'წევრობა მოქმედებს მითითებულ დრომდე':'შემდეგი გადახდა · '+gel(m.amount))+'</p><strong>'+date(m.due)+'<br><small>თბილისის დროით</small></strong>'+(cancel?'':'<p class="mp-renew">'+icon('refresh-cw')+'ავტოგანახლება '+every(m.months)+'</p>')}
    ${!cancel?'<button class="mp-stop">'+(pending?'ბარათის დამატების გაუქმება':'ავტოგანახლების გაუქმება')+'</button>':''}</article>`
   icons()
   if(!cancel)find('button').onclick=async e=>{
    if(!confirm(pending?'გავაუქმოთ ბარათის დამატება?':'გავაუქმოთ მომდევნო განახლებები?'))return
    e.currentTarget.disabled=true
    try{await request('/cancel',{id:m.id});mount()}catch{retry()}
   }
   const article=find('article')
   if((pending||busy)&&tick<12)setTimeout(()=>{if(root.isConnected&&root.querySelector('article')===article)mount(true,tick+1)},5000)
   return
  }
  root.innerHTML=intro+(m?'<p role="alert">გადახდა ვერ შესრულდა. თავიდან აირჩიე გეგმა.</p>':'')+
   (plans.length?`<div class="mp-heading"><h2>აირჩიე გეგმა</h2><small>${icon('user-round')}ერთი წევრისთვის</small></div>
   <div class="mp-options" role="radiogroup" aria-label="გამოწერის პერიოდი">${plans.map(card).join('')}</div>
   <article class="mp-panel"><div class="mp-status">${icon('wallet')}შენი არჩევანი</div>
   <div id="mp-summary" class="mp-prices" aria-live="polite"></div><div class="mp-rule"></div>
   <p id="mp-next"></p>
   ${ready?'<label class="mp-consent"><input type="checkbox"><span></span></label><button class="cta" disabled>'+icon('credit-card')+'ბარათის დამატება</button>':'<div class="mp-note">'+icon('info')+'<span>გადახდები ჯერ მიუწვდომელია. თანხა არ ჩამოგეჭრება.</span></div>'}
   </article>`:'<p class="mp-note">ამჟამად გამოწერა მიუწვდომელია.</p>')
  icons()
  if(!plans.length)return
  const consent=find('[type=checkbox]'),button=find('button')
  function select(i){
   const p=plans[i],amount=gel(p.promo??p.regular)
   find('[value="'+i+'"]').checked=true
   find('#mp-summary').innerHTML='<strong>'+p.months+' თვე</strong>'+price(p.promo??p.regular)
   find('#mp-next').textContent=(p.trial?'ბარათის დადასტურებიდან '+p.trial+' დღის შემდეგ':'ბარათის დადასტურებისთანავე')+' სრულად ჩამოგეჭრება '+amount+'. განახლების გაუქმება ნებისმიერ დროს შეგიძლია.'
   if(!ready){find('#mp-next').textContent='ავტოგანახლება '+every(p.months)+(p.trial?' · '+p.trial+' დღე უფასოდ':'');return}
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
  find('.mp-options').onchange=e=>select(+e.target.value)
  select(Math.max(0,plans.findIndex(p=>p.months===3)))
 }
 return {page,mount}
})()
