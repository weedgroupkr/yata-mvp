'use client'

import { useEffect, useRef, useState } from 'react'
import { examples } from '@/lib/license-scenarios'
import s from './license-test-prep.module.css'

type Round = { order: number[]; correct: boolean[]; index: number }
type Test = keyof typeof examples

function resume(value: string | null, count: number): Round | null {
  if (!value) return null
  const data: Round = JSON.parse(value)
  if (!Array.isArray(data?.order) || !data.order.length || data.order.length > count ||
    new Set(data.order).size !== data.order.length ||
    !data.order.every(i => Number.isInteger(i) && i >= 0 && i < count) ||
    !Number.isInteger(data.index) || data.index < 0 || data.index >= data.order.length ||
    !Array.isArray(data.correct) || !data.correct.every(v => typeof v === 'boolean') ||
    ![data.index, data.index + 1].includes(data.correct.length)) return null
  return data
}

export function TestScenarios({ test, lang }: { test: Test; lang: 'ko' | 'en' }) {
  const ko = lang === 'ko'
  const items = examples[test]
  const key = 'yata:test-prep:1:' + test
  const all = items.map((_, i) => i)
  const [round, setRound] = useState<Round>({ order: all, correct: [], index: 0 })
  const prompt = useRef<HTMLHeadingElement>(null)
  const { order, correct, index } = round
  const item = items[order[index]]
  const answered = index < correct.length
  const last = answered && correct.length === order.length
  const missed = order.filter((_, i) => correct[i] === false)
  const fail = item.points === null
  const label = (points: number | null) => points === null ? (ko ? '실격' : 'Disqualification')
    : (ko ? points + '점 감점' : '−' + points + ' points')

  useEffect(() => {
    try {
      const saved = resume(sessionStorage.getItem(key), items.length)
      if (saved) setRound(saved)
    } catch { /* Progress can stay in memory while this section is open. */ }
  }, [key, items.length])

  function save(next: Round) {
    setRound(next)
    try { sessionStorage.setItem(key, JSON.stringify(next)) } catch { /* Session storage is optional. */ }
  }

  function advance(next: Round) {
    save(next)
    prompt.current?.focus({ preventScroll: true })
    prompt.current?.scrollIntoView({ block: 'center', behavior: 'instant' })
  }

  return <section className={s.practice}>
    <h2 tabIndex={-1} id="practice-heading">{ko ? '감점일까요, 실격일까요?' : 'Deduction or disqualification?'}</h2>
    <p className={s.small}>{ko
      ? '야타가 채점표를 바탕으로 만든 연습입니다. 설명한 한 가지 실수만 놓고 판단하세요. 실제 시험 점수와는 별개입니다.'
      : 'YATA practice based on the scoring tables. Judge only the mistake described. Actual test scores depend on the whole drive.'}</p>
    <div className={s.interactive}>
      <div className={s.count}>
        <b>{order.length < items.length ? (ko ? '오답 복습' : 'Review') : (ko ? '상황 연습' : 'Scenario')} {index + 1} / {order.length}</b>
        <span>{ko ? '정답 ' + correct.filter(Boolean).length + '개' : correct.filter(Boolean).length + ' correct'}</span>
      </div>
      <progress aria-label={ko ? '풀이 진행률' : 'Practice progress'} max={order.length} value={correct.length}/>
      <h3 ref={prompt} tabIndex={-1}>{item[lang][0]}</h3>
      <div className={s.choices}>
        {[false, true].map(choice => <button key={String(choice)} type="button" disabled={answered}
          aria-pressed={answered ? choice === (correct[index] ? fail : !fail) : undefined}
          onClick={() => save({ ...round, correct: [...correct, choice === fail] })}>
          {choice ? label(null) : ko ? '감점' : 'Deduction'}
        </button>)}
      </div>
      <div role="status">
        {answered && <div className={s.feedback} data-correct={correct[index]}>
          <strong>{correct[index] ? (ko ? '정답' : 'Correct') : (ko ? '오답' : 'Incorrect')} · {label(item.points)}</strong>
          <p>{item[lang][1]}</p>
        </div>}
      </div>
      {answered && <div className={s.actions}>
        {!last && <button type="button" onClick={() => advance({ ...round, index: index + 1 })}>
          {ko ? '다음 상황' : 'Next scenario'}</button>}
        {last && missed.length > 0 && <button type="button" onClick={() => advance({ order: missed, index: 0, correct: [] })}>
          {ko ? '틀린 ' + missed.length + '개 복습' : 'Review mistakes (' + missed.length + ')'}</button>}
        {last && <button type="button" onClick={() => advance({ order: all, index: 0, correct: [] })}>
          {ko ? '전체 다시 풀기' : 'Restart all'}</button>}
      </div>}
    </div>
    <ol className={s.printOnly}>{items.map(({ [lang]: [question, why], points }) =>
      <li key={question}><b>{question} · {label(points)}</b><p>{why}</p></li>)}</ol>
  </section>
}
