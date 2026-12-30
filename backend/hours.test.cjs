const test=require('node:test')
const assert=require('node:assert/strict')
const hours=require('./public/hours.js')
test('Tbilisi venue schedules, exact boundaries and overnight shifts',()=>{
 const at=(raw,time)=>hours.read(raw,new Date(time+'+04:00'))
 const week='Mon-Fri 09:00-12:00, 13:00-18:00; Sat 20:00-02:00; Sun closed'
 for(const [time,expected] of [['28T09:00',true],['28T12:00',false],['28T13:00',true],['28T18:00',false],['27T01:59',true],['27T02:00',false]])
  assert.equal(at(week,'2026-12-'+time).active,expected)
 const midnight='2026-12-28T00:00'
 assert.equal(at('24/7',midnight).active,true)
 assert.equal(at('9:00 – 24:00',midnight).active,false)
 assert.equal(at('19:00-02:00',midnight).carry,'19:00–02:00')
 for(const value of [null,'','09:00-25:00','Mon 09:00-12:00','unknown','10:00-10:00'])assert.equal(at(value,midnight),null)
})
