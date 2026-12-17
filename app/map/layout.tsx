import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: '지역별 도로연수 교관 찾기 | 야타',
  description: '연수 지역과 목적을 선택해 주변 교관의 활동지역, 2시간 요금과 예약 가능한 일정을 지도에서 확인하세요.',
}

export default function MapLayout({ children }: { children: React.ReactNode }) {
  return children
}
