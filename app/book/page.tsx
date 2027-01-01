'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { CalendarDays, CheckCircle2, Clock3, MapPin } from 'lucide-react'
import { AcademyInfo, type Academy } from '@/components/academy-info'
import { bookingDisclosureVersion } from '@/lib/notices'
import { useAccount, useBookingReturn } from '@/components/navigation'
import { BookingGuidance } from '@/components/booking-guidance'
import { LocationLink } from '@/components/location-link'
import { supabase } from '@/lib/supabase'
import { canRequest, initialSelection, isFutureSlot, type LessonSlot } from '@/lib/booking-time'
import { matchingSpecialties } from '@/lib/data'
import { fetchSlots } from '@/lib/catalog'
import { clearLocations, readLocation, saveLocation } from '@/lib/location-draft'

type Instructor = {
  id: string; name: string; area: string; specialties: string[]; licenses: string[]
  vehicle: string; base_price_2h: number; insurance_verified: boolean; dual_brake: boolean
}

function Loading() {
  return <main className="container section pageTop narrow"><div className="panel" role="status">예약 정보를 준비하는 중...</div></main>
}

function BookContent() {
  const router = useRouter()
  const { loggedIn, role } = useAccount()
  const [acceptedOffer, setAcceptedOffer] = useState('')
  const sp = useSearchParams()
  const id = sp.get('instructor') || ''
  const [instructor, setInstructor] = useState<Instructor | null>(null)
  const [slots, setSlots] = useState<LessonSlot[]>([])
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [purpose, setPurpose] = useState('')
  const [pickup, setPickup] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [locationHint, setLocationHint] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [academyReady, setAcademyReady] = useState(false)
  const [terms, setTerms] = useState<Academy | null>(null)
  const [change, setChange] = useState<{previous:number; school:string; refund:string; vehicle:string} | null>(null)
  const [checkingOffer, setCheckingOffer] = useState(false)
  const [retry, setRetry] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const locked = useRef(false)
  const pending = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      setLoading(true)
      setError('')
      setAcademyReady(false)
      setInstructor(null)
      setTerms(null)
      setAcceptedOffer('')
      setChange(null)
      setUncertain(false)
      if (!id) { setError('교관 정보가 없습니다. 교관을 다시 선택해주세요.'); return }
      const [result, available] = await Promise.all([
        supabase.from('instructors')
          .select('id,name,area,specialties,licenses,vehicle,base_price_2h,insurance_verified,dual_brake')
          .eq('id', id).eq('active', true).abortSignal(signal).maybeSingle(),
        fetchSlots(signal, id),
      ])
      if (signal.aborted) return
      if (result.error) throw result.error
      const teacher = result.data as Instructor | null
      if (!teacher) { setError('교관 정보를 찾을 수 없습니다. 다른 교관을 선택해주세요.'); return }
      if (!canRequest(teacher)) { setError('이 교관은 현재 예약 준비 중입니다. 다른 교관을 선택해주세요.'); return }
      const desiredDate = sp.get('date') || ''
      const desiredTime = sp.get('time') || ''
      const initial = initialSelection(available, desiredDate, desiredTime)
      setDate(initial.lesson_date)
      // A visitor can sign in from the header after choosing a day, before
      // picking a time. Keep that choice open instead of selecting a slot.
      const pendingTime = sp.has('draft') && sp.get('time') === ''
      setTime(pendingTime ? '' : initial.start_time)
      if ((desiredDate || desiredTime) && !initial.start_time) {
        setError('선택했던 일정은 더 이상 예약할 수 없습니다. 날짜와 시간을 다시 선택해주세요.')
      }
      const draftId = sp.get('draft') || ''
      const saved = draftId ? readLocation(id, draftId) : null
      setSearchQuery(saved?.query || '')
      const place = saved?.pickup || sp.get('pickup') || ''
      const missing = Boolean(draftId || sp.get('location') === 'required') && !place
      setPickup(missing ? '' : place || teacher.area)
      setLocationHint(missing ? '이 탭에서 이전 장소를 찾을 수 없습니다. 시작 장소를 다시 입력해주세요.'
        : place ? '이전 단계의 장소를 가져왔습니다. 정확한 만남 장소를 확인해주세요.' : '')
      const requested = sp.get('purpose') || ''
      const fields = teacher.specialties?.length ? teacher.specialties : ['운전 연수']
      const matches = matchingSpecialties(fields, requested)
      if (sp.has('draft') && sp.get('purpose') === '') setPurpose('')
      else if (!requested) setPurpose(fields[0])
      else setPurpose(matches.length === 1 ? matches[0] : '')
      setInstructor(teacher)
      setSlots(available)
    }
    void load().catch(() => {
      if (!signal.aborted) setError('예약 정보를 불러오지 못했습니다. 연결을 확인한 뒤 다시 시도해주세요.')
    }).finally(() => { if (!signal.aborted) setLoading(false) })
    return () => { controller.abort(); pending.current?.abort() }
  }, [id, sp, retry])

  const offerKey = terms && instructor ? JSON.stringify([id,terms,instructor.name,instructor.vehicle,instructor.base_price_2h]) : ''
  const agreed = !!offerKey && acceptedOffer === offerKey
  useEffect(()=>{if (!loggedIn) setAcceptedOffer('')},[loggedIn])
  const dates = Array.from(new Set(slots.map(s => s.lesson_date)))
  const times = slots.filter(s => s.lesson_date === date).map(s => s.start_time)
  const busy = saving || refreshing || checkingOffer
  const selected = !!date && !!time && times.includes(time)

  // Refreshing or losing a slot must never silently move a request to a different time.
  async function refreshSlots(rejected = false) {
    if (pending.current || !id) return
    const controller = new AbortController()
    pending.current = controller
    setRefreshing(true)
    if (rejected) {
      setSlots(old => old.filter(s => s.lesson_date !== date || s.start_time !== time))
      setTime('')
    }
    try {
      const items = await fetchSlots(controller.signal, id)
      if (controller.signal.aborted) return
      const fresh = rejected ? items.filter(s => s.lesson_date !== date || s.start_time !== time) : items
      setSlots(fresh)
      if (!fresh.some(s => s.lesson_date === date)) setDate('')
      if (rejected || (time && !fresh.some(s => s.lesson_date === date && s.start_time === time))) {
        setTime('')
        setError('선택한 시간은 마감되었습니다. 다른 일정을 선택해주세요.')
      } else { setError('') }
    } catch {
      if (!controller.signal.aborted) setError('가능 시간을 갱신하지 못했습니다. 다시 확인해주세요.')
    } finally {
      pending.current = null
      setRefreshing(false)
    }
  }

  async function updateOffer() {
    if (!instructor || !terms || checkingOffer) return
    const ctl = new AbortController()
    pending.current = ctl
    setCheckingOffer(true)
    setError('')
    try {
      const [profile, school] = await Promise.all([
        supabase.from('instructors').select('id,name,area,specialties,licenses,vehicle,base_price_2h,insurance_verified,dual_brake')
          .eq('id',id).eq('active',true).abortSignal(ctl.signal).maybeSingle(),
        supabase.rpc('get_booking_academy',{p_instructor_id:id,p_booking_id:null}).abortSignal(ctl.signal),
      ])
      if (ctl.signal.aborted) return
      if (profile.error || school.error) throw Error()
      if (!profile.data || !canRequest(profile.data) || school.data?.booking_allowed !== true) {
        setAcademyReady(false)
        setError('현재 예약을 받을 수 없습니다. 다른 교관을 선택해주세요.')
        return
      }
      setAcceptedOffer('')
      setChange({previous:instructor.base_price_2h,school:terms.name||'',refund:terms.refund_policy||'',vehicle:instructor.vehicle})
      setInstructor(profile.data as Instructor) // Keep the selected time and pickup across review.
      if (!profile.data.specialties?.includes(purpose)) setPurpose('')
      setTerms(school.data)
    } catch {
      if (!ctl.signal.aborted) setError('변경된 조건을 불러오지 못했습니다. 다시 요청하면 조건을 재확인합니다.')
    } finally {
      if (pending.current === ctl) pending.current = null
      setCheckingOffer(false)
    }
  }

  function bookingReturn() {
    const draft = saveLocation(id, pickup.trim(), searchQuery)
    return '/book?' + new URLSearchParams({ instructor: id, purpose, date, time, draft })
  }
  useBookingReturn(!loggedIn && !loading && instructor?.id === id ? bookingReturn : null)

  async function submit() {
    if (!instructor || !terms || change || locked.current || busy || uncertain || !academyReady || !selected || !purpose) return
    if (!pickup.trim()) { setError('시작 장소를 입력해주세요.'); return }
    if (!isFutureSlot({ lesson_date: date, start_time: time })) { await refreshSlots(true); return }
    locked.current = true
    setSaving(true)
    setError('')
    let navigating = false
    let submitted = false
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser()
      if (authError && authError.name !== 'AuthSessionMissingError' && authError.status !== 401) {
        setError('로그인 상태를 확인할 수 없습니다. 연결을 확인해주세요.')
        return
      }
      if (!user) {
        router.push('/login?next=' + encodeURIComponent(bookingReturn()))
        navigating = true
        return
      }
      const { data: profile, error: profileError } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
      if (profileError || !profile) { setError('사용자 정보를 확인할 수 없습니다.'); return }
      if (profile.role !== 'learner') {
        router.replace(profile.role === 'instructor' ? '/dashboard/instructor' : '/admin/bookings')
        navigating = true
        return
      }
      if (!agreed) {
        setError('예약 정보 제공에 동의해야 학원에 요청을 전달할 수 있습니다.')
        return
      }
      submitted = true
      const result = await supabase.rpc('request_priced_lesson', {
        p_instructor_id: id, p_lesson_type: purpose, p_lesson_date: date, p_start_time: time,
        p_duration_minutes: 120, p_pickup_text: pickup.trim(),
        p_disclosure_version: bookingDisclosureVersion,
        p_expected_amount: instructor.base_price_2h, p_expected_academy: terms, p_expected_vehicle: instructor.vehicle,
      })
      if (result.error) {
        const message = result.error.message || ''
        if (message.includes('OFFER_CHANGED')) {
          await updateOffer()
        } else if (/SLOT_CONFLICT|SLOT_UNAVAILABLE|PAST_DATE|PAST_TIME|INVALID_TIME/.test(message)) {
          await refreshSlots(true)
        } else if (message.includes('DISCLOSURE_REQUIRED') || result.error.code==='PGRST202') {
          setAcceptedOffer('')
          setError('예약 안내가 변경되었습니다. 화면을 새로고침한 뒤 조건을 다시 확인해주세요.')
        } else if (message.includes('LEARNER_CONFLICT')) {
          setError('같은 시간대에 이미 다른 수업을 예약하셨습니다.')
        } else if (message.includes('ACADEMY_UNAVAILABLE')) {
          setError('해당 날짜에 제휴 학원이 예약을 받을 수 없습니다. 다른 일정이나 교관을 선택해주세요.')
        } else if (message.includes('INSTRUCTOR_NOT_BOOKABLE')) {
          setAcademyReady(false)
          setError('현재 예약을 받을 수 없는 교관입니다. 다른 교관을 선택해주세요.')
        } else if (!result.status || result.status >= 500) setUncertain(true)
        else setError('예약 요청이 거절되었습니다. 일정을 다시 확인해주세요.')
        return
      }
      if (!result.data) { setUncertain(true); return }
      clearLocations()
      router.replace('/bookings?created=1')
      navigating = true
    } catch {
      if (submitted) setUncertain(true)
      else setError('연결이 끊겼습니다. 입력한 내용을 확인한 후 다시 시도해주세요.')
    } finally {
      if (!navigating) { locked.current = false; setSaving(false) }
    }
  }

  if (role === 'instructor') return <main className="container section pageTop narrow">
    <section className="panel">
      <h1>교관 계정으로 로그인했습니다</h1>
      <p>새 연수 예약은 소비자 계정에서만 가능합니다. 교관 등록 전에 신청한 수업은 수강 예약에서 확인할 수 있습니다.</p>
      <div className="supportLinks">
        <Link href="/bookings" className="primaryBtn">수강 예약 확인</Link>
        <Link href="/dashboard/instructor" className="ghostBtn">교관센터</Link>
      </div>
    </section>
  </main>
  if (loading) return <Loading/>
  if (!instructor) return <main className="container section pageTop narrow">
    <div className="panel" role="alert">
      <strong>예약을 시작할 수 없습니다.</strong><p>{error}</p>
      {id && <button type="button" className="ghostBtn" onClick={() => setRetry(n => n + 1)}>다시 확인</button>}{' '}
      <Link href="/map" className="primaryBtn">다른 교관 찾기</Link>
    </div>
  </main>

  return <main className="section container pageTop narrow">
    <div className="pageTitle"><span>BOOKING</span><h1>{instructor.name} 교관에게 예약 요청</h1>
      <p>가능한 일정과 시작 장소를 확인해주세요. 모든 시간은 한국시간 기준입니다.</p>
    </div>
    <ol className="reservationSteps" aria-label="예약 진행 단계">
      <li>1 교관 선택</li><li aria-current="step">2 일정 확인·요청</li><li>3 배차·교관 확정</li>
    </ol>
    <div className="contentCard bookingSummary" style={{ marginTop: 22 }}>
      <div className="summaryRow"><span>교관</span><strong>{instructor.name} 교관</strong></div>
      <div className="summaryRow"><span>교육차량</span><strong>{instructor.vehicle}</strong></div>
      <label className="bookingField">교육 목적
        <select aria-label="교육 목적" disabled={busy} value={purpose} onChange={e => setPurpose(e.target.value)}>
          {!purpose && <option value="" disabled>교육 목적을 선택하세요</option>}
          {(instructor.specialties?.length ? instructor.specialties : ['운전 연수']).map(x => <option key={x}>{x}</option>)}
        </select>
        {!purpose && <small className="helper" role="status">교관이 제공하는 연수 중 원하는 교육을 선택해주세요.</small>}
      </label>
      <label className="bookingField"><span><CalendarDays size={16}/>가능 날짜</span>
        <select aria-label="가능 날짜" value={date} disabled={busy || !dates.length} onChange={e => {
          setDate(e.target.value); setTime(''); setError('')
        }}>
          {!date && <option value="">{dates.length ? '날짜 선택' : '등록된 가능 날짜 없음'}</option>}
          {dates.map(x => <option key={x}>{x}</option>)}
        </select>
      </label>
      <label className="bookingField"><span><Clock3 size={16}/>가능 시간</span>
        <select aria-label="가능 시간" value={time} disabled={busy || !times.length} onChange={e => { setTime(e.target.value); setError('') }}>
          {!time && <option value="">{times.length ? '시간 선택' : '가능 시간 없음'}</option>}
          {times.map(x => <option key={x}>{x}</option>)}
        </select>
      </label>
      <label className="bookingField"><span><MapPin size={16}/>시작 장소</span>
        <input aria-label="시작 장소" disabled={busy} value={pickup} onChange={e => { setPickup(e.target.value); setLocationHint('') }} placeholder="예: 서울 강남구 역삼동"/>
      </label>
      {locationHint && <p className="helper" role="status">{locationHint}</p>}
      {!slots.length && <div className="bookingError">현재 공개된 예약 가능 시간이 없습니다. 다른 교관을 찾거나 일정을 다시 확인해주세요.</div>}
      <button type="button" className="ghostBtn" disabled={busy} onClick={() => void refreshSlots()}>
        {refreshing ? '일정 확인 중...' : '가능 시간 새로고침'}
      </button>
      {error && <div role="alert" className="bookingError">{error}</div>}
      <div className="summaryTotal"><span>2시간 예상 금액</span><strong>{instructor.base_price_2h.toLocaleString('ko-KR')}원</strong></div>
      <p className="helper">교육 차량 · {instructor.vehicle}</p>
      {change && terms ? <section className="academyInfo" aria-label="변경된 예약 조건">
        <strong role="alert">수업 조건이 바뀌어 접수하지 않았습니다.</strong>
        <p>기존 · {change.school} · {change.vehicle} · {change.previous.toLocaleString('ko-KR')}원</p>
        <p>변경 · {terms.name} · {instructor.vehicle} · {instructor.base_price_2h.toLocaleString('ko-KR')}원</p>
        <p>{terms.address} · {terms.public_phone}</p>
        {change.refund!==terms.refund_policy && <p className="academyPolicy">기존 환불 기준 · {change.refund}</p>}
        <p className="academyPolicy">현재 환불 기준 · {terms.refund_policy}</p>
        <button type="button" className="ghostBtn" disabled={busy} onClick={()=>setChange(null)}>변경된 조건 확인</button>
      </section> : <AcademyInfo instructorId={id} onReady={setAcademyReady} onTerms={setTerms}/>}
      <BookingGuidance/>
      <div className="reservationRecap" aria-live="polite">
        <strong>요청할 일정을 확인해주세요</strong>
        <span>{date || '날짜 미선택'} · {time || '시간 미선택'} · 2시간</span>
        <span>{pickup.trim() || '시작 장소를 입력해주세요'}</span>
        <small>학원이 차량을 배정한 뒤 담당 교관이 예약을 확정합니다.</small>
        <small>요청 시 차량 한 대를 임시 확보합니다. 응답이 늦어도 자동 취소되지 않습니다.</small>
      </div>
      {loggedIn && terms && !change && <section className="academyInfo" aria-label="예약 정보 제공 안내">
        <strong>{terms.name} · {instructor.name} 교관</strong>
        <p>예약 식별정보, 연수 목적·일시, 희망 장소, 금액과 상태를 일정 확인, 배차, 교육 진행 및 취소·환불 처리에 제공합니다. 상세 장소는 담당 교관이 확인합니다.</p>
        <p>관련 업무와 분쟁 처리 목적 달성 후 파기하며 법령상 보존 의무가 있으면 해당 기간만 보관합니다. 거부해도 검색할 수 있으나 이 예약은 요청할 수 없습니다.</p>
        <label style={{display:'flex',alignItems:'center',gap:10,cursor:'pointer'}}>
          <input type="checkbox" checked={agreed} disabled={busy || uncertain}
            style={{width:20,height:20,margin:0,flexShrink:0}} onChange={e=>setAcceptedOffer(e.target.checked?offerKey:'')}/>
          예약 정보 제공에 동의합니다 (필수)
        </label>
      </section>}
      {uncertain && <div role="alert" className="bookingError">
        접수 결과를 확인하지 못했습니다. 중복 요청을 피하려면 <Link className="textLink" href="/bookings">내 예약에서 접수 여부를 확인해주세요.</Link>
      </div>}
      {!loggedIn && <p className="helper">로그인한 뒤 예약 조건과 정보 제공 동의를 확인해야 요청이 접수됩니다.</p>}
      <button type="button" className="primaryBtn full" onClick={submit}
        disabled={busy || (loggedIn && !agreed) || !!change || !terms || uncertain || !selected || !purpose || !academyReady || !pickup.trim()}>
        <CheckCircle2 size={18}/>{saving ? '예약 가능 여부 최종 확인 중...' : '예약 요청하기'}
      </button>
      <p className="helper">예약 요청만 접수되며 결제는 진행되지 않습니다. 확정 상태는 내 예약에서 확인해주세요.</p>
    </div>
    <LocationLink href={'/instructors/' + id + '?' + new URLSearchParams({
      purpose, ...(selected ? { date, time } : {}),
    }).toString()} scope={id} pickup={pickup} query={searchQuery} className="textLink">← 교관 상세로 돌아가기</LocationLink>
  </main>
}

function KeyedBooking() {
  const params = useSearchParams()
  return <BookContent key={params.toString()}/>
}

export default function BookPage() {
  return <Suspense fallback={<Loading/>}><KeyedBooking/></Suspense>
}
