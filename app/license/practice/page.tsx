import type { Metadata } from 'next'
import { ListChecks } from 'lucide-react'
import { Quiz } from './quiz'
import s from '../license.module.css'

export const metadata: Metadata = {
  title: '운전면허 필기 연습 문제와 오답 복습 | 야타',
  description: '생활 속 운전 상황을 풀며 도로교통법을 복습하세요. 야타가 직접 만든 연습 문제와 정답 해설을 제공합니다.',
}

export default function PracticePage() {
  return <div className={s.practice}>
    <header className={s.heading}>
      <span className={s.eyebrow}><ListChecks size={17} aria-hidden="true"/>1종·2종 보통 공통</span>
      <h1>필기 연습 문제</h1>
      <p>야타가 만든 상황별 연습입니다. 실제 시험과 문항 수·배점이 다르며 합격 여부를 판정하지 않습니다.</p>
    </header>
    <Quiz/>
  </div>
}
