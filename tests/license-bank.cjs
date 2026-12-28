const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
const { createHash } = require('node:crypto')

function load(file, imports = {}, globals = {}) {
  const exports = {}
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports, require: name => imports[name], ...globals })
  return exports
}
const license = load('lib/license.ts')
const bank = load('lib/license-bank.ts', { './license': license })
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

test('complete content, page references and images match the independently verified PDF export', () => {
  // Only update with the output of scripts/license-bank/verify.py against the pinned source.
  const digest = createHash('sha256').update(JSON.stringify(items))
  for (const q of items) {
    for (const f of [q.figure, ...(q.notes || [])].filter(Boolean)) {
      digest.update(createHash('sha256').update(fs.readFileSync(base + f.file)).digest())
    }
  }
  assert.equal(digest.digest('hex'), '9b9db22811ff6e99049c6ca0e6271ba33359c7b27d4862ab6d53f9a45db575f5')
  assert.equal(items[417].explanation.split('\n').filter(s => s.startsWith('- ')).length, 6)
  assert.ok(items[433].explanation.includes('( )'))
  assert.equal(items[460].explanation.split('\n').length, 2)
  assert.equal(items[920].table.rows.length, 5)
  assert.equal(items[963].explanation, '')
  assert.equal(items[963].notes[0].file, '964-note-1.jpg')
})

test('reject incomplete content and score only exact answer sets for all 1,136 items', () => {
  for (const [id, changes] of [[1,{page:0}], [2,{explanation:' '}], [683,{answers:[1,1]}],
    [921,{table:undefined}], [964,{notes:[]}], [982,{notes:items[981].notes.slice(1)}]]) {
    const copy = items.slice()
    copy[id-1] = {...copy[id-1], ...changes}
    assert.throws(() => bank.validateBank(copy), /Unexpected question bank/)
  }
  for (const q of items) {
    const key = q.answers.reduce((mask,n) => mask | (1 << (n-1)), 0)
    for (let mask = 0; mask < 2**q.choices.length; mask++) {
      const picks = q.choices.map((_,i) => i+1).filter(n => mask & (1 << (n-1)))
      assert.equal(bank.matches(q,picks), mask === key, 'item ' + q.id + ' mask ' + mask)
    }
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

test('all 35 mobile videos map to distinct verified attachments and local MP4 URLs', () => {
  const sources = require('../scripts/license-bank/movie-source.json')
  const clips = items.filter(q => q.video)
  assert.deepEqual(Object.keys(sources),clips.map(q=>String(q.id)))
  assert.equal(new Set(Object.values(sources).map(s=>s.sha256)).size,35)
  for (const { id } of clips) {
    assert.doesNotMatch(bank.promptText(items[id-1]),/홈페이지 참조/)
    const source = sources[id]
    assert.match(source.sha256,/^[a-f0-9]{64}$/)
    assert.ok(source.bytes > 0 && source.frames > 0 && source.seconds > 0)
    assert.equal(typeof source.audio,'boolean')
    assert.equal(bank.moviePath(id),bank.bankPath + 'mobile-v1/' + id + '.mp4')
    const data = fs.readFileSync('public' + bank.moviePath(id))
    assert.equal(data.length,source.mobileBytes)
    assert.equal(createHash('sha256').update(data).digest('hex'),source.mobileSha256)
    assert.equal(data.toString('ascii',4,8),'ftyp')
    assert.ok(data.subarray(0,1024).includes(Buffer.from('moov')), 'fast start for ' + id)
  }
  assert.match(bank.promptText(items[999]),/실외이동로봇 포함/)
  assert.equal(bank.promptText(items[682]),items[682].prompt)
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

for (const photos of [6,7]) test('mock exam with ' + photos + ' photos preserves format, weights and subject shares', () => {
  const expected = [
    ['문장형',1,17,2], ['문장형',2,4,3], ['사진형',2,photos,3],
    ['일러스트형',2,13-photos,3], ['안전표지형',1,5,2], ['동영상형',1,1,5],
  ]
  const layout = expected.flatMap(([type,answers,n,points]) => Array.from({length:n},()=>[type,answers,points]))
  assert.equal(layout.length,license.writtenExam.count)
  assert.equal(layout.reduce((sum,row) => sum + row[2],0),license.writtenExam.maxScore)
  assert.equal(bank.mockSubject(634),'traffic')
  assert.equal(bank.mockSubject(1009),'care')
  assert.equal(bank.mockSubject(1134),'traffic')
  for (let i = 0; i < 250; i++) {
    const ids = Array.from(bank.makeExam(items,photos))
    assert.equal(new Set(ids).size,40)
    assert.equal(bank.examPhotos(ids),photos)
    ids.forEach((id,index) => {
      const q = items[id-1]
      const [kind,answers,points] = layout[index]
      assert.deepEqual([bank.kind(id),q.answers.length,bank.rule(q).points],[kind,id === 931 ? 2 : answers,points])
    })
    assert.equal(ids.filter(id => bank.mockSubject(id) === 'traffic').length,38)
    const care = ids.filter(id => bank.mockSubject(id) === 'care')
    assert.deepEqual(care.map(id => bank.rule(items[id-1]).points).sort(),[2,3])
  }
  const ids = Array.from(bank.makeExam(items,photos))
  const selections = Object.fromEntries(ids.map(id=>[id,items[id-1].answers]))
  const round = { ids, selections, checked:[], index:25, deadline:9999999, target:70, done:false }
  const restored = bank.readProgress(JSON.stringify({round}),items).round
  assert.deepEqual(Array.from(restored.ids),ids)
  const result = bank.summary(items,restored)
  assert.equal(result.score,100)
  assert.deepEqual(Array.from(bank.resultsByType(result.questions,restored),s=>s.total),
    [46,photos*3,(13-photos)*3,10,5])
  // Eight photos + five illustrations still add to 39 points, but aren't a supported layout.
  const fresh = items.filter(q=>bank.kind(q.id)==='사진형' && !ids.includes(q.id))
  for(let i=photos;i<8;i++) ids[21+i]=fresh[i-photos].id
  assert.equal(bank.readProgress(JSON.stringify({round}),items).round,null)
})

test('every published item can be drawn, including specialist topics and sign #931', () => {
  // Force each candidate to the front of its own pool without relying on luck.
  const math = Object.create(Math)
  math.random = () => 0
  const fixed = load('lib/license-bank.ts', { './license': license }, { Math: math })
  for (const q of items) {
    const pool = [q,...items.filter(item => item !== q)]
    assert.ok(fixed.makeExam(pool).includes(q.id),'omitted question ' + q.id)
  }
  assert.deepEqual(items[930].answers,[3,4])
  assert.equal(bank.rule({...items[930],answers:[3]}),undefined)
  assert.equal(bank.rule({...items[929],answers:[1,2]}),undefined)
})

test('previously started rounds can still score the two-answer sign and specialist items', () => {
  const ids = Array.from(bank.makeExam(items))
  if (!ids.includes(1134)) ids[0] = 1134
  if (!ids.includes(931)) ids[34] = 931
  const selections = Object.fromEntries(ids.map(id => [id,items[id-1].answers]))
  const round = { ids, selections, checked:[], index:34, deadline:9999999, target:60, done:false }
  const restored = bank.readProgress(JSON.stringify({round}),items)
  assert.ok(restored.round.ids.includes(931))
  assert.equal(bank.summary(items,restored.round).score,100)
  restored.round.selections[931] = [3]
  assert.equal(bank.summary(items,restored.round).score,98)
})

test('inclusive cutoffs are based on weighted points, even if one answer is missing', () => {
  const ids = Array.from(bank.makeExam(items))
  // All 22 two-point questions, plus selected three- and five-point items.
  for (const [target,score,twos,threes,movie] of [
    [60,59,21,4,true], [60,60,21,6,false], [70,69,17,10,true], [70,70,17,12,false],
  ]) {
    const right = [...ids.slice(0,17), ...ids.slice(34,39)].slice(0,twos)
      .concat(ids.slice(17,17+threes),movie ? [ids[39]] : [])
    const selections = Object.fromEntries(right.map(id => [id,items[id-1].answers]))
    selections[ids[33]] = items[ids[33]-1].answers.slice(0,1)
    const result = bank.summary(items,{ids,selections,target})
    assert.equal(result.score,score)
    assert.equal(result.passed,score >= target)
  }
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
    const resumed = bank.readProgress(JSON.stringify({ ...bank.emptyProgress, last: { [ids[0]]: true }, round }),items)
    assert.equal(resumed.round.index,3)
    assert.equal(bank.summary(items,resumed.round).score,95)
    assert.deepEqual(Array.from(bank.summary(items,resumed.round).incomplete,q=>q.id),[ids[0],ids[17]])
    const result = bank.finish(resumed,items)
    assert.equal(result.last[ids[0]],true)
    assert.equal(result.last[ids[17]],undefined)
    assert.equal(result.last[ids[1]],true)
    assert.equal(bank.finish(result,items).scores.length,1)
    assert.equal(result.scores[0].score,95)
  }
})

test('video replacement keeps exam time, weight and prior answers, only before answering WMV', () => {
  const ids = bank.makeExam(items)
  ids[39] = 966
  const r = { ids, index:39, selections:{ [ids[0]]:[2], 966:[] }, checked:[], deadline:55555, done:false, target:60 }
  const next = bank.replaceMovie(items,r)
  assert.equal(next.deadline, r.deadline)
  assert.deepEqual(next.ids.slice(0,39), ids.slice(0,39))
  assert.equal(items[next.ids[39]-1].video.format,'MP4')
  assert.equal(bank.rule(items[next.ids[39]-1]).points, 5)
  assert.deepEqual(next.selections[ids[0]], [2])
  assert.ok(!next.selections[966])
  assert.equal(bank.replaceMovie(items,next),next)
  for (const patch of [{ done:true },{ index:0 },{ deadline:null },{ selections:{966:[1]} }]) {
    const locked = { ...r, ...patch }
    assert.equal(bank.replaceMovie(items,locked),locked)
  }
  assert.ok(bank.readProgress(JSON.stringify({ round:next }),items).round)
  assert.equal(bank.readProgress(JSON.stringify({ round:{ ...r, checked:[966] } }),items).round,null)
})

test('type scores add up to the exam result and only missed or unfinished IDs are retried', () => {
  const ids = bank.makeExam(items)
  const selections = Object.fromEntries(ids.map(id=>[id,items[id-1].answers]))
  delete selections[ids[0]]
  selections[ids[17]] = selections[ids[17]].slice(0,1)
  selections[ids[39]] = [selections[ids[39]][0] % 4 + 1]
  const round = { ids, selections, checked:[], index:39, target:70, done:true, deadline:50000 }
  const result = bank.summary(items,round)
  const groups = bank.resultsByType(result.questions,round)
  assert.equal(result.score,90)
  assert.equal(groups.reduce((n,row)=>n+row.score,0),result.score)
  assert.equal(groups.reduce((n,row)=>n+row.total,0),100)
  assert.equal(groups.reduce((n,row)=>n+row.right,0),37)
  assert.deepEqual(Array.from(groups,row=>row.count),[21,6,7,5,1])
  assert.deepEqual([...groups[0].retry],[ids[0],ids[17]])
  assert.deepEqual([...groups[4].retry],[ids[39]])
  assert.ok(groups.slice(1,4).every(row=>!row.retry.length))
})

test('an empty timed-out round scores zero once without writing false mistakes', () => {
  const round = { ids:bank.makeExam(items), selections:{}, checked:[], target:60, deadline:100, index:1, done:false }
  const progress = { ...bank.emptyProgress, round, saved:[932], last:{1:true,2:false},
    scores:[60,70,80,90,100].map(score=>({score,target:60})) }
  const end = bank.finish(progress, items, true)
  assert.deepEqual(Object.entries(end.last),Object.entries(progress.last))
  assert.deepEqual(end.saved,[932])
  assert.deepEqual(Array.from(end.scores,s=>s.score),[70,80,90,100,0])
  assert.equal(end.round.timedOut,true)
  assert.equal(bank.finish(end,items),end)
})

test('malformed or stale round data cannot address a nonexistent question', () => {
  const state = bank.readProgress(JSON.stringify({ last: { 3:true, 2000:false }, saved:[1,1], round:{ids:[1,0]} }),items)
  assert.deepEqual(Object.keys(state.last),['3'])
  assert.equal(state.saved.length,0)
  assert.equal(state.round,null)
})
