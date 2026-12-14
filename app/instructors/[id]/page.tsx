'use client'
import { AcademyInfo } from '@/components/academy-info'
import { LocationLink } from '@/components/location-link'
import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { ArrowLeft, CalendarDays, Car, Check, Clock3, Info, MapPin, ShieldCheck, Star } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { canRequest, type LessonSlot } from '@/lib/booking-time'
import { readLocation } from '@/lib/location-draft'
import { fetchSlots } from '@/lib/catalog'

type Instructor={id:string;name:string;area:string;specialties:string[];licenses:string[];vehicle:string;vehicle_year:number|null;transmission:string|null;dual_brake:boolean;insurance_verified:boolean;rating:number|string;reviews:number;lessons:number;intro:string|null;active:boolean;base_price_2h:number}

function DetailContent() {
  const id = useParams().id as string
  const sp = useSearchParams()
  const purpose = sp.get('purpose') || ''
  const [pickup, setPickup] = useState('')
  const [query, setQuery] = useState('')
  const [i, setI] = useState<Instructor | null>(null)
  const [slots, setSlots] = useState<LessonSlot[]>([])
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
    setAcademyReady(false)
    const saved = readLocation(id, sp.get('draft') || '')
    setPickup(saved?.pickup || sp.get('pickup') || '')
    setQuery(saved?.query || sp.get('q') || '')
    void Promise.all([
      supabase.from('instructors').select('id,name,area,specialties,licenses,vehicle,vehicle_year,transmission,dual_brake,insurance_verified,rating,reviews,lessons,intro,active,base_price_2h')
        .eq('id', id).eq('active', true).abortSignal(signal).maybeSingle(),
      fetchSlots(signal, id),
    ]).then(([result, available]) => {
      if (signal.aborted) return
      if (result.error) throw result.error
      if (!result.data) { setError('해당 교관을 찾을 수 없습니다.'); return }
      setI(result.data as Instructor)
      setSlots(available)
    }).catch(() => { if (!signal.aborted) setError('잠시 후 다시 시도하거나 다른 교관을 찾아주세요.') })
      .finally(() => { if (!signal.aborted) setLoading(false) })
    return () => ctl.abort()
  }, [id, sp, attempt])

  if (loading) return <main className="container section pageTop"><div className="panel" role="status">교관 정보를 불러오는 중...</div></main>
  if (error || !i || i.id !== id) return <main className="container section pageTop"><div className="panel" role="alert">
    <strong>교관 정보를 불러오지 못했습니다.</strong><p>{error}</p>
    <button className="ghostBtn" type="button" onClick={() => setAttempt(n => n + 1)}>다시 확인</button>{' '}
    <Link href="/map" className="primaryBtn">다른 교관 찾기</Link>
  </div></main>
  const hasReviews = i.reviews > 0, bookable = canRequest(i), firstSlot = slots[0]
  const backHref = purpose ? '/map?purpose=' + encodeURIComponent(purpose) : '/map'
  const bookHref = '/book?' + new URLSearchParams({
    instructor: i.id,
    ...(purpose ? { purpose } : {}),
    ...(firstSlot ? { date: firstSlot.lesson_date, time: firstSlot.start_time } : {}),
    ...(sp.has('draft') && !pickup ? { location: 'required' } : {}),
  }).toString()
  return <section className="section container pageTop"><LocationLink href={backHref} scope="map" pickup="" query={query} className="detailBack"><ArrowLeft size={16}/> 검색 결과로</LocationLink><div className="detailGrid"><div><div className="profileHero detailProfileHero"><div className="bigAvatar">{i.name?.charAt(0)||'야'}</div><div><div className="verifiedLabel"><ShieldCheck size={14}/> 등록 교관</div><h1>{i.name} 교관</h1><div className="rating"><Star size={16} fill="currentColor"/>{hasReviews?Number(i.rating).toFixed(2):'신규'}<span>{hasReviews?`후기 ${i.reviews}개 · 완료 수업 ${i.lessons.toLocaleString()}회`:`후기 없음 · 완료 수업 ${i.lessons.toLocaleString()}회`}</span></div><div className="muted"><MapPin size={15}/>{i.area}</div></div></div>{pickup&&<div className="contentCard"><h3>선택한 연수 지역</h3><p><MapPin size={15}/> {pickup}</p><small>지도에서 검색한 장소를 예약 단계까지 유지합니다.</small>{purpose&&<p><strong>연수 목적</strong> · {purpose}</p>}</div>}<div className="contentCard"><h3>이 교관의 연수 분야</h3><div className="chips detailChips">{i.specialties?.map(x=><span key={x}>{x}</span>)}</div><p>{i.intro&&i.intro.trim().length>=10?i.intro:'교관 소개를 준비 중입니다. 예약 전 연수 목적과 원하는 교육 내용을 전달해 주세요.'}</p></div><AcademyInfo instructorId={i.id} onReady={setAcademyReady}/><div className="contentCard"><h3>자격 및 신뢰 정보</h3><div className="checkList">{i.licenses?.map(x=><div key={x}><Check size={17}/><span>{x} <small>· 교관 등록 정보</small></span></div>)}</div><div className="trustNotice"><ShieldCheck size={18}/><div><strong>확인 상태</strong><span>자격 종별은 등록 정보입니다. 아래 항목은 시스템에 저장된 현재 확인 상태를 그대로 표시합니다.</span></div></div><div className="vehicleTrustGrid"><div><strong>보험 확인</strong><span>{i.insurance_verified?'확인 완료':'아직 확인되지 않음'}</span></div><div><strong>보조브레이크</strong><span>{i.dual_brake?'장착 등록':'미등록'}</span></div></div></div><div className="contentCard"><h3>교육 차량</h3><div className="vehicleDetail"><div>🚘</div><div><strong>{i.vehicle}</strong><span>{i.vehicle_year?`${i.vehicle_year}년식`:'연식 미등록'} · {i.transmission||'변속기 미등록'}</span><small><Car size={14}/>교관 등록 교육 차량</small></div></div><div className="vehicleTrustGrid"><div><strong>차량 정보</strong><span>{i.vehicle_year?`${i.vehicle_year}년식`: '연식 미등록'} · {i.transmission||'변속기 미등록'}</span></div><div><strong>활동 지역</strong><span>{i.area}</span></div></div><div className="infoNotice"><Info size={15}/>확인 완료가 아닌 항목은 YA TA가 확인을 완료했다는 의미가 아닙니다. 예약 전 필요한 차량·보험 정보를 확인해 주세요.</div></div></div><aside className="bookingCard bookingCta"><span className="bookingEyebrow">2시간 연수</span><div className="price"><strong>{Number(i.base_price_2h).toLocaleString('ko-KR')}원</strong><span>/ 기본 2시간</span></div><div className="bookingQuickFacts"><div><CalendarDays size={17}/><span><small>날짜</small>예약 화면에서 선택</span></div><div><Clock3 size={17}/><span><small>가장 빠른 가능 시간</small>{firstSlot?`${firstSlot.lesson_date} ${firstSlot.start_time}`:'현재 공개된 가능 시간 없음'}</span></div><div><MapPin size={17}/><span><small>{pickup?'선택한 시작 지역':'기본 활동지역'}</small>{pickup||i.area}</span></div></div>{bookable&&slots.length>0?academyReady?<LocationLink className="primaryBtn full bookingPrimary" href={bookHref} scope={i.id} pickup={pickup}>이 교관에게 예약 요청</LocationLink>:<p className="bookingError">수업 제공 학원 정보를 확인한 후 예약할 수 있습니다.</p>:bookable?<div className="bookingError"><strong>현재 공개된 예약 가능 시간이 없습니다.</strong><p>교관이 일정을 등록하면 이 화면에서 예약할 수 있습니다.</p><Link href="/map" className="textLink">다른 교관 찾기</Link></div>:<div className="bookingError"><strong>현재 예약 준비 중입니다.</strong><p>가격·보험·보조브레이크·자격 확인이 완료된 뒤 예약할 수 있습니다.</p><Link href="/map" className="textLink">다른 교관 찾기</Link></div>}<small className="centerText">교육 목적 · 날짜 · 시간 · 시작 장소를 다음 단계에서 최종 확인합니다.</small></aside></div></section>}

export default function DetailPage(){return <Suspense fallback={<main className="container section pageTop"><div className="panel">교관 정보를 불러오는 중...</div></main>}><DetailContent/></Suspense>}

