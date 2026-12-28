import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, BookOpen, FileText, Languages, Video } from 'lucide-react'
import { bankEffective, checkedOn, sources } from '@/lib/license'
import { questions, topics, trafficLaw, type Topic } from '@/lib/license-study'
import { Reference } from '../reference'
import { ExamSummary, PrintNotes } from './summary'
import s from '../license.module.css'

export const metadata: Metadata = {
  title: '운전면허 필기 자료 | 공식 문제은행과 핵심 요약 | 야타',
  description: '1종·2종 보통 필기 합격 기준과 한국도로교통공단 문제은행, 동영상, 외국어 자료를 확인하고 핵심 교통법규를 복습하세요.',
}

const materials = [
  [FileText, '한국어 문제은행', bankEffective + ' 시행 · 공단에서 내려받기', sources.korean],
  [Video, '동영상 문제', '문제 번호로 영상 찾기', sources.video],
  [Languages, '외국어 문제은행', '언어별 자료와 시행일 확인', sources.translations],
] as const

export default function WrittenPage() {
  return <>
    <header className={s.heading}>
      <span className={s.eyebrow}><BookOpen size={16} aria-hidden="true"/>1종·2종 보통 학과시험</span>
      <h1>운전면허 필기 자료</h1>
      <p>핵심 규칙을 익히고, 실제 시험 유형은 공단 문제은행에서 확인하세요.</p>
    </header>
    <ExamSummary/>
    <details className={s.examPrep}>
      <summary>필기시험 당일 준비물과 접수 방법</summary>
      <p>응시 전 교통안전교육과 신체검사를 마치고 신분증, 응시원서, 최근 6개월 안에 찍은 여권용 컬러사진 3매(3.5 × 4.5cm)를 준비하세요.</p>
      <p>1·2종 보통 학과시험 응시료는 10,000원입니다. 평일은 당일 현장 접수하며 토요 특별시험은 지정 시험장별로 예약 여부가 다릅니다.</p>
      <Link className={s.inline} href="/license/test-prep#written" prefetch={false}>필기 공부 순서와 시험장별 공지 <ArrowRight size={16} aria-hidden="true"/></Link>
      <Reference href={sources.written}>시험장별 학과시험 시간 확인</Reference>
      <Reference href={sources.papers}>공단 준비물 확인</Reference>
    </details>
    <div className={s.callout}>
      <div><h2>공단 문제은행 1,136문제</h2><p>유형별로 10문제씩 공부하거나 40분 모의고사로 점검하세요.</p></div>
      <Link href="/license/bank" className={s.primary}>문제은행 풀기 <ArrowRight size={17} aria-hidden="true"/></Link>
    </div>
    <section className={s.resources}>
      <h2>한국도로교통공단 공식 자료</h2>
      <div className={s.materials}>
        {materials.map(([Icon, title, hint, href]) =>
          <a key={href} href={href} target="_blank" rel="noreferrer">
            <Icon aria-hidden="true" size={24}/>
            <span><strong>{title}</strong><small>{hint}</small></span>
            <ArrowUpRight size={18} aria-hidden="true"/><span className={s.sr}>새 창</span>
          </a>
        )}
      </div>
      <p>시험일에 적용되는 판본인지 확인하세요. 이륜자동차 자료는 공단 자료 목록에서 별도로 받을 수 있습니다.</p>
      <Reference href={sources.koreanPdf}>한국어 원본 PDF 다운로드</Reference>
      <Reference href={sources.editions}>최신판·수어·읽어주는 자료 확인</Reference>
      <Reference href={sources.written}>시험 접수와 준비물 확인</Reference>
    </section>
    <section className={s.notes} aria-labelledby="notes-title">
      <div className={s.row}>
        <h2 id="notes-title">필기 핵심 정리</h2>
        <PrintNotes/>
      </div>
      <div className={s.topics}>
        {(Object.keys(topics) as Topic[]).map((topic, i) => {
          const study = questions.filter(item => item.topic === topic)
          return <article key={topic}>
            <h3><span>0{i + 1}</span>{topics[topic]}</h3>
            <ul>{study.map(q => <li key={q.id}>{q.rule}</li>)}</ul>
            <div>
              {Array.from(new Set(study.map(q => q.article))).map(article =>
                <Reference key={article} href={trafficLaw(article)}>도로교통법 제{article}조</Reference>
              )}
            </div>
          </article>
        })}
      </div>
      <div className={s.printOnly}>
        <h3>공식 문제로 마무리하기</h3>
        <p>시험일에 맞는 한국어 문제은행을 내려받으세요. 966~1000번 영상은 야타 문제은행에서 바로 재생할 수 있어요. 원본은 공단 동영상 자료에서 문제 번호로 찾을 수 있습니다.</p>
        <div>
          <Reference href={sources.editions}>최신 문제은행</Reference>
          <Reference href={sources.video}>동영상 문제</Reference>
          <Reference href={sources.translations}>외국어 자료</Reference>
          <Reference href={sources.written}>시험 안내</Reference>
        </div>
        <p>야타 · {checkedOn} 확인 · 출처 한국도로교통공단 안전운전 통합민원, 국가법령정보센터 도로교통법</p>
      </div>
    </section>
    <div className={s.callout}>
      <div><h2>방금 읽은 규칙을 적용해 보세요</h2><p>야타가 만든 {questions.length}가지 상황을 풀고 오답만 다시 볼 수 있어요.</p></div>
      <Link href="/license/practice" className={s.primary}>연습 문제 풀기 <ArrowRight size={17} aria-hidden="true"/></Link>
    </div>
  </>
}
