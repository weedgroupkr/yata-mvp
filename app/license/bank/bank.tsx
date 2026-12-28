'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Bookmark, Check, Clock3, Minus, X } from 'lucide-react'
import { categories, sources, writtenExam } from '@/lib/license'
import { bankPath, choose, emptyProgress, finish, isAnswered, kind, matches, promptText, replaceMovie, resultsByType, rule, summary, validateBank,
  type Item, type Progress, type Round } from '@/lib/license-bank'
import { useLearning } from '../progress'
import { Reference } from '../reference'
import { Library, useBrowse } from './library'
import { Picture } from './picture'
import { ExamDialog, type ExamAction } from './exam-dialog'
import { Movie } from './movie'
import { useRecord } from './use-record'
import g from '../license.module.css'
import s from './bank.module.css'

function Explanation({ item, picked }: { item: Item; picked: number[] }) {
  const correct = matches(item, picked)
  return <div className={s.explain} data-correct={correct}>
    <strong>{correct ? '정답입니다' : !picked.length ? '답을 고르지 않았어요' :
      picked.length < item.answers.length ? '답을 모두 고르지 않았어요' : '오답입니다'} · 정답 {item.answers.join(', ')}번</strong>
    {!!picked.length && !correct && <p>내 답 {picked.join(', ')}번</p>}
    <h3>공단 해설</h3>
    {item.explanation && <p>{item.explanation}</p>}
    {item.notes?.map((img,i) => <Picture key={img.file} image={img} alt={item.id + '번 해설 그림 ' + (i+1)}/>)}
    <Reference href={sources.koreanPdf}>원본 PDF · {item.page}쪽</Reference>
  </div>
}

function timeLeft(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map(x => String(x).padStart(2, '0')).join(':')
}

export function Bank() {
  const [attempt, setAttempt] = useState(0)
  const [items, setItems] = useState<Item[]>([])
  const [failed, setFailed] = useState(false)
  const { ready, temporary, progress, update, revision } = useRecord(items)

  useEffect(() => {
    const abort = new AbortController()
    async function load() {
      try {
        const response = await fetch(bankPath + 'questions.json', { signal: abort.signal })
        if (!response.ok) throw Error('Bank unavailable')
        const data = validateBank(await response.json())
        if (abort.signal.aborted) return
        setItems(data)
      } catch { if (!abort.signal.aborted) setFailed(true) }
    }
    void load()
    return () => abort.abort()
  }, [attempt])

  if (failed) return <div className={s.empty} role="alert">
    <h1>문제은행</h1><p>문제를 불러오지 못했어요. 연결 상태를 확인하거나 원본 PDF를 이용하세요.</p>
    <button type="button" className={g.secondary} onClick={() => { setFailed(false); setAttempt(a => a+1) }}>다시 불러오기</button>
    <div><Reference href={sources.koreanPdf}>원본 PDF 다운로드</Reference></div>
  </div>
  if (!ready) return <p className={s.empty} role="status">한국어 문제은행을 불러오는 중입니다.</p>
  return <>
    {temporary && <p role="status" className={s.notice}>저장소를 사용할 수 없어 현재 화면에서만 학습 기록이 유지됩니다.</p>}
    <Session key={revision} items={items} progress={progress} setProgress={update}/>
  </>
}

function focusOn(element: HTMLElement | null) {
  element?.focus({ preventScroll: true })
  element?.scrollIntoView({ block: 'start', behavior: 'instant' })
}

function Session({ items, progress, setProgress }: {
  items: Item[]
  progress: Progress
  setProgress: (update: (previous: Progress) => Progress) => void
}) {
  const [browse, setBrowse] = useBrowse()
  const [review, setReview] = useState<number | null>(null)
  const [confirm, setConfirm] = useState<ExamAction | null>(null)
  const [now, setNow] = useState(Date.now)
  const { category } = useLearning()
  const heading = useRef<HTMLHeadingElement>(null)
  const feedback = useRef<HTMLDivElement>(null)
  const returnTo = useRef<string | null>(null)
  const round = progress.round
  const deadline = !round?.done ? round?.deadline : null

  useEffect(() => {
    if (!deadline) return
    function tick() {
      const current = Date.now()
      setNow(current)
      if (deadline && current >= deadline) {
        setConfirm(null)
        setProgress(prev => prev.round?.deadline === deadline ? finish(prev, items, true) : prev)
      }
    }
    const interval = window.setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', tick) }
  }, [deadline, items, setProgress])

  const index = review ?? round?.index ?? 0
  const id = round?.ids[index]
  const graded = !!(round?.done || (id && round?.checked.includes(id)))

  useEffect(() => {
    if (id) {
      focusOn(graded && !round?.done ? feedback.current : heading.current)
    } else if (returnTo.current) {
      focusOn(document.getElementById(returnTo.current) ?? document.getElementById('bank-title'))
      returnTo.current = null
    }
  }, [id, graded, round?.done, review])

  function start(ids: number[], timed = false, origin?: string) {
    if (!ids.length) return
    if (origin) returnTo.current = origin
    const time = Date.now()
    setNow(time)
    setConfirm(null)
    setReview(null)
    setProgress(p => ({ ...p, round: {
      ids, index: 0, checked: [], selections: {}, done: false, target: categories[category].passing,
      deadline: timed ? time + writtenExam.minutes * 60000 : null,
    } }))
  }

  function change(update: (previous: Progress, active: Round) => Progress) {
    const time = Date.now()
    setProgress(p => {
      const active = p.round
      if (!active) return p
      if (!active.done && active.deadline && time >= active.deadline) return finish(p, items, true)
      return update(p, active)
    })
  }

  function close() {
    setConfirm(null)
    setReview(null)
    if (!returnTo.current) returnTo.current = round?.ids.length === 1 && !round.deadline
      ? 'bank-item-' + round.ids[0] : 'bank-home'
    change(p => ({ ...p, round: null }))
  }

  function go(where: number) {
    setConfirm(null)
    if (where === index && !round?.done) requestAnimationFrame(() => focusOn(heading.current))
    if (round?.done) setReview(where)
    else change((p,r) => ({ ...p, round: { ...r, index: where } }))
  }

  function results(r: Round) {
    const { correct, score, wrong, incomplete, questions } = summary(items,r)
    const missed = wrong.map(q => q.id)
    return <section className={s.result}>
      <span className={g.eyebrow}>{r.deadline ? '야타 모의고사 결과' : '학습 결과'}</span>
      <h1 ref={heading} tabIndex={-1}>{r.deadline ? score + '점 / 100점' : questions.length + '문제 중 ' + correct + '문제 정답'}</h1>
      {r.deadline && <>
        {r.timedOut && <p role="status">40분이 지나 자동으로 제출했어요.</p>}
        <p>{r.target === categories.first.passing ? '1종' : '2종'} 보통 연습 기준 {r.target}점{score >= r.target ? '을 충족했어요.' : '까지 ' + (r.target - score) + '점 남았어요.'} 실제 시험 결과와 다를 수 있습니다.</p>
        <div className={s.totals}>
          <span>정답 <b>{correct}</b></span>
          <span>오답 <b>{wrong.length - incomplete.length}</b></span>
          <span>미완료 <b>{incomplete.length}</b></span>
        </div>
        {!!incomplete.length && <p>미완료는 0점입니다. 해당 문제의 이전 학습 기록은 유지됩니다.</p>}
      </>}
      {!wrong.length && <p>모두 맞혔어요. 다른 문제에도 도전해 보세요.</p>}
      <div className={s.buttons}>
        {!!wrong.length && <button className={g.primary} onClick={() => start(missed)}>{incomplete.length ? '복습' : '오답'} {wrong.length}개 다시 풀기</button>}
        <button className={g.secondary} onClick={close}>문제은행으로</button>
      </div>
      {r.deadline && <>
        <h2>유형별 결과</h2>
        {!!missed.length && <p>복습을 누르면 해당 유형에서 틀리거나 답을 마치지 못한 문제만 다시 풀 수 있어요.</p>}
        <ul className={s.byType}>
          {resultsByType(questions,r).map(group => <li key={group.type}>
            <div>
              <strong>{group.type}</strong>
              <span>{group.score} / {group.total}점</span>
              <progress value={group.score} max={group.total} aria-label={group.type + ' 획득 점수'}/>
              <small>{group.count}문제 중 {group.right}문제 정답</small>
            </div>
            {group.retry.length > 0 ? <button type="button" className={s.batch}
              aria-label={group.type + ' ' + group.retry.length + '개 복습'} onClick={() => start(group.retry)}>
              {group.retry.length}개 복습
            </button> : <b>완료</b>}
          </li>)}
        </ul>
      </>}
      <h2>문제별 정답과 해설</h2>
      <p>번호를 누르면 내 답과 공단 해설을 확인할 수 있습니다.</p>
      <div className={s.numbers}>
        {questions.map((q,i) => {
          const mark = !isAnswered(q, r) ? 'blank' : missed.includes(q.id) ? 'wrong' : 'right'
          const label = { blank: '미완료', wrong: '오답', right: '정답' }[mark]
          const Icon = { blank: Minus, wrong: X, right: Check }[mark]
          return <button key={q.id} onClick={() => go(i)} data-mark={mark} aria-label={`${i+1}번째 ${label} 해설`}>
            {i+1}<Icon size={14} aria-hidden="true"/>
          </button>
        })}
      </div>
    </section>
  }

  function renderQuestion(r: Round) {
    const q = items[r.ids[index]-1]
    const picked = r.selections[q.id] ?? []
    const timed = !!r.deadline
    const remaining = Math.max(0, Math.ceil(((r.deadline || 0) - now) / 1000))
    const required = q.answers.length
    const saved = progress.saved.includes(q.id)
    const unfinished = r.ids.flatMap((n,i) => isAnswered(items[n-1], r) ? [] : [i])
    const complete = r.ids.length - unfinished.length
    const last = index === r.ids.length - 1
    const submit = () => change(p => finish(p, items))
    const save = () => change((p) => ({...p, saved: saved ? p.saved.filter(n => n !== q.id) : [...p.saved, q.id]}))
    const grade = () => change((p,r) => ({ ...p, last: {...p.last, [q.id]: matches(q,picked)},
      round: { ...r, checked: [...r.checked,q.id] } }))
    const pick = (number: number) => change((p,r) => ({ ...p, round: { ...r,
      selections: { ...r.selections, [q.id]: choose(picked, number, required) } } }))

    return <section className={s.study} aria-label="공단 문제 풀이">
      <div className={s.row}>
        <b>{r.done ? '해설 보기' : timed ? '모의고사' : '유형 연습'} · {index+1} / {r.ids.length}</b>
        {timed && !r.done ? <div className={s.examTools}><span className={s.timer} role="timer" data-urgent={remaining < 300}>
          <Clock3 size={17} aria-hidden="true"/>{timeLeft(remaining)}
        </span><button type="button" className={s.batch} onClick={() => setConfirm('exit')}>그만두기</button></div> : <button type="button" className={s.batch} onClick={r.done ? () => setReview(null) : close}>
          {r.done ? '결과로 돌아가기' : '목록으로'}</button>}
      </div>
      <progress aria-label="답변 완료" value={timed ? complete : r.checked.length} max={r.ids.length}/>
      <div key={q.id} className={s.card}>
        <div className={s.row}>
          <span className={g.eyebrow}>{kind(q.id)} · 공단 {q.id}번{timed && ' · ' + rule(q)?.points + '점'}</span>
          <button type="button" className={s.save} aria-pressed={saved} onClick={save}>
            <Bookmark size={17} fill={saved ? 'currentColor' : 'none'} aria-hidden="true"/>{saved ? '저장됨' : '저장'}
          </button>
        </div>
        {timed && !r.done && <p className={s.examTarget}>{r.target === categories.first.passing ? '1종' : '2종'} 보통 · 목표 {r.target}점 · {complete} / {r.ids.length}문제 답변 완료</p>}
        <h1 ref={heading} tabIndex={-1}>{promptText(q)}</h1>
        {q.figure && <Picture image={q.figure} alt={kind(q.id) + ' ' + q.id + '번 문제 그림'}
          remaining={timed && !r.done ? timeLeft(remaining) : undefined}/>}
        {q.context && <ul className={s.context}>{q.context.map((line,i) => <li key={i}>{line}</li>)}</ul>}
        {q.video && <Movie item={q} graded={graded} exam={timed && !r.done} canReplace={!picked.length}
          replace={() => change((p, active) => ({ ...p, round: replaceMovie(items, active) }))}/>}
        <p className={s.hint} aria-live="polite">{required}개 선택 · {picked.length}/{required}
          {!graded && required === 2 && ' · 선택을 취소하려면 한 번 더 누르세요.'}</p>
        <div className={s.options} role="group" aria-label="답 고르기">
          {q.choices.map((choice,i) => {
            const active = picked.includes(i+1)
            const mark = graded && q.answers.includes(i+1) ? 'right' : graded && active ? 'wrong' : undefined
            return <button type="button" key={i} aria-pressed={active} data-mark={mark}
              disabled={!!graded || (required > 1 && picked.length === required && !active)} onClick={() => pick(i+1)}>
              <b>{i+1}</b><span>{choice}</span>
              {mark && <strong>{mark === 'right' ? '정답' : '내 답'}</strong>}
            </button>
          })}
        </div>
        {graded && <div ref={feedback} role="status" tabIndex={-1}><Explanation item={q} picked={picked}/></div>}
        <div className={s.controls}>
          {(timed || r.done) && <button className={g.secondary} disabled={!index} onClick={() => go(index-1)}>이전</button>}
          {!timed && !graded ? <button className={g.primary} disabled={picked.length !== required} onClick={grade}>정답 확인</button>
            : last ? <button className={g.primary} onClick={r.done ? () => setReview(null) : timed ? () => setConfirm('submit') : submit}>
              {r.done ? '해설 목록' : timed ? '제출 준비' : '결과 보기'}</button>
              : <button className={g.primary} onClick={() => go(index+1)}>다음 문제 <ArrowRight size={16} aria-hidden="true"/></button>}
        </div>
      </div>
      {timed && !r.done && <>
        <details className={s.info}>
          <summary>문항 이동 · 답변 완료 {complete} / {r.ids.length}</summary>
          <div className={s.numbers}>{r.ids.map((n,i) => {
            const filled = isAnswered(items[n-1], r)
            return <button key={n} aria-current={i === index ? 'step' : undefined} data-mark={filled ? 'filled' : undefined}
              aria-label={(i+1) + '번째 ' + (filled ? '답변 완료' : '미완료')} onClick={() => go(i)}>
              {i+1}{filled && <Check size={13}/>}
            </button>
          })}</div>
        </details>
        <button className={s.batch} onClick={() => setConfirm('submit')}>모의고사 제출</button>
        {confirm && <ExamDialog action={confirm} remaining={timeLeft(remaining)} total={r.ids.length}
          unfinished={unfinished} onCancel={() => setConfirm(null)} onGo={go}
          onConfirm={confirm === 'exit' ? close : submit}/>}
      </>}
    </section>
  }

  if (!round) return <Library items={items} progress={progress} start={start} browse={browse} setBrowse={setBrowse}
    clear={() => setProgress(() => emptyProgress)}/>
  return round.done && review === null ? results(round) : renderQuestion(round)
}
