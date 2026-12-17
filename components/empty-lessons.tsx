import Link from 'next/link'

export function EmptyLessons({ filtered = false, map = false, reset }: {
  filtered?: boolean
  map?: boolean
  reset?: () => void
}) {
  return (
    <section className="lessonHelp" aria-live="polite" aria-label="연수 일정 안내">
      <h3>{filtered
        ? map ? '조건에 맞는 등록 교관이 없습니다.' : '조건에 맞는 교관이 없습니다.'
        : '첫 연수 일정을 준비하고 있어요'}</h3>
      <p>{filtered
        ? '조건을 지우거나 원하는 지역과 시간대를 문의해주세요.'
        : '아직 예약할 수 있는 수업이 없습니다. 원하는 시·군·구와 연수 목적, 희망 시간대를 알려주세요.'}</p>
      <div>
        <Link href="/updates" className="primaryBtn">지역 알림 신청</Link>
        <Link href="/support#schedule" className="ghostBtn">일정 문의하기</Link>
        {reset && <button className="ghostBtn" type="button" onClick={reset}>검색 조건 초기화</button>}
        {!filtered && <Link href="/partners" className="partnerLink">학원 제휴 문의 →</Link>}
      </div>
    </section>
  )
}
