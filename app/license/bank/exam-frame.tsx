'use client'

import { useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Check, Clock3, Grid2X2, X } from 'lucide-react'
import { categories } from '@/lib/license'
import type { Round } from '@/lib/license-bank'
import type { ExamAction } from './exam-dialog'
import g from '../license.module.css'
import s from './exam.module.css'

type Props = {
  round: Round
  remaining: string
  urgent: boolean
  unfinished: number[]
  onGo: (index: number) => void
  onConfirm: (action: ExamAction) => void
  children: ReactNode
}

export function ExamFrame({ round, remaining, urgent, unfinished, onGo, onConfirm, children }: Props) {
  const [large, setLarge] = useState(false)
  const [showSheet, setShowSheet] = useState(false)
  const sheet = useRef<HTMLDialogElement>(null)
  const { ids, index, target } = round
  const total = ids.length
  const last = index === total - 1
  const complete = total - unfinished.length
  const title = target === categories.first.passing ? categories.first.title : categories.second.title
  const timer = <span role="timer" aria-label="남은 시간" data-urgent={urgent} className={s.clock}>
    <Clock3 size={18} aria-hidden="true"/><span className={s.clockLabel}>남은 시간</span>{remaining}
  </span>

  function jump(i: number) {
    sheet.current?.close()
    onGo(i)
  }

  const map = <>
    <div className={s.sheetStats}>
      <span>답변 완료 <b>{complete}</b></span>
      <span>미완료 <b>{unfinished.length}</b></span>
    </div>
    <div className={s.grid} role="group" aria-label="문항 이동">
      {ids.map((id,i) => {
        const filled = !unfinished.includes(i)
        const partial = !filled && !!round.selections[id]?.length
        return <button key={id} type="button" aria-current={i === index ? 'step' : undefined}
          data-state={filled ? 'filled' : partial ? 'partial' : 'blank'}
          aria-label={(i+1) + '번째 ' + (filled ? '답변 완료' : partial ? '미완료 · 일부 선택' : '미완료')}
          onClick={() => jump(i)}>
          {i+1}{filled && <Check size={11} strokeWidth={3} aria-hidden="true"/>}
        </button>
      })}
    </div>
    <div className={s.legend}><span>현재 문항</span><span>답변 완료</span><span>일부 선택</span></div>
    {unfinished.length > 0 && <button type="button" className={s.skip}
      onClick={() => jump(unfinished.find(i => i > index) ?? unfinished[0])}>
      미완료 문항으로 이동 <ArrowRight size={16} aria-hidden="true"/>
    </button>}
  </>

  return <section className={s.exam} aria-label="실전 모의고사" data-large={large}>
    <header className={s.bar}>
      <div className={s.barInner}>
        <div className={s.title}>
          <span>{title}</span>
          <strong>모의고사 · {index+1} / {total}</strong>
        </div>
        {timer}
        <button type="button" onClick={() => onConfirm('exit')}>그만두기</button>
      </div>
      <progress aria-label="답변 완료" value={complete} max={total}/>
    </header>
    <div className={s.workspace}>
      <div className={s.paper}>
        <div className={s.questionTop}>
          <strong>{index+1}번 문항</strong>
          <button type="button" aria-pressed={large} onClick={() => setLarge(v => !v)}>
            {large ? '기본 크기' : '글자 크게'}
          </button>
        </div>
        {children}
        <div className={s.controls}>
          <button type="button" className={s.showSheet} aria-haspopup="dialog" onClick={() => { setShowSheet(true); sheet.current?.showModal() }}>
            <Grid2X2 size={17} aria-hidden="true"/>답안지
          </button>
          <button type="button" className={g.secondary} disabled={!index} onClick={() => onGo(index-1)}>이전</button>
          <button type="button" className={g.primary} onClick={() => last ? onConfirm('submit') : onGo(index+1)}>
            {last ? '제출 준비' : '다음 문제'}<ArrowRight size={16} aria-hidden="true"/>
          </button>
        </div>
      </div>
      <aside className={s.side} aria-label="모의고사 답안지">
        <h2>답안지</h2>
        {map}
        <button type="button" className={g.primary} onClick={() => onConfirm('submit')}>모의고사 제출</button>
      </aside>
    </div>
    <dialog className={s.dialog} ref={sheet} aria-label="모의고사 답안지" onClose={() => setShowSheet(false)}>
      {showSheet && <>
        <div className={s.sheetHead}>
          <h2>답안지</h2>{timer}
          <button type="button" aria-label="답안지 닫기" onClick={() => sheet.current?.close()}><X size={20}/></button>
        </div>
        {map}
        <button type="button" className={g.primary} onClick={() => { sheet.current?.close(); onConfirm('submit') }}>모의고사 제출</button>
      </>}
    </dialog>
  </section>
}
