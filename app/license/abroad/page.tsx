import type { Metadata } from 'next'
import { AbroadGuide } from '@/components/license-abroad'

export const metadata: Metadata = {
  title: '한국 운전면허를 해외 현지 면허로 교환하는 방법 | 야타',
  description: '이주할 국가와 주에 따라 달라지는 운전면허 교환 절차, 시험 면제 조건, 한국 면허증 반납, 번역과 운전경력증명서 준비 방법을 확인하세요.',
}

export default function Page() {
  return <AbroadGuide lang="ko"/>
}
