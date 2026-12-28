'use client'

import Link from 'next/link'
import { useRef } from 'react'
import { ArrowRight, Check, ChevronDown } from 'lucide-react'
import { categories, sources, steps, won, writtenExam } from '@/lib/license'
import { ClassPicker, useLearning } from './progress'
import { Reference } from './reference'
import s from './license.module.css'

export function ClassSummary() {
  const {category} = useLearning()
  const choice = categories[category]
  return <section className={s.box}>
    <h2>어떤 면허를 준비하세요?</h2>
    <ClassPicker/>
    <div aria-live="polite">
      <p><b>{choice.title}</b>으로 승용차와 승차정원 {choice.seats}명 이하의 승합차 등을 운전할 수 있어요. 자동변속기 조건이 붙으면 자동변속기 차량만 운전할 수 있습니다.</p>
      <dl className={s.stats}>
        <div><dt>응시 연령</dt><dd>만 18세 이상</dd></div>
        <div><dt>필기 합격</dt><dd>{choice.passing}점 이상</dd></div>
      </dl>
    </div>
    <Reference href={sources.category}>운전 가능한 차종 전체 보기</Reference>
  </section>
}

export function Checklist() {
  const { category, done, update } = useLearning()
  const pending = steps.find(step => !done.includes(step.id))
  const next = useRef<HTMLDetailsElement>(null)
  function showNext() {
    if (!next.current) return
    next.current.open = true
    next.current.querySelector('summary')?.focus({ preventScroll: true })
    next.current.scrollIntoView({ block: 'start', behavior: 'instant' })
  }
  return <section className={s.checklist} aria-labelledby="steps-heading">
    <div className={s.row}>
      <h2 id="steps-heading">면허 취득 순서</h2>
      <span role="status">{done.length} / {steps.length} 완료</span>
    </div>
    <progress aria-label="면허 취득 준비" value={done.length} max={steps.length}/>
    {pending ? <button className={s.next} type="button" onClick={showNext}>
      다음 단계 · {pending.title} <ArrowRight size={16} aria-hidden="true"/>
    </button> : <p className={s.next}>일곱 단계를 모두 마쳤어요.</p>}
    <ol>
      {steps.map((step, index) => {
        const completed = done.includes(step.id)
        const followup = {
          safety: ['visit', '첫 방문 순서'], health: ['visit', '신체검사장 확인'],
          written: ['written', '필기 공부 순서'], course: ['course', '장내기능 감점 연습'],
          permit: ['permit', '동승자와 표지 확인'], road: ['road', '주행 코스와 감점 연습'],
          issue: null,
        }[step.id]
        const hint = step.id === 'written'
          ? `${writtenExam.count}문항 · ${writtenExam.minutes}분 · ${categories[category].passing}점 이상 합격` : step.hint
        return <li key={step.id} data-complete={completed}>
          <label className={s.tick}>
            <input type="checkbox" aria-label={step.title + ' 완료'} checked={completed}
              onChange={event => {
                const checked = event.currentTarget.checked
                update(({ done }) => ({ done: checked ? Array.from(new Set([...done,step.id])) : done.filter(id => id !== step.id) }))
              }}/>
            <span aria-hidden="true">{completed ? <Check size={18}/> : index + 1}</span>
          </label>
          <details ref={pending === step ? next : null} open={index === 0}>
            <summary>
              <span><strong>{step.title}</strong><small>{hint}</small></span>
              <b>{won(step.fee)}</b><ChevronDown size={18} aria-hidden="true"/>
            </summary>
            <div className={s.stepBody}>
              <p>{step.detail}</p>
              <p><b>준비물</b> {step.bring}</p>
              <Reference href={step.source}>{step.link}</Reference>
              {step.id === 'written' && <Link href="/license/written" className={s.inline}>필기 자료 보기 <ArrowRight size={16} aria-hidden="true"/></Link>}
              {followup && <Link className={s.inline} prefetch={false} href={'/license/test-prep#' + followup[0]}>
                {followup[1]}
                <ArrowRight size={16} aria-hidden="true"/>
              </Link>}
            </div>
          </details>
        </li>
      })}
    </ol>
    {!pending && <Link className={s.inline} href="/map">정식 면허를 받았다면 도로연수 교관 찾기 <ArrowRight size={16} aria-hidden="true"/></Link>}
  </section>
}
