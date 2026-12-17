'use client'
import { AcademyInfo } from '@/components/academy-info'
import { LocationLink } from '@/components/location-link'
import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { ArrowLeft, CalendarDays, Car, Check, Info, MapPin, ShieldCheck, Star } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { canRequest, formatLessonDay, initialSelection, isFutureSlot, type LessonSlot } from '@/lib/booking-time'
import { readLocation } from '@/lib/location-draft'
import { usePublicSchedule } from '@/lib/use-public-schedule'
import { InterestLink } from '@/components/empty-lessons'

type Instructor={id:string;name:string;area:string;specialties:string[];licenses:string[];vehicle:string;vehicle_year:number|null;transmission:string|null;dual_brake:boolean;insurance_verified:boolean;rating:number|string;reviews:number;lessons:number;intro:string|null;active:boolean;base_price_2h:number}

function DetailContent() {
  const id = useParams().id as string
  const sp = useSearchParams()
  const purpose = sp.get('purpose') || ''
  const [pickup, setPickup] = useState('')
  const [query, setQuery] = useState('')
  const [i, setI] = useState<Instructor | null>(null)
  const { slots, status, retry: retrySchedule } = usePublicSchedule(id)
  const [choice, setSelection] = useState<LessonSlot | null>(null)
  const selection = choice ?? initialSelection(slots, sp.get('date') || '', sp.get('time') || '')
  const [now, setNow] = useState(Date.now)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [academyReady, setAcademyReady] = useState(false)

  useEffect(() => {
    const ctl = new AbortController()
    const { signal } = ctl
    setLoading(true)
    setError('')
    setI(null)
    setSelection(null)
    setAcademyReady(false)
    const saved = readLocation(id, sp.get('draft') || '')
    setPickup(saved?.pickup || sp.get('pickup') || '')
    setQuery(saved?.query || sp.get('q') || '')
    async function loadProfile() {
      const result = await supabase.from('instructors').select('id,name,area,specialties,licenses,vehicle,vehicle_year,transmission,dual_brake,insurance_verified,rating,reviews,lessons,intro,active,base_price_2h')
        .eq('id', id).eq('active', true).abortSignal(signal).maybeSingle()
      if (signal.aborted) return
      if (result.error) throw result.error
      if (!result.data) { setError('해당 교관을 찾을 수 없습니다.'); return }
      setI(result.data as Instructor)
      setNow(Date.now())
    }
    void loadProfile().catch(() => { if (!signal.aborted) setError('잠시 후 다시 시도하거나 다른 교관을 찾아주세요.') })
      .finally(() => { if (!signal.aborted) setLoading(false) })
    return () => ctl.abort()
  }, [id, sp, attempt])

  useEffect(() => {
    if (!slots.length) return
    const tick = () => setNow(Date.now())
    const timer = window.setInterval(tick, 60_000)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', tick)
    }
  }, [slots])

  if (loading) return <main className="container section pageTop"><div className="panel" role="status">교관 정보를 불러오는 중...</div></main>
  if (error || !i || i.id !== id) return <main className="container section pageTop"><div className="panel" role="alert">
    <strong>교관 정보를 불러오지 못했습니다.</strong><p>{error}</p>
    <button className="ghostBtn" type="button" onClick={() => { setAttempt(n => n + 1); retrySchedule() }}>다시 확인</button>{' '}
    <Link href="/map" className="primaryBtn">다른 교관 찾기</Link>
  </div></main>
  const bookable = canRequest(i)
  const future = slots.filter(slot => isFutureSlot(slot, now))
  const days = Array.from(new Set(future.map(slot => slot.lesson_date)))
  const selectedDay = days.includes(selection.lesson_date) ? selection.lesson_date : ''
  const times = future.filter(slot => slot.lesson_date === selectedDay)
  const selected = times.find(slot => slot.start_time === selection.start_time)

  const back = new URLSearchParams()
  if (purpose) back.set('purpose', purpose)
  if (sp.get('available') === '1') back.set('available', '1')
  const filterDate = sp.get('date')
  if (filterDate && /^\d{4}-\d{2}-\d{2}$/.test(filterDate)) back.set('date', filterDate)
  const fromList = sp.get('from') === 'list'
  const backHref = fromList ? '/instructors' : '/map' + (back.size ? '?' + back.toString() : '')
  const bookHref = '/book?' + new URLSearchParams({
    instructor: i.id,
    ...(purpose ? { purpose } : {}),
    ...(selected ? { date: selected.lesson_date, time: selected.start_time } : {}),
    ...(sp.has('draft') && !pickup ? { location: 'required' } : {}),
  }).toString()

  return <main className="section container pageTop">
    <LocationLink href={backHref} scope="map" pickup="" query={query} className="detailBack">
      <ArrowLeft size={16}/>{fromList ? '교관 목록으로' : '검색 결과로'}
    </LocationLink>
    <div className="detailGrid instructorDetail">
      <div className="profileHero detailProfileHero">
        <div className="bigAvatar" aria-hidden="true">{i.name?.charAt(0) || '야'}</div>
        <div>
          <div className="verifiedLabel"><ShieldCheck size={14}/> 등록 교관</div>
          <h1>{i.name} 교관</h1>
          <div className="rating">
            <Star size={16} fill="currentColor"/>{i.reviews > 0 ? Number(i.rating).toFixed(2) : '신규'}
            <span>{i.reviews > 0 ? '후기 ' + i.reviews + '개' : '후기 없음'} · 완료 수업 {(i.lessons ?? 0).toLocaleString('ko-KR')}회</span>
          </div>
          <div className="muted"><MapPin size={15}/>{i.area}</div>
        </div>
      </div>

      <aside className="bookingCard bookingCta" aria-label="연수 일정 선택">
        <div className="price">
          <strong>{i.base_price_2h > 0 ? Number(i.base_price_2h).toLocaleString('ko-KR') + '원' : '요금 확인 중'}</strong>
          <span>기본 2시간</span>
        </div>
        <div className="bookingQuickFacts">
          <div><MapPin size={17}/><span><small>{pickup ? '선택한 연수 지역' : '기본 활동지역'}</small>{pickup || i.area}</span></div>
          {purpose && <div><Car size={17}/><span><small>연수 목적</small>{purpose}</span></div>}
        </div>
        {bookable && status === 'loading' ? <p role="status">공개 일정을 확인하고 있습니다.</p>
        : bookable && status === 'error' ? <div className="scheduleNotice" role="alert">
          <strong>공개 일정을 불러오지 못했습니다.</strong>
          <div><button type="button" className="ghostBtn" onClick={retrySchedule}>일정 다시 확인</button></div>
        </div> : bookable && days.length > 0 ? <>
          <label className="lessonDate">
            <span><CalendarDays size={17}/> 연수 날짜</span>
            <select value={selectedDay} aria-label="연수 날짜" onChange={event => {
              const first = future.find(slot => slot.lesson_date === event.target.value)
              if (first) setSelection(first)
            }}>
              {!selectedDay && <option value="">날짜를 다시 선택하세요</option>}
              {days.map(day => <option key={day} value={day}>{formatLessonDay(day)}</option>)}
            </select>
          </label>
          {selectedDay && <fieldset className="detailTimes">
            <legend>시작 시간</legend>
            <div>{times.map(slot => <button type="button" key={slot.start_time}
              aria-pressed={slot.start_time === selected?.start_time} onClick={() => setSelection(slot)}>
              {slot.start_time}
            </button>)}</div>
          </fieldset>}
          {!selected && <p className="bookingError" role="status">선택했던 일정이 마감되었습니다. 다른 일정을 선택해주세요.</p>}
          {academyReady && selected &&
            <LocationLink className="primaryBtn full bookingPrimary" href={bookHref} scope={i.id} pickup={pickup} query={query}>
              이 교관에게 예약 요청
            </LocationLink>}
          {!academyReady && <a href="#academy-info" className="textLink">수업 제공 학원 정보 확인</a>}
          <small className="centerText">다음 화면에서 일정과 만날 장소를 최종 확인합니다.</small>
        </> : <div className="bookingError">
          <strong>{bookable ? '현재 공개된 예약 가능 시간이 없습니다.' : '현재 예약 준비 중입니다.'}</strong>
          <p>{bookable ? '교관 일정과 학원 차량이 모두 가능한 시간이 열리면 여기서 예약할 수 있습니다.' : '가격·보험·보조브레이크·자격 확인이 완료된 뒤 예약할 수 있습니다.'}</p>
          <div className="scheduleLinks">
            <InterestLink className="textLink" address={pickup || i.area} purpose={purpose}/>
            <LocationLink href={backHref} scope="map" pickup="" query={query} className="textLink">다른 교관 찾기</LocationLink>
            <Link href="/support#schedule" className="textLink">일정 문의</Link>
          </div>
        </div>}
      </aside>

      <div className="instructorFacts">
        <div className="contentCard">
          <h3>이 교관의 연수 분야</h3>
          <div className="chips detailChips">{i.specialties?.map(item => <span key={item}>{item}</span>)}</div>
          <p>{i.intro && i.intro.trim().length >= 10 ? i.intro : '교관 소개를 준비 중입니다.'}</p>
        </div>
        <div id="academy-info"><AcademyInfo instructorId={i.id} onReady={setAcademyReady}/></div>
        <div className="contentCard">
          <h3>자격 및 신뢰 정보</h3>
          <div className="checkList">{i.licenses?.map(item => <div key={item}>
            <Check size={17}/><span>{item} <small>· 교관 등록 정보</small></span>
          </div>)}</div>
          <div className="vehicleTrustGrid">
            <div><strong>보험 확인</strong><span>{i.insurance_verified ? '확인 완료' : '아직 확인되지 않음'}</span></div>
            <div><strong>보조브레이크</strong><span>{i.dual_brake ? '장착 등록' : '미등록'}</span></div>
          </div>
          <div className="infoNotice"><Info size={15}/>자격 종별과 보조브레이크는 교관이 등록한 정보입니다. 예약 전에 차량과 보험의 확인 상태를 살펴보세요.</div>
        </div>
        <div className="contentCard">
          <h3>교육 차량</h3>
          <div className="vehicleDetail">
            <Car size={32} aria-hidden="true"/>
            <div><strong>{i.vehicle || '차량 정보 미등록'}</strong>
              <span>{i.vehicle_year ? i.vehicle_year + '년식' : '연식 미등록'} · {i.transmission || '변속기 미등록'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </main>
}

export default function DetailPage() {
  return <Suspense fallback={<main className="container section pageTop"><div className="panel">교관 정보를 불러오는 중...</div></main>}>
    <DetailContent/>
  </Suspense>
}
