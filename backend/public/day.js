function dayTime(start,offset){
 const [h,m]=(start||'10:00').split(':').map(Number),t=h*60+m+offset
 return [Math.floor(t/60)%24,t%60].map(n=>String(n).padStart(2,'0')).join(':')+(t>=1440?' +1':'')
}
function dayEditor(root,venues,initial,start,notify=()=>{},t=(ka,en)=>en,hideTravel=false){
 const make=(parent,tag,text='')=>{
  const el=document.createElement(tag)
  el.textContent=text;parent.append(el);return el
 }
 root.replaceChildren()
 const rows=make(root,'div'),plus=make(root,'button',t('+ გაჩერება','+ Add stop','+ Добавить место')),total=make(root,'strong')
 plus.type='button'
 const list=()=>Array.from(rows.children)
 function read(){
  return list().map(({controls:c},i)=>({
   venue_id:c.place.value,activity:c.activity.value.trim(),minutes:Number(c.minutes.value),
   budget:c.cost.value===''?null:Number(c.cost.value),travel:i?Number(c.travel.value):0
  }))
 }
 function refresh(){
  let duration=0,cost=0,unknown=false
  const stops=read()
  list().forEach(({controls:c},i)=>{
   const s=stops[i]
   duration+=s.travel
   c.heading.textContent=(i+1)+'  ·  '+dayTime(start.value,duration)+' – '+dayTime(start.value,duration+s.minutes)
   duration+=s.minutes;cost+=s.budget||0;unknown||=s.budget===null
   c.travel.parentElement.hidden=hideTravel||!i;c.travel.disabled=!i
   c.up.disabled=!i;c.down.disabled=i===stops.length-1;c.remove.disabled=stops.length===1
  })
  plus.disabled=stops.length>=20
  const summary=duration+' '+t('წთ','min','мин')+' · '+(unknown?t('ფასი უცნობია','Total pending','Цена уточняется'):'≈ ₾'+cost+' / 2')
  total.textContent=summary
  start.setCustomValidity(duration>1440||cost>100000?t('შეამოწმეთ დრო და ფასი','Maximum 24 hours and ₾100,000','Не более 24 часов и ₾100 000'):'')
  notify(stops,summary)
 }
 function append(s={}){
  const row=make(rows,'div'),bar=make(row,'div'),c=row.controls={}
  row.className='day-stop';bar.className='day-bar'
  c.heading=make(bar,'b')
  function action(label,fn){
   const b=make(bar,'button',label);b.type='button';b.onclick=()=>{fn();refresh()};return b
  }
  c.up=action('↑',()=>rows.insertBefore(row,row.previousElementSibling))
  c.down=action('↓',()=>rows.insertBefore(row.nextElementSibling,row))
  c.remove=action('×',()=>row.remove())
  c.remove.ariaLabel=t('წაშლა','Remove stop','Удалить место')
  function field(label,type,value='',parent=row){
   const el=make(make(parent,'label',label),type==='textarea'||type==='select'?type:'input')
   if(el.tagName==='INPUT')el.type=type
   el.value=value??'';return el
  }
  const q=field(t('მოძებნე ადგილი','Find a place','Найти место'),'search')
  c.place=field(t('ადგილი','Place','Место'),'select');c.place.required=true
  function options(id){
   const term=q.value.toLowerCase().trim()
   const matches=venues.filter(v=>[v.name,v.city,v.address,v.category].join(' ').toLowerCase().includes(term))
   c.place.replaceChildren(new Option(t('აირჩიე','Choose a place','Выберите место'),''),...matches.map(v=>new Option(v.name+' · '+v.address,v.id)))
   c.place.value=matches.some(v=>v.id===id)?id:''
  }
  options(s.venue_id)
  q.oninput=()=>options(c.place.value)
  c.activity=field(t('რას გააკეთებთ?','What happens here?','Что запланировано?'),'textarea',s.activity)
  c.activity.required=true;c.activity.maxLength=3000;c.activity.rows=3
  const grid=make(row,'div');grid.className='day-values';if(hideTravel)grid.style.gridTemplateColumns='repeat(2,minmax(0,1fr))'
  c.travel=field(t('გზა (წთ)','Travel before (min)','Дорога (мин)'),'number',s.travel??0,grid)
  c.minutes=field(t('დრო (წთ)','Stay (min)','Время (мин)'),'number',s.minutes??60,grid)
  c.cost=field(t('ფასი ₾ / 2','Cost ₾ / 2','Цена ₾ / 2'),'number',s.budget,grid)
  for(const n of [c.minutes,c.travel,c.cost]){n.min=n===c.minutes?5:0;n.max=n===c.cost?100000:1440;n.required=n!==c.cost}
  return row
 }
 plus.onclick=()=>{const row=append();refresh();row.querySelector('input').focus()}
 rows.oninput=refresh;start.oninput=refresh
 for(const s of initial?.length?initial:[{}])append(s)
 refresh()
 return read
}
