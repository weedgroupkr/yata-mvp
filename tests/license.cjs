const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')

function load(file) {
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {}
  vm.runInNewContext(outputText, { exports })
  return exports
}

const { categories, steps, totalFee, mobileTotal, writtenExam, sources, won } = load('lib/license.ts')
const { questions, topics, trafficLaw, updateMistakes, readPractice } = load('lib/license-study.ts')

test('first license guide covers the test center path and its itemized fees', () => {
  assert.deepEqual(Array.from(steps, s => s.id), ['safety', 'health', 'written', 'course', 'permit', 'road', 'issue'])
  assert.deepEqual(Array.from(steps, s => s.fee), [0, 7000, 10000, 25000, 4000, 30000, 10000])
  assert.equal(won(totalFee), '86,000원')
  assert.equal(won(mobileTotal), '91,000원')
  assert.equal(won(steps[0].fee), '무료')
  assert.equal(categories.first.passing, 70)
  assert.equal(categories.second.passing, 60)
  assert.deepEqual({ ...writtenExam }, { count: 40, minutes: 40, maxScore: 100 })
  for (const step of steps) assert.ok(step.detail && step.bring && Object.values(sources).includes(step.source))
  for (const [key,url] of Object.entries(sources)) {
    if (key === 'koreanPdf') assert.equal(url, 'https://www.koroad.or.kr/file/FileDown.do?atchFileId=FID00143753&fileSn=0')
    else if (key === 'data') assert.equal(url, 'https://www.data.go.kr/data/15054986/fileData.do')
    else assert.ok(['https://www.safedriving.or.kr', 'https://www.law.go.kr', 'https://www.easylaw.go.kr'].includes(new URL(url).origin))
  }
})

test('each study note has a unique exercise with one keyed answer and a law reference', () => {
  assert.equal(new Set(questions.map(q => q.id)).size, questions.length)
  assert.equal(new Set(questions.map(q => q.prompt)).size, questions.length)
  for (const key of Object.keys(topics)) assert.ok(questions.filter(q => q.topic === key).length >= 3)
  for (const q of questions) {
    assert.match(q.id, /^[a-z-]{1,30}$/)
    assert.ok(topics[q.topic] && q.rule && q.prompt && q.explanation)
    assert.equal(q.choices.length, 3)
    assert.equal(new Set(q.choices).size, 3)
    assert.ok(Number.isInteger(q.answer) && q.choices[q.answer])
    assert.match(trafficLaw(q.article), /^https:\/\/www\.law\.go\.kr\/법령\/도로교통법\/제\d+조$/)
  }
})

test('repeated wrong answers do not duplicate entries and corrections clear only that question', () => {
  const saved = updateMistakes(['school'], 'cross', false)
  assert.deepEqual([...updateMistakes(saved, 'cross', false)], ['school', 'cross'])
  assert.deepEqual([...updateMistakes(saved, 'school', true)], ['cross'])
  assert.deepEqual([...saved], ['school', 'cross'])
})

test('resuming practice preserves review order and answer locks, rejecting stale questions and invalid choices', () => {
  const r = { ids:['school','cross'], picks:[1], index:1, review:true }
  const restore = patch => readPractice(JSON.stringify({ ...r,...patch }))
  assert.deepEqual([...restore({}).ids],r.ids)
  assert.deepEqual([...restore({picks:[1,0]}).picks],[1,0])
  for (const patch of [{ids:[]},{ids:['cross','cross']},{ids:['removed','cross']},{index:2},
    {index:-1},{picks:[]},{picks:[0,1,2]},{picks:[3]},{picks:[-1]},{picks:['1']},{review:'false'}]) {
    assert.equal(restore(patch),null)
  }
  assert.equal(readPractice('{bad'),null)
  assert.equal(readPractice(null),null)
})
