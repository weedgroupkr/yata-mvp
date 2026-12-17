const test = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const {readFileSync} = require('node:fs')
const exportsForTest = {}
require('node:vm').runInNewContext(ts.transpileModule(readFileSync('lib/lesson-minutes.ts', 'utf8'),
  {compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText, {exports:exportsForTest})
const {teachingMinutes,validMinutes,formatMinutes} = exportsForTest
test('reservation duration and actual minutes are separate, historical minutes retain their original value', () => {
  assert.equal(teachingMinutes(120),100)
  assert.equal(formatMinutes(100),'1시간 40분')
  assert.equal(formatMinutes(120),'2시간')
  assert.equal(formatMinutes(100*3),'5시간')
  assert.equal(formatMinutes(0),'0분')
  for (const n of ['','0','-1','100.1','1e2','121']) assert.equal(validMinutes(n,120),false)
  for (const n of ['1','97','100','120']) assert.equal(validMinutes(n,120),true)
})
