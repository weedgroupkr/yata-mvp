import Link from 'next/link'
import { CalendarDays, CarFront, ChevronRight, MapPin, Star } from 'lucide-react'
import { canRequest, formatLessonDay } from '@/lib/booking-time'
import type { InstructorSummary, Schedules } from '@/lib/use-instructor-cards'
import styles from './instructor-card.module.css'

function Schedule({ instructor, schedules }: { instructor: InstructorSummary; schedules: Schedules }) {
  if (!canRequest(instructor)) return <>예약 준비 중</>
  if (schedules.status === 'loading') return <>일정 확인 중…</>
  if (schedules.status === 'error') return <>상세에서 일정 다시 확인</>
  const next = schedules.next.get(instructor.id)
  if (!next) return <>공개 일정 없음</>
  return <span className={styles.time}>가장 빠른 일정 · {formatLessonDay(next.lesson_date)} {next.start_time}</span>
}

export function InstructorCard({ instructor, schedules, purpose, fromList }: {
  instructor: InstructorSummary
  schedules: Schedules
  purpose?: string
  fromList?: boolean
}) {
  const hasReviews = instructor.reviews > 0
  const params = new URLSearchParams()
  if (fromList) params.set('from', 'list')
  if (purpose) params.set('purpose', purpose)
  const href = '/instructors/' + instructor.id + (params.size ? '?' + params.toString() : '')
  return (
    <Link prefetch={false} href={href} className={'instructorCard ' + styles.card}>
      <div className={styles.head}>
        <div className={styles.initial} aria-hidden="true">{instructor.name?.charAt(0) || '야'}</div>
        <div>
          <strong>{instructor.name} 교관</strong>
          <div className={styles.rating}>
            {hasReviews ? <><Star size={14} fill="currentColor"/> {Number(instructor.rating).toFixed(2)} · 후기 {instructor.reviews}개</> : '후기 없음'}
            <span>· 수업 {(instructor.lessons ?? 0).toLocaleString('ko-KR')}회</span>
          </div>
        </div>
        <ChevronRight size={20} aria-hidden="true"/>
      </div>
      <div className={styles.facts}>
        <span><MapPin size={16}/>{instructor.area || '활동 지역 미등록'}</span>
        <span><CarFront size={17}/>{instructor.vehicle || '차량 미등록'}</span>
      </div>
      {!!instructor.specialties?.length && <div className="chips">
        {instructor.specialties.map(item => <span key={item}>{item}</span>)}
      </div>}
      {!!instructor.licenses?.length && <div className={styles.licenses}>교육 종별 · {instructor.licenses.join(' · ')}</div>}
      <div className={styles.bottom}>
        <div className={styles.schedule}><CalendarDays size={16}/><Schedule instructor={instructor} schedules={schedules}/></div>
        <div className={styles.cost}>기본 2시간 <b>{instructor.base_price_2h > 0
          ? Number(instructor.base_price_2h).toLocaleString('ko-KR') + '원' : '요금 확인 중'}</b></div>
      </div>
    </Link>
  )
}
