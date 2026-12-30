const test=require('node:test')
const assert=require('node:assert/strict')
const {choose}=require('./random-date.cjs')
const now=new Date('2026-06-15T08:00:00Z')
const venue=(id,fields={})=>({id,name:id,category:id,main_category:id,hours:'24/7',city:'Tbilisi',mood_tags:['cozy'],price_for_two:30,environment:'indoor',...fields})
const a=venue('a'),b=venue('b'),c=venue('c')
function run(rows,filters={},condition='sun',time=now,ideas=[]){
 const weather=Array.from({length:6},(_,i)=>({time:new Date(+time+i*3600000).toISOString(),condition,wind:6}))
 return choose(rows,ideas,{city:'Tbilisi',count:1,ids:['a','b','c'],ideaIds:['idea'],...filters},weather,time,()=>0)
}
test('Random date filters the pool before choosing and never fills from outside it',()=>{
 for(const fields of [{city:'Batumi'},{hours:null},{hours:'13:00-22:00'},{mood_tags:[]},{price_for_two:null},{price_for_two:51}]){
  assert.equal(run([{...a,...fields},b],{mood:'cozy',maxCost:50}).key,'b')
 }
 assert.equal(run([a],{ids:[]}).stops.length,0)
 assert.equal(run([{...a,hours:'08:00-12:32'}]).minutes,30)
 assert.equal(run([a,b],{last:'a'}).key,'b')
})
test('Random date enforces adjacent moods, distinct categories, hours and total',()=>{
 const plan=rows=>run(rows,{count:3,maxCost:90})
 assert.equal(plan([a,{...b,mood_tags:['cozy','fun']},{...c,mood_tags:['fun']}]).minutes,210)
 for(const fields of [{main_category:'a'},{price_for_two:31},{mood_tags:['active']}])
  assert.equal(plan([a,b,{...c,...fields}]).stops.length,0)
 assert.equal(plan([a,b,c].map(v=>({...v,hours:'08:00-14:00'}))).stops.length,0)
})
test('Outdoor stops respect weather and winter nights',()=>{
 const park={...a,environment:'outdoor'}
 assert.equal(run([park]).key,'a')
 for(const condition of ['rain','snow','wind'])assert.equal(run([park],{},condition).stops.length,0)
 assert.equal(run([park],{},'sun',new Date('2026-12-15T16:00Z')).stops.length,0)
 assert.equal(run([{...a,weather_suitability:['sun']}],{},'rain').stops.length,0)
})
test('Published dates also require every stop to be eligible',()=>{
 const idea={id:'idea',minutes:75,budget:60,stops:[a,b].map((v,i)=>({venue_id:v.id,minutes:30,travel:i*15,budget:30}))}
 const pick=rows=>run(rows,{count:2,ids:[]},'sun',now,[idea])
 assert.equal(pick([a,b]).ideaId,'idea')
 assert.equal(pick([a,{...b,hours:'09:00-12:40'}]).stops.length,0)
})
test('A later outdoor stop requires suitable weather now and throughout the visit',()=>{
 const rows=[a,{...b,environment:'outdoor'}]
 const criteria={city:'Tbilisi',count:2,ids:['a','b'],ideaIds:[]}
 const forecast=['rain','sun','sun'].map((condition,i)=>({time:new Date(+now+i*3600000).toISOString(),condition}))
 assert.equal(choose(rows,[],criteria,forecast,now).stops.length,0)
 forecast[0].condition='sun'
 assert.equal(choose(rows,[],criteria,forecast,now).stops.length,2)
})

test('Later includes closed places without using current weather and honors space',()=>{
 const later={timing:'later',day:'2028-06-15',start:'19:45'}
 const park={...a,hours:null,environment:'outdoor'}
 assert.equal(run([park],{},'rain').stops.length,0)
 assert.equal(run([park],{...later,space:'outdoor'},'rain').start,'19:45')
 assert.equal(run([park],{...later,space:'indoor'}).stops.length,0)
 assert.equal(run([park],{...later,space:'both'}).stops.length,0)
 for(const space of ['indoor','outdoor','both'])assert.equal(run([{...a,environment:'both'}],{space}).key,'a')
 assert.equal(run([{...a,environment:'both'}],{space:'outdoor'},'rain').stops.length,0)
})
test('Mixed tiers and complementary types use the sum for two',()=>{
 const main_category='კვება და სასმელი რესტორნები'
 const cafe={...a,main_category,subcategory:'კაფეები',price_for_two:0}
 const bar={...b,main_category,subcategory:'ბარები',price_for_two:175}
 const plan=run([cafe,bar,c],{count:3,maxCost:205})
 assert.equal(plan.total,205)
 assert.equal(plan.minutes,210)
 assert.equal(run([cafe,bar,c],{count:3,maxCost:204}).stops.length,0)
 assert.equal(run([cafe,{...bar,subcategory:'კაფეები'}],{count:2}).stops.length,0)
})
test('Recent visits lower priority and birthday venues gain priority without excluding alternatives',()=>{
 const pick=filters=>choose([a,{...b,birthday_suitable:true}],[],{ids:['a','b'],city:'Tbilisi',count:1,...filters},[],now,()=>0.3)
 assert.equal(pick({}).key,'a')
 assert.equal(pick({recent:['a']}).key,'b')
 assert.equal(pick({birthday:true}).birthday,true)
 assert.equal(pick({recent:['a'],ids:['a']}).key,'a')
})

test('Replacing any one venue preserves order and recomputes the total',()=>{
 const ids=['a','b','c']
 for(const index of [0,1,2]){
  const rows=[a,b,c,venue('d',{price_for_two:45})]
  const filters={count:3,ids:[...ids,'d'],swap:{index,ids},maxCost:105}
  const result=run(rows,filters)
  assert.equal(result.total,105)
  assert.deepEqual(result.stops.map(s=>s.venue_id),ids.map((id,i)=>i===index?'d':id))
  assert.equal(run(rows,{...filters,maxCost:104}).stops.length,0)
  assert.equal(run(rows.slice(0,3),filters).stops.length,0)
  assert.equal(run([...rows.slice(0,3),venue('d',{hours:null})],filters).stops.length,0)
 }
})
