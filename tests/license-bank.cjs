const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
const { createHash } = require('node:crypto')

const bank = {}
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/license-bank.ts','utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports: bank })
const base = 'public' + bank.bankPath
const items = JSON.parse(fs.readFileSync(base + 'questions.json', 'utf8'))

test('November Korean bank is complete and matches the independently extracted PDF answer key', () => {
  assert.equal(bank.validateBank(items).length, 1136)
  assert.deepEqual(Array.from(bank.types,t => items.filter(q => bank.kind(q.id) === t).length), [816,100,85,100,35])
  assert.equal(items.filter(q => q.answers.length === 2).length,302)
  const digest = createHash('sha256').update(items.map(q => q.answers.join('')).join('|')).digest('hex')
  assert.equal(digest, 'b9de94594e89159ae474e111c0c18e31b61a405eb13d03ede0bc46dd52186385')
  for(const q of items) {
    assert.ok(q.page >= 1 && q.page <= 382 && (q.explanation || q.notes?.length))
    assert.doesNotMatch(JSON.stringify(q), /[\ufffd\uf000]/)
    assert.ok(q.choices.every(c => c.trim()) && !q.choices.join('').includes('■ 정답'))
    assert.equal(q.choices.length, q.id >= 681 && q.id <= 865 ? 5 : 4)
    assert.equal(!!q.figure, q.id >= 681 && q.id <= 965)
    assert.equal(!!q.video, q.id >= 966 && q.id <= 1000)
    assert.ok(bank.matches(q,[...q.answers].reverse()))
    assert.equal(bank.matches(q,q.answers.slice(1)), false)
  }
})

test('each original figure, explanation image and numbered external movie is available', () => {
  const videos = require('../scripts/license-bank/videos.json')
  assert.equal(new Set(Object.values(videos).map(v=>v.post)).size,35)
  assert.equal(new Set(Object.values(videos).map(v=>v.file + ':' + v.part)).size,35)
  const files = new Set()
  for (const q of items) {
    if (q.video) {
      assert.deepEqual(q.video,videos[q.id])
      assert.match(q.video.file,/^FID\d+$/)
      assert.ok(Number.isInteger(q.video.part))
      assert.match(q.video.format,/^(WMV|MP4)$/)
    }
    for(const f of [q.figure,...(q.notes || [])].filter(Boolean)) {
      assert.match(f.file,new RegExp('^' + q.id + '(-note-[12])?\\.(jpg|png)$'))
      assert.ok(f.width>0 && f.height>0)
      const data = fs.readFileSync(base + f.file)
      assert.ok(data.length > 60)
      assert.equal(data[0], f.file.endsWith('jpg') ? 255 : 137)
      files.add(f.file)
    }
  }
  assert.equal(files.size,290)
  assert.equal(items[963].notes.length,1)
  assert.equal(items[981].notes.length,2)
})

test('bank uses exact number lookup, ignores whitespace, and respects multiple sign answers', () => {
  assert.deepEqual(bank.search(items, '931번').map(q=>q.id),[931])
  assert.equal(bank.search(items,'1137').length,0)
  assert.ok(bank.search(items,'연습 운전 면허').length>1)
  assert.ok(bank.matches(items[930],[4,3]))
  assert.equal(bank.matches(items[930],[3,3]),false)
  assert.deepEqual([...bank.choose([3,4],1,2)],[3,4])
  assert.deepEqual([...bank.choose([4,3],4,2)],[3])
  assert.deepEqual([...bank.choose([1],2,1)],[2])
})

test('balanced 40 item exams score 100, preserve partial and missing answers and finalize once', () => {
  for (let trial = 0; trial < 25; trial++) {
    const ids = bank.makeExam(items)
    assert.equal(new Set(ids).size,40)
    const selections = Object.fromEntries(ids.map(i => [i,items[i-1].answers]))
    const round = { ids, selections, checked:[], target:70, deadline:300000, index:3, done:false }
    assert.equal(bank.summary(items,round).score,100)
    delete selections[ids[0]]
    selections[ids[17]] = selections[ids[17]].slice(0,1)
    const resumed = bank.readProgress(JSON.stringify({ ...bank.emptyProgress,round }),items)
    assert.equal(resumed.round.index,3)
    assert.equal(bank.summary(items,resumed.round).score,95)
    const result = bank.finish(resumed,items)
    assert.equal(result.last[ids[0]],false)
    assert.equal(result.last[ids[17]],false)
    assert.equal(result.last[ids[1]],true)
    assert.equal(bank.finish(result,items).scores.length,1)
    assert.equal(result.scores[0].score,95)
  }
})

test('malformed or stale round data cannot address a nonexistent question', () => {
  const state = bank.readProgress(JSON.stringify({ last: { 3:true, 2000:false }, saved:[1,1], round:{ids:[1,0]} }),items)
  assert.deepEqual(Object.keys(state.last),['3'])
  assert.equal(state.saved.length,0)
  assert.equal(state.round,null)
})
