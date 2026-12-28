import type { Metadata } from 'next'
import { TestPrep } from '@/components/license-test-prep'

export const metadata: Metadata = {
  title: '운전면허 시험 실전 준비 | 시험장 찾기·기능·도로주행 | 야타',
  description: '1·2종 보통 시험을 준비하세요. 전국 27개 시험장 공지와 코스 영상, 첫 방문 준비물, 연습면허 조건, 감점과 실격 사례, 재응시일 계산을 제공합니다.',
}

export default function Page() {
  return <TestPrep lang="ko"/>
}
