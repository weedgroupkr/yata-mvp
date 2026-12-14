export const SUPPORT_EMAIL = 'admin@weedgroupkr.com'
export const OPERATOR_NAME = '윤상준'
export const SUPPORT_AVAILABILITY = '상시 이메일 접수·응대 가능'
export const SUPPORT_RESPONSE_NOTE = '문의 내용과 확인 상황에 따라 답변까지 시간이 걸릴 수 있습니다.'

export function supportMailto(topic: 'general' | 'booking' | 'account' | 'schedule' | 'partner' = 'general', bookingId?: string): string {
  const subjects = {
    partner: '[YA TA] 운전학원 제휴 문의',
    schedule: '[YA TA] 연수 일정 문의',
    general: '[YA TA] 이용 문의',
    booking: '[YA TA] 예약 문의',
    account: '[YA TA] 회원 탈퇴·개인정보 문의',
  }
  // Include only the booking reference, never account, contact or pickup details.
  let body = '문의 내용:\n'
  if (topic === 'booking' && bookingId) body = `예약번호: ${bookingId}\n\n` + body
  if (topic === 'partner') body = '학원명\n\n운영 지역(시·군·구)\n\n제공 가능한 연수 분야\n\n문의 사항\n'
  if (topic === 'schedule') body = '연수 지역(시·군·구)\n\n연수 목적\n\n희망 요일·시간대\n'
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subjects[topic])}&body=${encodeURIComponent(body)}`
}
