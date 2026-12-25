'use client'

import { useEffect, useRef } from 'react'
import { Clock3, X } from 'lucide-react'
import g from '../license.module.css'
import s from './bank.module.css'

export type ExamAction = 'submit' | 'exit'

export function ExamDialog({ action, remaining, total, unfinished, onCancel, onGo, onConfirm }: {
  action: ExamAction
  remaining: string
  total: number
  unfinished: number[]
  onCancel: () => void
  onGo: (index: number) => void
  onConfirm: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  const exit = action === 'exit'
  return <dialog ref={dialog} className={s.dialog} aria-labelledby="exam-action" aria-describedby="exam-notice"
    onCancel={onCancel}>
    <div className={s.row}>
      <span className={s.timer} role="timer"><Clock3 size={16} aria-hidden="true"/>{remaining} 남음</span>
      <button className={s.dismiss} type="button" aria-label="닫기" onClick={onCancel}><X size={20}/></button>
    </div>
    <h2 id="exam-action">{exit ? '채점 없이 그만둘까요?' : '답안을 제출할까요?'}</h2>
    <p id="exam-notice">{exit
      ? '이번 시험의 답안은 사라지고 점수와 오답은 기록되지 않아요. 저장한 문제와 이전 기록은 유지됩니다.'
      : unfinished.length
        ? `미완료 ${unfinished.length}문제는 0점으로 채점됩니다. 아래 번호를 눌러 빠진 답을 채워 보세요.`
        : `${total}문제에 모두 답했어요. 제출하면 답을 바꿀 수 없습니다.`}</p>
    {!exit && unfinished.length > 0 && <div className={s.missing} role="group" aria-label="미완료 문제로 이동">
      {unfinished.map(index => <button key={index} type="button" onClick={() => onGo(index)}
        aria-label={`${index+1}번째 미완료 문제로 이동`}>{index+1}</button>)}
    </div>}
    <div className={s.buttons}>
      <button type="button" className={g.secondary} onClick={onCancel}>계속 풀기</button>
      <button type="button" className={g.primary} onClick={onConfirm}>{exit ? '채점 없이 종료' : '제출하고 채점'}</button>
    </div>
  </dialog>
}
