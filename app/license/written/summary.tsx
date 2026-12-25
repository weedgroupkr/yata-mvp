'use client'

import { Printer } from 'lucide-react'
import { categories, writtenExam } from '@/lib/license'
import { ClassPicker, useLearning } from '../progress'
import s from '../license.module.css'

export function ExamSummary() {
  const { category } = useLearning()
  const choice = categories[category]
  return <section aria-label="필기시험 정보" className={s.exam}>
    <ClassPicker/>
    <dl aria-live="polite">
      <div><dt>객관식</dt><dd>{writtenExam.count}문항</dd></div>
      <div><dt>시험 시간</dt><dd>{writtenExam.minutes}분</dd></div>
      <div className={s.screenOnly}><dt>{choice.title} 합격</dt><dd>{choice.passing}점 이상</dd></div>
      {Object.values(categories).map(item =>
        <div className={s.printOnly} key={item.title}><dt>{item.title} 합격</dt><dd>{item.passing}점 이상</dd></div>
      )}
    </dl>
  </section>
}

export function PrintNotes() {
  return <button type="button" className={s.secondary} onClick={() => window.print()}>
    <Printer size={16} aria-hidden="true"/>인쇄 · PDF 저장
  </button>
}
