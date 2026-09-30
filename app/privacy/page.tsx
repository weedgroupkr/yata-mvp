import { OPERATOR_NAME, SUPPORT_EMAIL, SUPPORT_AVAILABILITY, SUPPORT_RESPONSE_NOTE, supportMailto } from '@/lib/support'

export default function PrivacyPage() {
  return <main className="container section pageTop narrow"><div className="pageTitle"><span>LEGAL</span><h1>개인정보처리방침</h1></div><section className="panel"><p>본 페이지는 YA TA 비공개 MVP 테스트용 기본 개인정보 안내입니다.</p><p>MVP는 계정 이메일, 표시 이름, 연락처·지역(선택 입력), 예약 및 연수기록을 Supabase에 저장할 수 있습니다. 실내 연습 예약 시에는 희망 일정과 예약 조율을 위한 연락처를 필수로 수집하며, 이용 후 작성한 평점·후기도 저장합니다.</p><p>개인정보 보호책임자: {OPERATOR_NAME}<br/>문의: <a href={supportMailto('account')}>{SUPPORT_EMAIL}</a><br/>{SUPPORT_AVAILABILITY}. {SUPPORT_RESPONSE_NOTE}</p><p>정식 공개 전 수집 항목, 이용 목적, 보유기간, 파기절차, 처리위탁, 이용자 권리 등을 포함한 정식 방침으로 교체해야 합니다.</p></section></main>
}
