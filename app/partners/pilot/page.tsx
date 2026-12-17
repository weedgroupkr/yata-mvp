import Link from 'next/link'
import { CalendarDays, CarFront, ClipboardCheck } from 'lucide-react'
import { SUPPORT_EMAIL } from '@/lib/support'
import { PilotReply, PrintButton } from './reply'
import s from './pilot.module.css'

export const metadata = {
  title: '운전학원 첫 수업 제휴안 | YA TA',
  description: '등록 운전학원과 면허 보유자 도로연수를 한 회차부터 운영하는 방법과 제휴 상담 준비사항입니다.',
}

const steps = [
  { icon: CalendarDays, title: '학원이 정한 시간만 공개', body: '학원이 가능한 요일과 지역을 정합니다. 소속 교관이 기존 예약표를 대조한 뒤 가능한 시간만 엽니다.' },
  { icon: CarFront, title: '차량 확인 후 교관이 확정', body: '접수 담당자가 학원 예약표와 대조하고 차량의 이동 시간까지 확인합니다. 배차 후 교관이 최종 확정합니다.' },
  { icon: ClipboardCheck, title: '학원에서 결제와 수업 진행', body: '수강생이 학원에 직접 결제합니다. 학원은 수업과 환불을 담당하고, 교관은 수업 종료 후 완료 처리합니다.' },
]

export default function PilotPage() {
  return <main className={'container section pageTop '+s.main}>
    <div className={s.toolbar}>
      <Link href="/partners">← 학원 제휴 안내</Link>
      <PrintButton/>
    </div>
    <article className={s.paper} aria-labelledby="pilot-title">
      <header className={s.hero}>
        <div className={s.brand}><b>YA TA</b><span>운전학원 제휴 제안</span></div>
        <h1 id="pilot-title">빈 시간 한 칸으로 시작하는<br/>첫 도로연수</h1>
        <p>면허를 취득한 뒤 다시 운전하고 싶은 수강생과 등록 운전학원을 연결합니다. 첫 회차를 함께 운영한 뒤 추가 일정을 열지 결정하세요.</p>
        <div className={s.scope}>
          <div><strong>1회</strong><span>시범 예약 제안</span></div>
          <div><strong>2시간</strong><span>예약 단위</span></div>
          <div><strong>학원 직접</strong><span>결제와 환불</span></div>
        </div>
      </header>

      <section className={s.block}>
        <h2>예약 요청부터 수업 완료까지</h2>
        <div className={s.steps}>{steps.map(({icon:Icon,title,body},i)=><div key={title}>
          <Icon aria-hidden="true" size={22}/><h3>{i+1}. {title}</h3><p>{body}</p>
        </div>)}</div>
        <p className={s.example}><b>배차 예시</b>　첫 수업이 오후 2시에 끝나고 이동에 20분이 필요하면 같은 차량은 2시 20분부터 쓸 수 있습니다. 전화·방문 예약과 차량 정비는 학원 센터에 직접 등록하면 공개 일정에서 제외됩니다. 학원 내부 예약표와 자동으로 동기화되지는 않습니다.</p>
      </section>

      <section className={s.block}>
        <h2>첫 상담에서 함께 정할 네 가지</h2>
        <dl className={s.terms}>
          <div><dt>수업 단위</dt><dd>면허 보유자 대상 2시간 단독 접수가 가능한지 확인합니다. 묶음 과정만 운영한다면 먼저 별도 협의합니다.</dd></div>
          <div><dt>강사와 차량</dt><dd>등록 학원의 소속 강사, 연수용 차량, 보조브레이크와 해당 수업의 보험 적용 범위를 함께 확인합니다.</dd></div>
          <div><dt>장소와 일정</dt><dd>학원 소재지 관할 구역 안에서 시작하고 마칠 장소, 가능 시간대와 이동 여유시간을 정합니다.</dd></div>
          <div><dt>비용과 취소</dt><dd>학원이 받는 총액, 추가 비용 및 취소·환불 기준을 정합니다. 제휴 비용과 운영 조건은 공개 전에 서면으로 합의합니다.</dd></div>
        </dl>
        <p className={s.fine}>도로연수는 연습면허를 제외한 운전면허 소지자가 대상입니다. 2시간 예약 시 교육은 시간당 50분씩 총 100분입니다. 시작과 종료 장소는 학원 소재지를 관할하는 시·도경찰청의 관할 구역 내 도로로 정합니다.</p>
        <p className={s.fine}>관련 기준　<a href="https://www.law.go.kr/법령/도로교통법시행규칙/제104조" target="_blank" rel="noopener noreferrer">도로교통법 시행규칙 제104조</a> · <a href="https://www.law.go.kr/법령/도로교통법시행규칙/제107조" target="_blank" rel="noopener noreferrer">제107조</a></p>
      </section>

      <footer className={s.contact}>
        <div><strong>주식회사 위드그룹 · 야타</strong>
          <p>야타는 교관과 일정 비교, 예약 요청·상태 확인, 배차 관리를 지원합니다. 문의만으로 계약이 체결되거나 수업이 공개되지 않습니다.</p>
          <span>{SUPPORT_EMAIL}</span></div>
        <div className={s.actions}><a href="#consult">상담 내용 정리하기</a>
          <Link href="/partners/demo">차량 배정 체험하기 →</Link></div>
        <p className={s.printUrl}>제휴 상담　yata-mvp-gules.vercel.app/partners/pilot</p>
      </footer>
    </article>
    <PilotReply/>
  </main>
}
