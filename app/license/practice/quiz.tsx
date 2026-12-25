'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, RefreshCcw, X } from 'lucide-react'
import { questions, topics, trafficLaw, updateMistakes, type Question } from '@/lib/license-study'
import { Reference } from '../reference'
import { useLearning } from '../progress'
import s from '../license.module.css'

type Round = { list: Question[]; index: number; correct: number; review: boolean }

export function Quiz() {
  const { missed, update } = useLearning()
  const [round, setRound] = useState<Round | null>(null)
  const [chosen, setChosen] = useState<number | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const result = useRef<HTMLDivElement>(null)
  const mistakes = questions.filter(q => missed.includes(q.id))

  useEffect(() => {
    if (chosen !== null) result.current?.focus()
    else if (round) heading.current?.focus()
  }, [round, chosen])

  function start(review: boolean) {
    // Freeze the round. Correct answers remove IDs from the saved mistakes during review.
    setRound({ list: review ? mistakes : questions, index: 0, correct: 0, review })
    setChosen(null)
  }

  if (!round || round.index === round.list.length) {
    return <section className={s.quiz}>
      <h2 ref={heading} tabIndex={-1}>{round
        ? `${round.list.length}문제 중 ${round.correct}문제를 맞혔어요`
        : '어떻게 연습할까요?'}</h2>
      <p>{round && !mistakes.length ? '남은 오답이 없습니다. 공단 자료에서 다른 유형도 풀어보세요.'
        : '보기 하나를 고르면 바로 해설이 열려요. 틀린 문제는 다음에 맞히면 오답에서 빠집니다.'}</p>
      <div className={s.actions}>
        <button type="button" className={s.primary} onClick={() => start(false)}>
          전체 {questions.length}문제 {round ? '다시 ' : ''}풀기 <ArrowRight size={17} aria-hidden="true"/>
        </button>
        <button type="button" className={s.secondary} disabled={!mistakes.length} onClick={() => start(true)}>
          <RefreshCcw size={16} aria-hidden="true"/>오답만 풀기 ({mistakes.length})
        </button>
      </div>
      {mistakes.length > 0 && <div className={s.review}>
        <h3>복습할 주제</h3>
        {Array.from(new Set(mistakes.map(q => q.topic))).map(topic =>
          <p key={topic}>{topics[topic]} · {mistakes.filter(q => q.topic === topic).length}문제</p>)}
      </div>}
      <Link className={s.inline} href="/license/written">핵심 정리와 공식 문제은행 보기 <ArrowRight size={16} aria-hidden="true"/></Link>
    </section>
  }

  const { list, index } = round
  const question = list[index]
  const answered = chosen !== null
  const correct = chosen === question.answer
  return <section className={s.quiz} aria-label="문제 풀이">
    <div className={s.row}>
      <strong>{round.review ? '오답 복습' : topics[question.topic]}</strong>
      <span>{index + 1} / {list.length}</span>
    </div>
    <progress value={index + 1} max={list.length} aria-label="현재 문제"/>
    <h2 ref={heading} tabIndex={-1}>{question.prompt}</h2>
    <div className={s.answers}>
      {question.choices.map((choice, i) => {
        const right = answered && i === question.answer
        const wrong = chosen === i && !correct
        return <button key={question.id + i} type="button" disabled={answered}
          data-choice={right ? 'right' : wrong ? 'wrong' : undefined}
          onClick={() => {
            if (answered) return
            setChosen(i)
            update({ missed: updateMistakes(missed, question.id, i === question.answer) })
          }}>
          <b>{i + 1}</b><span>{choice}</span>
          {right ? <strong><Check size={16} aria-hidden="true"/>정답</strong>
            : wrong ? <strong><X size={16} aria-hidden="true"/>내 답</strong> : null}
        </button>
      })}
    </div>
    {answered && <>
      <div ref={result} tabIndex={-1} className={s.explain} role="status">
        <strong>{correct ? '정답입니다.' : `정답은 ${question.answer + 1}번입니다.`}</strong>
        <p>{question.explanation}</p>
        <Reference href={trafficLaw(question.article)}>도로교통법 제{question.article}조</Reference>
      </div>
      <button className={s.primary} type="button" onClick={() => {
        setRound({ ...round, index: index + 1, correct: round.correct + Number(correct) })
        setChosen(null)
      }}>{index + 1 === list.length ? '결과 보기' : '다음 문제'} <ArrowRight size={17} aria-hidden="true"/></button>
    </>}
    <button type="button" className={s.exit} onClick={() => { setRound(null); setChosen(null) }}>연습 마치기</button>
  </section>
}
