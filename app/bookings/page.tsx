'use client'
import { delayedRequest } from '@/lib/lesson-inbox'
import { hasRelatedRecord, type RelatedRecord } from '@/lib/booking-relations'
import { useAccount } from '@/components/navigation'
import { RebookingLink, useRebooking } from '@/components/rebooking'
import { AcademyInfo } from '@/components/academy-info'
import { Suspense, useCallback, useEffect, useMemo, useState, useRef } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { CalendarDays, MapPin, Clock3, Car, BookOpen } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { supportMailto } from '@/lib/support'
import { usePageRefresh } from '@/lib/use-page-refresh'
import { formatCheckedAt } from '@/lib/bookings'
import { BookingHistory } from '@/components/booking-history'
const statusHelp = {
  requested: '아직 예약 요청 단계입니다. 학원이 차량을 배정한 뒤 담당 교관이 확정합니다.',
  confirmed: '일정이 확정되었습니다. 결제 전 교육 제공 학원과 최종 금액·취소 조건을 확인해주세요.',
  completed: '완료된 수업의 기록과 후기를 확인할 수 있습니다.',
  cancelled: '예약이 취소되었습니다. 교관이 요청을 수락하지 못한 경우에도 취소로 표시됩니다. 이미 결제했다면 결제한 학원에 환불 절차를 확인해주세요.',
} as const
type Booking = {
  id: string
  created_at?: string
  lesson_type: string
  lesson_date: string
  start_time: string
  duration_minutes: number
  pickup_text: string
  amount: number
  status: 'requested' | 'confirmed' | 'completed' | 'cancelled'
  instructor: { id: string; name: string; vehicle: string } | null
  reviews: RelatedRecord
  lesson_logs: RelatedRecord
}
const labels = {
  requested: '예약 요청',
  confirmed: '예약 확정',
  completed: '수업 완료',
  cancelled: '취소',
} as const
const journey = ['예약 요청', '예약 확정', '수업 완료'] as const
function Journey({ status }: { status: Booking['status'] }) {
  if (status === 'cancelled')
    return (
      <div className="bookingJourney">
        <span className="done">예약 요청</span>
        <span className="cancelled">취소됨</span>
      </div>
    )
  const current = status === 'requested' ? 0 : status === 'confirmed' ? 1 : 2
  return (
    <div className="bookingJourney" aria-label="수업 진행 상태">
      {journey.map((x, n) => (
        <span key={x} className={n < current ? 'done' : n === current ? 'current' : ''}>
          {n < current ? '✓ ' : ''}
          {x}
        </span>
      ))}
    </div>
  )
}
function BookingCard({
  b,
  schedule,
  workingId,
  onCancel,
  onReview,
}: {
  b: Booking
  schedule?: ReturnType<typeof useRebooking>
  workingId: string | null
  onCancel: (id: string) => void
  onReview: (b: Booking, trigger: HTMLButtonElement) => void
}) {
  const logged = hasRelatedRecord(b.lesson_logs)
  const reviewed = hasRelatedRecord(b.reviews)
  return (
    <article className="bookingRow">
      <div className="dateBox">
        <b>{b.lesson_date.slice(8)}</b>
        <span>{b.lesson_date.slice(5, 7)}월</span>
      </div>
      <div style={{ flex: 1 }}>
        <h3>{b.lesson_type}</h3>
        <p>
          <strong>{b.instructor?.name ? b.instructor.name + ' 교관' : '담당 교관 정보 비공개'}</strong>
        </p>
        <p>
          <Clock3 size={14} /> {b.start_time} · {b.duration_minutes / 60}시간 &nbsp; <MapPin size={14} />{' '}
          {b.pickup_text}
        </p>
        <p>
          <Car size={14} /> {b.instructor?.vehicle ? b.instructor.vehicle + ' · ' : ''} {Number(b.amount).toLocaleString()}원
        </p>
      </div>
      <span className="status">{labels[b.status]}</span>
      <Journey status={b.status} />
      <AcademyInfo bookingId={b.id} />
      <p className="bookingStatusHelp">{statusHelp[b.status]}</p>
      {delayedRequest(b,Date.now())&&<p className="bookingError">{delayedRequest(b,Date.now())} · 자동 취소되지 않습니다. 학원에 문의해주세요.</p>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {(b.status === 'requested' || b.status === 'confirmed') && (
          <button disabled={workingId === b.id} onClick={() => onCancel(b.id)}>
            예약 취소
          </button>
        )}
        {b.status === 'completed' && logged && (
          <Link href="/logbook">
            <BookOpen size={15} /> Logbook 보기
          </Link>
        )}
        {b.status === 'completed' && !logged && <small>교관이 Logbook을 작성 중입니다.</small>}
        {b.status === 'completed' && !reviewed && (
          <button onClick={event => onReview(b, event.currentTarget)}>후기 작성</button>
        )}
        {schedule && (
          <RebookingLink schedule={schedule} instructor={b.instructor} purpose={b.lesson_type} pickup={b.pickup_text} />
        )}
        {reviewed && <small>후기 작성 완료</small>}
        <a href={supportMailto('booking', b.id)}>이 예약 문의</a>
        <BookingHistory key={b.status} bookingId={b.id} />
      </div>
    </article>
  )
}
function BookingsContent() {
  const { role } = useAccount()
  const teaching = role === 'instructor'
  const reviewTrigger = useRef<HTMLButtonElement | null>(null)
  const reviewDialog = useRef<HTMLDialogElement>(null)
  const cancelDialog = useRef<HTMLDialogElement>(null)
  const [cancelling, setCancelling] = useState<Booking | null>(null)
  useEffect(() => {
    if (cancelling) cancelDialog.current?.showModal()
    else cancelDialog.current?.close()
  }, [cancelling])
  const router = useRouter(),
    sp = useSearchParams(),
    created = sp.get('created') === '1'
  const [bookings, setBookings] = useState<Booking[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [workingId, setWorkingId] = useState<string | null>(null),
    [reviewing, setReviewing] = useState<Booking | null>(null),
    [rating, setRating] = useState(0),
    [reviewText, setReviewText] = useState('')
  useEffect(() => {
    if (reviewing) reviewDialog.current?.showModal()
    else {
      if (reviewTrigger.current?.isConnected) reviewTrigger.current.focus()
      reviewTrigger.current = null
    }
  }, [reviewing])
  const requestVersion = useRef(0)
  const [checkedAt, setCheckedAt] = useState<number | null>(null),
    [refreshing, setRefreshing] = useState(false),
    [refreshError, setRefreshError] = useState('')
  const load = useCallback(async () => {
    const version = ++requestVersion.current
    setRefreshing(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login?next=%2Fbookings')
        return
      }
      // A former learner still owns their earlier bookings after registering as a coach.
      const { data, error } = await supabase
        .from('bookings')
        .select(
          'id,created_at,lesson_type,lesson_date,start_time,duration_minutes,pickup_text,amount,status,instructor:instructors(id,name,vehicle),reviews(id),lesson_logs(id)',
        )
        .eq('learner_id', user.id)
        .order('lesson_date', { ascending: false })
        .order('start_time', { ascending: false })
      if (version !== requestVersion.current) return
      if (error) {
        setRefreshError('최신 예약 상태를 확인하지 못했습니다. 연결을 확인하고 새로고침해주세요.')
        return
      }
      setBookings((data || []) as unknown as Booking[])
      setCheckedAt(Date.now())
      setRefreshError('')
    } catch {
      if (version === requestVersion.current)
        setRefreshError('최신 예약 상태를 확인하지 못했습니다. 연결을 확인하고 새로고침해주세요.')
    } finally {
      if (version === requestVersion.current) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [router])
  useEffect(() => {
    void load()
    return () => {
      requestVersion.current++
    }
  }, [load])
  usePageRefresh(load, loading || !!workingId || !!reviewing || !!cancelling)
  const active = useMemo(
      () => bookings.filter((b) => b.status === 'requested' || b.status === 'confirmed').reverse(),
      [bookings],
    ),
    past = useMemo(() => bookings.filter((b) => b.status === 'completed' || b.status === 'cancelled'), [bookings])
  const schedule = useRebooking(past, role === 'learner')
  async function cancelBooking(id: string) {
    if (workingId || cancelling?.id !== id) return
    setError('')
    setWorkingId(id)
    try {
      const { error } = await supabase.rpc('cancel_my_booking', { target_booking_id: id })
      if (error) setError('예약을 취소하지 못했습니다. 잠시 후 다시 시도해주세요.')
      else {
        setCancelling(null)
        requestVersion.current++
        setBookings((x) => x.map((b) => (b.id === id ? { ...b, status: 'cancelled' } : b)))
        await load()
      }
    } catch {
      setError('취소 결과를 확인하지 못했습니다. 다시 취소하기 전에 새로고침해주세요.')
    } finally {
      setWorkingId(null)
    }
  }
  function openReview(b: Booking, trigger: HTMLButtonElement) {
    reviewTrigger.current = trigger
    setError('')
    setRating(0)
    setReviewText('')
    setReviewing(b)
  }
  function closeReview() {
    setReviewing(null)
    setRating(0)
    setReviewText('')
    setError('')
  }
  async function submitReview() {
    if (workingId) return
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      setError('평점을 선택해주세요.')
      return
    }
    if (!reviewing || reviewText.trim().length < 10) {
      setError('후기는 10자 이상 입력해주세요.')
      return
    }
    setWorkingId(reviewing.id)
    try {
      const { error } = await supabase.rpc('submit_booking_review', {
        target_booking_id: reviewing.id,
        review_rating: rating,
        review_comment: reviewText.trim(),
      })
      if (error) {
        const m = error.message || ''
        setError(
          m.includes('REVIEW_TOO_SHORT')
            ? '후기는 10자 이상 입력해주세요.'
            : m.includes('REVIEW_EXISTS') || m.includes('REVIEW_ALREADY_EXISTS') || error.code === '23505'
              ? '이미 후기를 작성한 수업입니다.'
              : '후기를 등록하지 못했습니다. 잠시 후 다시 시도해주세요.',
        )
      } else {
        requestVersion.current++
        setBookings((x) => x.map((b) => (b.id === reviewing.id ? { ...b, reviews: [{ id: 'submitted' }] } : b)))
        closeReview()
        await load()
      }
    } catch {
      setError('후기 저장 결과를 확인하지 못했습니다. 새로고침 후 확인해주세요.')
    } finally {
      setWorkingId(null)
    }
  }
  if (loading)
    return (
      <main className="container section">
        <div className="panel">내 예약을 불러오는 중...</div>
      </main>
    )
  return (
    <main className="container section">
      <div className="pageHead">
        <div>
          <span>MY LESSONS</span>
          <h1>내 수업</h1>
          <Link className="textLink" href="/updates">내 소식 · 배차 현황과 지역 알림 →</Link>
          <p>{teaching ? '수강생으로 예약한 수업입니다. 담당 수업과 기록은 교관센터에서 관리하세요.' : '예약부터 수업 기록, 후기와 재예약까지 관리합니다.'}</p>
        </div>
        {teaching ? <Link href="/dashboard/instructor#instructor-bookings" className="primaryBtn">담당 수업 관리</Link>
          : <Link href="/map" className="primaryBtn">새 교관 찾기</Link>}
      </div>
      {created && !refreshError && bookings.some(b => b.status === 'requested') && (
        <div className="panel" style={{ marginBottom: 16 }}>
          <strong>확정을 기다리는 예약 요청이 {bookings.filter(b => b.status === 'requested').length}건 있습니다.</strong>
          <p>아래 예약 카드에서 현재 진행 상태를 확인해주세요. 이 화면을 열어두면 상태를 주기적으로 확인합니다.</p>
        </div>
      )}
      <div className="bookingHelpBar">
        <p>
          수업료는 확정 후 학원에 직접 결제합니다. <Link href="/support">결제·취소 안내</Link>
        </p>
        <button
          type="button"
          className="ghostBtn"
          disabled={!!workingId || refreshing}
          onClick={() => void load()}
        >
          {refreshing ? '확인 중...' : '예약 상태 새로고침'}
        </button>
        <p className="refreshStatus" aria-live="polite">
          {refreshError ||
            `이 화면에서 30초마다 확인${checkedAt ? ` · 마지막 확인 ${formatCheckedAt(checkedAt)} (한국시간)` : ''}`}
        </p>
      </div>
      {error && !cancelling && (
        <div role="alert" className="bookingError">
          {error}
        </div>
      )}
      {!error && !refreshError && bookings.length === 0 && (
        <div className="panel" style={{ textAlign: 'center', padding: 40 }}>
          <CalendarDays size={34} />
          {teaching ? <h3>수강생으로 예약한 수업이 없습니다.</h3> : <>
            <h3>아직 수업이 없습니다.</h3>
            <p>지역에서 방문 가능한 교관을 찾아 첫 연수를 예약해보세요.</p>
            <Link href="/map" className="primaryBtn">지도에서 교관 찾기</Link>
          </>}
        </div>
      )}
      {active.length > 0 && (
        <section style={{ marginTop: 24 }}>
          <h2>예정된 수업</h2>
          <div className="panel">
            {active.map((b) => (
              <BookingCard
                key={b.id}
                b={b}
                workingId={workingId}
                onCancel={(id) => {
                  setError('')
                  setCancelling(bookings.find((b) => b.id === id) ?? null)
                }}
                onReview={openReview}
              />
            ))}
          </div>
        </section>
      )}
      {past.length > 0 && (
        <section style={{ marginTop: 28 }}>
          <h2>지난 수업</h2>
          <div className="panel">
            {past.map((b) => (
              <BookingCard
                schedule={role === 'learner' ? schedule : undefined}
                key={b.id}
                b={b}
                workingId={workingId}
                onCancel={(id) => {
                  setError('')
                  setCancelling(bookings.find((b) => b.id === id) ?? null)
                }}
                onReview={openReview}
              />
            ))}
          </div>
        </section>
      )}
      {cancelling && (
        <dialog
          ref={cancelDialog}
          className="reviewModal bookingCancelDialog"
          aria-labelledby="learner-cancel-title"
          onCancel={(e) => {
            if (workingId) e.preventDefault()
            else {
              setCancelling(null)
              setError('')
            }
          }}
        >
          <h2 id="learner-cancel-title">예약을 취소할까요?</h2>
          <p>
            {cancelling.lesson_date} · {cancelling.start_time} · {cancelling.lesson_type}
          </p>
          <p>예약 취소는 자동 환불이 아닙니다. 이미 결제했다면 결제한 학원에 환불을 문의해주세요.</p>
          {error && (
            <p role="alert" className="bookingError">
              {error}
            </p>
          )}
          <div className="bookingCancelActions">
            <button
              type="button"
              className="ghostBtn"
              disabled={!!workingId}
              onClick={() => {
                setCancelling(null)
                setError('')
              }}
            >
              돌아가기
            </button>
            <button
              type="button"
              className="primaryBtn"
              disabled={!!workingId}
              onClick={() => void cancelBooking(cancelling.id)}
            >
              {workingId ? '처리 중...' : '예약 취소 확정'}
            </button>
          </div>
        </dialog>
      )}
      {reviewing && (
        <dialog
          ref={reviewDialog}
          className="reviewModal"
          aria-labelledby="review-title"
          onCancel={(e) => {
            e.preventDefault()
            if (!workingId) closeReview()
          }}
        >
          <section>
            <h2 id="review-title">{reviewing.instructor?.name ? reviewing.instructor.name + ' 교관 수업 후기' : '완료한 수업 후기'}</h2>
            <p>
              {reviewing.lesson_date} · {reviewing.start_time} · {reviewing.lesson_type}
            </p>
            {error && (
              <p role="alert" className="bookingError">
                {error}
              </p>
            )}
            <label>
              평점
              <select value={rating} onChange={(e) => setRating(+e.target.value)}>
                <option value={0} disabled>
                  평점 선택
                </option>
                {[5, 4, 3, 2, 1].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              후기
              <textarea
                value={reviewText}
                maxLength={1000}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="실제 수업 경험을 10자 이상 적어주세요."
              />
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button disabled={!!workingId} onClick={closeReview}>
                닫기
              </button>
              <button className="primaryBtn" disabled={workingId === reviewing.id} onClick={submitReview}>
                후기 등록
              </button>
            </div>
          </section>
        </dialog>
      )}
    </main>
  )
}
export default function BookingsPage() {
  return (
    <Suspense
      fallback={
        <main className="container section">
          <div className="panel">내 수업을 준비하는 중...</div>
        </main>
      }
    >
      <BookingsContent />
    </Suspense>
  )
}
