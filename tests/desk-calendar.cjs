const { test } = require('node:test')
const assert = require('node:assert/strict')
const { blockedCar, deskIssue } = require('../lib/dispatch.ts')

const day = '2030-06-15'
const now = Date.parse(day + 'T10:00:59+09:00')
const car = { id:1, active:true, buffer:20, model:'A' }
const otherCar = { ...car, id:2 }
const lesson = { day, id:'lesson', teacherId:'coach', state:'requested', vehicle:null, held:1,
  model:'A', start:'12:00', minutes:120, availableAt:day + ' 14:20' }
const target = { day, teacherId:'coach', start:'10:00', minutes:120 }
const week = { lessons:[lesson], blocks:[] }
const check = (changes, v=car, data=week) => deskIssue({ ...target, ...changes }, v, data, now)

test('desk blocks past minutes and next-day work but allows exactly midnight', () => {
  assert.match(check({ start:'09:59' }), /지난 시간/)
  assert.equal(check({ start:'10:00', minutes:1 }), '')
  assert.equal(check({ start:'22:00' }), '')
  assert.match(check({ start:'22:01' }), /자정/)
  assert.match(check({ minutes:0 }), /소요 시간/)
  assert.match(check({ minutes:1.5 }), /소요 시간/)
})

test('teacher, held vehicle and travel time use exclusive release boundaries', () => {
  assert.match(check({ start:'14:19', teacherId:'other' }), /수업·이동/)
  assert.match(check({ start:'14:19' }, otherCar), /교관/)
  assert.equal(check({ start:'14:20' }), '')
  assert.match(check({ minutes:101 }), /겹침/)
  assert.equal(check({ minutes:100 }), '')
  assert.equal(check({ teacherId:null }), '') // Maintenance has no travel buffer.
  assert.equal(check({},car,{lessons:[{...lesson,state:'cancelled'}]}),'')
  assert.equal(blockedCar(car,lesson,week.lessons),'')
  assert.match(blockedCar(otherCar,{...lesson,id:'another'},week.lessons), /교관/)
})

test('external reservations carry into the next day and maintenance does not reserve a teacher', () => {
  const next = '2030-06-16'
  const block = { day, start:'23:00', minutes:60, vehicle:1, teacherId:'coach', availableAt:next+' 00:20' }
  const weekly = { lessons:[], blocks:[block] }
  assert.match(check({day:next,start:'00:19'},otherCar,weekly), /교관 외부/)
  assert.equal(check({day:next,start:'00:20'},car,weekly),'')
  assert.match(check({day:next,start:'00:00',teacherId:null},car,weekly), /정비/)
  assert.equal(check({day:next,start:'00:00',teacherId:null},otherCar,weekly),'')
})
