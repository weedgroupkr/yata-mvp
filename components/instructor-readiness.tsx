import Link from 'next/link'
import { usePublicSchedule } from '@/lib/use-public-schedule'
import { missingRequirements, type InstructorChecks } from '@/lib/booking-time'

type Props = {
  instructor: InstructorChecks & { id: string; active: boolean }
  slotCount: number
  checkedAt: number
}

function PublicHours({ id, count }: { id: string; count: number }) {
  const schedule = usePublicSchedule(id)
  return <section className="scheduleNotice instructorReadiness" aria-label="소비자 예약 가능 시간">
    {schedule.status === 'loading' ? <p role="status">소비자에게 보이는 시간을 확인하고 있어요.</p>
      : schedule.status === 'error' ? <><p role="alert">예약 가능한 시간 수를 확인하지 못했습니다. 등록한 시간은 유지됩니다.</p>
        <button className="ghostBtn" type="button" onClick={schedule.retry}>공개 시간 다시 확인</button></>
      : <>
        <strong>등록한 시간 {count}개 · 예약 가능 {schedule.slots.length}개</strong>
        {schedule.slots.length < count && <p>예약과 겹치거나 학원·차량 조건이 맞지 않는 시간은 예약할 수 없습니다. 학원에 등록 차종과 배차 일정을 확인해주세요.</p>}
        <div>
          <Link className="ghostBtn" href={'/instructors/' + id}>소비자 화면 보기</Link>
          {schedule.slots.length < count && <Link className="ghostBtn" href="/support">운영자 문의</Link>}
        </div>
      </>}
  </section>
}

export function InstructorReadiness({ instructor, slotCount, checkedAt }: Props) {
  const missing = missingRequirements(instructor)
  if (!instructor.active) missing.push('교관 프로필 공개 승인')
  if (!missing.length && slotCount > 0) {
    return <PublicHours key={instructor.id + '/' + checkedAt + '/' + slotCount} id={instructor.id} count={slotCount}/>
  }
  return <section className="scheduleNotice instructorReadiness" aria-label="연수 예약 준비">
    <strong>{slotCount ? '시간을 등록했지만 아직 예약을 받을 수 없습니다.' : '앞으로 등록된 연수 시간이 없습니다.'}</strong>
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
