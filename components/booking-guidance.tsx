import Link from 'next/link'

export function BookingGuidance() {
  return (
    <section className="bookingGuidance" aria-label="예약과 결제 안내">
      <strong>예약 요청 전 확인해주세요</strong>
      <ul>
        <li>면허 취득 후 도로연수는 연습면허로 신청할 수 없습니다. 2시간 예약 시 교육은 시간당 50분씩 총 100분입니다.</li>
        <li>입력한 장소는 희망 지점입니다. 시작·종료 장소와 추가 비용 여부를 학원과 확인해주세요.</li>
        <li>학원 배차와 교관 확인이 끝나면 내 예약에 ‘예약 확정’으로 표시됩니다.</li>
        <li>YA TA에서는 결제하지 않습니다. 확정 후 교육 제공 학원에 직접 결제하며, 결제 전 최종 금액·수업 범위·취소 및 환불 조건을 확인해주세요.</li>
        <li>YA TA의 예약 취소는 자동 환불을 뜻하지 않습니다. 이미 결제한 금액은 결제한 학원에 환불을 문의해주세요.</li>
      </ul>
      <Link href="/support">예약·결제 안내와 고객 문의 →</Link>
    </section>
  )
}
