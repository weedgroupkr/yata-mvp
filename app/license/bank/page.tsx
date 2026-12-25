import type { Metadata } from 'next'
import { bankEffective, sources } from '@/lib/license'
import { Reference } from '../reference'
import { Bank } from './bank'
import s from './bank.module.css'

export const metadata: Metadata = {
  title: '운전면허 문제은행 1,136문제와 40분 모의고사 | 야타',
  description: '한국도로교통공단 1·2종 보통, 대형·특수 학과시험 한국어 공개 문제로 공부하세요. 사진, 일러스트, 안전표지, 동영상, 문장형 문제와 오답 복습을 제공합니다.',
}

export default function BankPage() {
  return <>
    <Bank/>
    <aside aria-label="문제은행 출처" className={s.source}>
      <strong>출처 · 한국도로교통공단</strong>
      <p>{bankEffective} 시행 한국어 학과시험 문제은행(1·2종 보통, 대형·특수)을 웹으로 옮겼습니다. 문항 번호와 정답은 원본을 따릅니다. 모의고사 구성과 점수는 야타의 연습용 기준입니다.</p>
      <div>
        <Reference href={sources.koreanPdf}>원본 PDF 다운로드</Reference>
        <Reference href={sources.korean}>공단 게시물</Reference>
        <Reference href={sources.data}>공공데이터 이용 안내</Reference>
      </div>
    </aside>
  </>
}
