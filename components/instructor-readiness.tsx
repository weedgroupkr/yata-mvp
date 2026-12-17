import Link from 'next/link'
import { missingRequirements, type InstructorChecks } from '@/lib/booking-time'

type Props = {
  instructor: InstructorChecks & { active: boolean }
  slotCount: number
}

export function InstructorReadiness({ instructor, slotCount }: Props) {
  const missing = missingRequirements(instructor)
  if (!instructor.active) missing.push('교관 프로필 공개 승인')
  if (!missing.length && slotCount > 0) return null
  return <section className="scheduleNotice instructorReadiness" aria-label="연수 예약 준비">
    <strong>{slotCount ? '학생이 예약하기 전에 확인할 항목이 있습니다.' : '앞으로 공개된 연수 시간이 없습니다.'}</strong>
    {!slotCount && <p>수업할 수 있는 날짜와 시작 시간을 선택하고 ‘한 번에 열기’를 눌러주세요. 한 수업은 2시간입니다.</p>}
    {missing.length > 0 && <p>확인이 필요한 항목은 {missing.join(', ')}입니다. 등록 정보는 프로필에서 수정하고, 학원 연결·요금 설정·보험 확인과 공개 승인은 운영자에게 문의해주세요.</p>}
    <div>
      {!slotCount && <a className="primarySmall" href="#instructor-availability">수업 시간 등록하기</a>}
      {missing.length > 0 && <>
        <Link className="ghostBtn" href="/dashboard/instructor/profile">등록 정보 확인</Link>
        <Link className="ghostBtn" href="/support">운영자 문의</Link>
      </>}
    </div>
  </section>
}
