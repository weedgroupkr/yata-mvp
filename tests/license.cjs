const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')

test('both driving test workbooks include eight pages and the matching online guide', () => {
  for (const lang of ['ko', 'en']) {
    const pdf = fs.readFileSync('public/study/YATA-driving-test-' + lang + '.pdf', 'latin1')
    assert.ok(pdf.startsWith('%PDF-'))
    assert.equal(pdf.match(/\/Type\s*\/Page\b/g)?.length, 8)
    const guide = 'https://yata-mvp-gules.vercel.app' + (lang === 'en' ? '/en' : '') + '/license/test-prep#'
    for (const stage of ['visit', 'written', 'course', 'permit', 'road']) assert.ok(pdf.includes(guide + stage))
    for (const center of testCenters) {
      for (const route of center.routes) assert.ok(pdf.includes(route.url), center.ko + route.letter)
    }
  }
})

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
const { links, englishBank, englishPage } = load('lib/english-license.ts')
const { issuers, regions, writtenRule } = load('lib/license-exchange.ts')
const { destinations, otherDestination, findDestination, resources } = load('lib/license-abroad.ts')
const { testCenters, readPrepLocation, prepLinks, retakeDate } = load('lib/license-prep.ts')
const { examples } = load('lib/license-scenarios.ts')

test('test center notices and route videos are scoped to the selected office', () => {
  assert.equal(testCenters.length, 27)
  assert.equal(new Set(testCenters.flatMap(c => c.routes.map(route => route.url))).size, 108)
  for (const field of ['id', 'office', 'notices', 'videos']) {
    assert.equal(new Set(testCenters.map(c => c[field])).size, 27)
  }
  assert.deepEqual(Array.from(testCenters.filter(c => c.offsiteExam), c => c.ko).sort(),
    ['문경','강릉','태백','광양','충주','춘천'].sort())
  for (const center of testCenters) {
    const { stage, center: found } = readPrepLocation('road-' + center.id)
    assert.equal(stage, 'road')
    assert.equal(found, center)
    assert.ok(center.address && center.ko && center.en)
    assert.equal(center.routes.map(route => route.letter).join(''), 'ABCD')
    for (const route of center.routes) assert.match(route.url, /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/)
    const query = new URL(center.notices).searchParams
    assert.equal(query.get('bcstIdx2'), String(center.office))
    assert.equal(query.get('bcstIdx1'), String(center.region))
    assert.equal(new URL(center.videos).searchParams.get('sv'), center.ko.replace('부산',''))
  }
  assert.equal(readPrepLocation('visit-busan-bukbu').center.office, 78)
  assert.equal(readPrepLocation('course-busan-nambu').center.office, 77)
  assert.equal(readPrepLocation('road-unknown').center, undefined)
  assert.equal(readPrepLocation('other').stage, 'visit')
  for (const url of Object.values(prepLinks)) assert.equal(new URL(url).protocol, 'https:')
})

test('retake waiting period uses calendar days without assuming availability', () => {
  assert.equal(retakeDate('2026-12-28', 'written'), '2026-12-29')
  assert.equal(retakeDate('2026-12-28', 'course'), '2026-12-31')
  assert.equal(retakeDate('2026-12-31', 'road'), '2027-01-03')
  assert.equal(retakeDate('2028-02-27', 'course'), '2028-03-01')
  for (const invalid of ['', 'not-a-date', '2027-02-29', '2026-04-31','2026-13-01','2026-2-1']) {
    assert.equal(retakeDate(invalid, 'written'), null)
  }
})

test('driving drills distinguish deductions and immediate failures under annexes 24 and 26', () => {
  assert.deepEqual(Array.from(examples.course, c => c.points), [10,null,5,null,10,10,15,null])
  assert.deepEqual(Array.from(examples.road, c => c.points), [7,10,null,10,7,null,7,null])
  for (const lang of ['ko','en']) {
    for (const item of [...examples.course, ...examples.road]) {
      assert.ok(item[lang][0] && item[lang][1])
    }
  }
})

test('outbound guide resolves only documented destinations with bilingual sources', () => {
  const all = [...destinations, otherDestination]
  assert.equal(new Set(all.map(d => d.id)).size, all.length)
  for (const place of all) {
    assert.match(place.id, /^[a-z-]+$/)
    assert.equal(findDestination(place.id), place)
    assert.ok(place.sources.length)
    for (const lang of ['ko','en']) {
      for (const field of ['name','rule','action']) assert.ok(place[field][lang].trim())
    }
  }
  for (const item of [...Object.values(resources), ...all.flatMap(d => d.sources)]) {
    assert.ok(item.title.ko && item.title.en)
    assert.equal(new URL(item.href).protocol,'https:')
  }
  for (const unknown of ['', 'Texas', 'usa', 'constructor', '__proto__']) assert.equal(findDestination(unknown), undefined)
  assert.match(findDestination('texas').rule.en, /surrender/)
  assert.match(findDestination('california').rule.en, /both knowledge and driving tests/)
  assert.match(findDestination('tokyo').rule.ko, /합산 3개월/)
  assert.match(findDestination('nsw').rule.ko, /2027년 1월 1일/)
  assert.match(findDestination('nsw').rule.en, /1 January 2027/)
})

test('English question numbers match the dated 372-page PDF without accepting invalid input', () => {
  assert.match(links.english, /bbscttSn=1958&/)
  assert.match(links.pdf, /atchFileId=FID00143758&fileSn=0$/)
  assert.equal(englishBank.count, 1136)
  assert.equal(englishBank.pages, 372)
  const pages = Array.from({ length: 1136 }, (_,i) => englishPage(String(i+1)))
  assert.equal(pages[0], 1)
  assert.ok(pages.every((n,i) => i === 0 || n === pages[i-1] || n === pages[i-1] + 1))
  for (const [n,page] of [[681,195],[781,246],[866,288],[931,313],[966,326],[1001,335],[1136,372]]) {
    assert.equal(pages[n-1], page)
  }
  for (const value of ['', '0', '0.5', '-1', '1e3', 'NaN', '1137', '10000']) assert.equal(englishPage(value), null)
})

test('exchange lookup applies regional limits and never promises a waiver for exceptions', () => {
  assert.equal(new Set(issuers).size, issuers.length)
  assert.equal(issuers.filter(n => writtenRule(n, '') === 'waiver').length, 127)
  for (const country of ['United States','India','Canada','Iraq','Mexico']) {
    assert.equal(writtenRule(country, ''), 'pending')
    assert.equal(writtenRule(country, 'other'), 'usual')
  }
  const us = regions('United States')
  assert.equal(us.length,51)
  assert.equal(new Set(us).size,51)
  assert.equal(us.filter(n=>writtenRule('United States',n)==='waiver').length,25)
  for (const state of ['Oregon','Idaho','Utah','Nevada','Indiana']) assert.equal(writtenRule('United States',state), 'usTest')
  assert.equal(writtenRule('United States','California'), 'usual')
  assert.equal(writtenRule('United States','Georgia'), 'waiver')
  assert.equal(writtenRule('Canada','Ontario'), 'waiver')
  assert.equal(writtenRule('India','Goa'), 'waiver')
  assert.equal(writtenRule('Iraq','Erbil'), 'waiver')
  assert.equal(writtenRule('Mexico','Nuevo León'), 'waiver')
  assert.equal(writtenRule('New Zealand',''), 'newZealand')
  assert.equal(writtenRule('unknown',''), 'pending')
  assert.equal(writtenRule('other',''), 'usual')
})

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
