const {test} = require('node:test')
const assert = require('node:assert/strict')
const {activationIssues,eligibleTimes} = require('../lib/academy-checks.ts')
const today = '2030-06-15'
const terms = {
  name:'학원', address:'지역', public_phone:'전화', business_number:'번호', refund_policy:'안내',
  mou_signed_on:today, expires_on:today, registration_checked:true, insurance_checked:true,
}
test('activation checks handle blank values, future signing and end dates by Korean calendar day', () => {
  assert.deepEqual(activationIssues(terms,today),[])
  for (const field of ['address','public_phone','name','business_number','refund_policy']) {
    assert.equal(activationIssues({...terms,[field]:'   '},today)[0].field,field)
  }
  assert.equal(activationIssues({...terms,mou_signed_on:'2030-06-16',expires_on:null},today)[0].field,'mou_signed_on')
  assert.equal(activationIssues({...terms,expires_on:'2030-06-14'},today)[0].field,'expires_on')
  assert.equal(activationIssues({...terms,registration_checked:false,insurance_checked:false},today).length,2)
})

test('first lesson uses linked instructors inside the contract and sorts by date and time', () => {
  const slot=(id,day,hour)=>({instructor_id:id,lesson_date:day,start_time:hour})
  const rows=[slot('a','2030-06-16','09:00'),slot('b',today,'09:00'),slot('a',today,'12:00'),
    slot('a',today,'11:00'),slot('a','2030-06-14','14:00')]
  assert.deepEqual(eligibleTimes(rows,['a'],terms),[rows[3],rows[2]])
  assert.deepEqual(eligibleTimes(rows,['a'],{...terms,expires_on:null}),[rows[3],rows[2],rows[0]])
  assert.deepEqual(eligibleTimes(rows,['a'],{...terms,mou_signed_on:null}),[])
  assert.deepEqual(eligibleTimes(rows,[],terms),[])
})
