import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, BookOpen, Flag, Globe2, MapPinned } from 'lucide-react'
import { mobileIssueFee, mobileTotal, sources, totalFee, won } from '@/lib/license'
import { Checklist, ClassSummary } from './checklist'
import { Reference } from './reference'
import { Road } from './road'
import s from './license.module.css'

export const metadata: Metadata = {
  title: '운전면허 따는 법 | 1종·2종 보통 취득 절차와 비용 | 야타',
  description: '처음 운전면허를 준비할 때 필요한 교육, 신체검사, 필기, 기능, 연습면허, 도로주행, 발급 순서와 준비물을 확인하세요.',
}

export default function LicensePage() {
  return <>
    <header className={s.hero}>
      <div>
        <span className={s.eyebrow}><Flag size={16} aria-hidden="true"/>1종·2종 보통 첫 면허</span>
        <h1>운전면허 따는 법</h1>
        <p>면허 종류를 고르고 준비물과 비용을 확인하세요.<br/>마친 단계는 번호를 눌러 표시할 수 있어요.</p>
        <Link href="/license/written" className={s.primary}><BookOpen size={18} aria-hidden="true"/>필기 공부 시작하기<ArrowRight size={17} aria-hidden="true"/></Link>
      </div>
      <Road/>
    </header>
    <div className={s.moreGuides}>
      <Link className={s.prep} href="/license/test-prep" prefetch={false}>
        <MapPinned size={23} aria-hidden="true"/>
        <span>시험장 찾기와 실전 준비<small>27개 시험장 · 기능·도로주행 감점 연습</small></span>
        <ArrowRight size={18} aria-hidden="true"/>
      </Link>
      <Link className={s.abroad} href="/license/abroad" prefetch={false}>
        <Globe2 size={21} aria-hidden="true"/>
        <span>한국 면허를 해외 면허로 교환하기</span>
        <ArrowRight size={18} aria-hidden="true"/>
      </Link>
    </div>
    <div className={s.overview}>
      <aside className={s.sidebar} aria-label="면허 선택과 비용">
        <ClassSummary/>
        <section className={s.box}>
          <h2>시험장 직접 응시 비용</h2>
          <strong className={s.cost}>{won(totalFee)}</strong>
          <p>시험장 안에서 신체검사를 받고 한 번에 합격해 일반 면허증을 받는 경우입니다.</p>
          <p>모바일 IC 면허증을 선택하면 발급비 {won(mobileIssueFee)}을 포함해 <b>총 {won(mobileTotal)}</b>입니다. 사진비, 학원비와 재응시 비용은 별도예요.</p>
          <Reference href={sources.papers}>공단 수수료 확인</Reference>
        </section>
      </aside>
      <Checklist/>
    </div>
    <section className={s.faq}>
      <h2>처음 준비할 때 많이 묻는 질문</h2>
      <details>
        <summary>시험장과 자동차운전전문학원은 어떻게 다른가요?</summary>
        <p>시험장에 직접 응시하면 각 시험을 직접 접수하고 연습 일정을 준비합니다. 자동차운전전문학원에 등록하면 교육을 받고 학원에서 기능과 도로주행 검정을 치를 수 있습니다. 필기시험은 운전면허시험장에서 봅니다. 학원별 수강료와 교육 일정은 별도로 확인하세요.</p>
        <Reference href={sources.options}>찾기 쉬운 생활법령에서 비교</Reference>
      </details>
      <details>
        <summary>기능이나 도로주행시험에 떨어지면 언제 다시 볼 수 있나요?</summary>
        <p>기능·도로주행시험은 불합격일로부터 3일이 지난 뒤 다시 응시할 수 있습니다. 예를 들어 월요일에 불합격했다면 목요일부터 가능합니다. 실제 응시 날짜는 시험장 일정에 따라 달라집니다.</p>
        <Reference href={sources.order}>재응시 안내 확인</Reference>
      </details>
      <details>
        <summary>연습면허만 있어도 야타에서 도로연수를 예약할 수 있나요?</summary>
        <p>야타의 도로연수는 정식 운전면허 소지자 대상입니다. 시험 전에는 연습면허 유효기간과 동승 지도, 표지 부착 등 주행연습 조건을 확인하세요.</p>
        <Reference href={sources.validity}>연습면허 유효기간</Reference>{'　'}
        <Reference href={sources.permit}>주행연습 준수사항</Reference>
      </details>
    </section>
  </>
}
