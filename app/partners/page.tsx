import Link from 'next/link'
import { CalendarDays, CarFront, ClipboardCheck } from 'lucide-react'
import { SUPPORT_EMAIL, supportMailto } from '@/lib/support'

export const metadata = { title: '운전학원 제휴 문의 | YA TA' }

const steps = [
  { icon: ClipboardCheck, title: '학원 소개', text: '학원명과 운영 지역, 제공하는 연수 분야를 알려주세요. 담당자가 메일로 회신합니다.' },
  { icon: CarFront, title: '수업 조건 확인', text: '학원 등록과 교관 소속, 교육 차량과 보험을 확인합니다. 총요금과 추가 비용, 취소·환불 기준도 함께 정합니다.' },
  { icon: CalendarDays, title: '일정 공개', text: '교관과 차량을 함께 배정할 수 있는 시간을 정합니다. 첫 예약 요청부터 수업 확정까지 같이 확인합니다.' },
]

export default function PartnersPage() {
  return <main className="container section pageTop partnerPage">
    <header>
      <span className="eyebrow">운전학원 제휴</span>
      <h1>우리 학원의 빈 시간에<br/>새로운 수강생을 만나세요</h1>
      <p>학습자는 지역과 목표에 맞는 수업을 찾고, 학원은 소속 교관과 함께 제공할 수 있는 일정을 정합니다.</p>
      <div className="supportLinks">
        <a className="primaryBtn" href={supportMailto('partner')}>제휴 문의 메일 작성하기</a>
        <Link className="ghostBtn" href="/partners/pilot">첫 수업 제휴안 보기</Link>
        <Link className="ghostBtn" href="/academy">학원 센터 열기</Link>
      </div>
      <p className="helper">메일 앱에서 직접 보내주세요. 문의만으로 제휴가 체결되거나 수업이 공개되지는 않습니다.</p>
    </header>
    <section className="panel" aria-labelledby="demo-title">
      <h2 id="demo-title">두 수업 사이에 이동 시간이 필요하다면?</h2>
      <p>예시 예약표에서 다음 수업에 쓸 수 있는 차를 골라보세요. 로그인 없이 배정과 해제를 연습할 수 있습니다.</p>
      <div className="supportLinks"><Link href="/partners/demo">차량 배정 체험하기 →</Link></div>
    </section>
    <section aria-labelledby="join-title">
      <h2 id="join-title">제휴는 이렇게 진행해요</h2>
      <ol>{steps.map(({ icon: Icon, title, text }, index) =>
        <li key={title}><Icon aria-hidden="true" size={25}/><h3>{index + 1}. {title}</h3><p>{text}</p></li>)}</ol>
    </section>
    <section className="panel">
      <h2>첫 수업 전 확인사항</h2>
      <p>학원은 수업 제공과 직접 결제·환불을 담당합니다. 야타는 학원 정보와 예약 상태를 안내하고 문의를 받습니다. 직원 연결은 학원 소속 확인 후 위드그룹 담당자에게 요청해주세요. 예약 확정은 담당 교관이 진행합니다.</p>
      <p>메일 앱이 열리지 않으면 <strong>{SUPPORT_EMAIL}</strong>으로 문의해주세요. 증빙 확인 방법은 따로 안내합니다. 첫 문의에 면허번호나 신분증, 수강생 명단은 보내지 마세요.</p>
      <div className="supportLinks"><Link href="/instructor">소속 교관 사전등록 안내 →</Link><Link href="/support">고객센터 →</Link></div>
    </section>
  </main>
}
