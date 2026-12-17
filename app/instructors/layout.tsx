import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: '운전연수 교관과 요금 비교 | 야타',
  description: '교관의 교육 차종과 전문 분야, 연수 지역, 요금과 가장 빠른 일정을 확인하세요.',
}

export default function InstructorsLayout({ children }: { children: React.ReactNode }) {
  return children
}
