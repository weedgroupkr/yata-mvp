'use client'

import Script from 'next/script'
import Link from 'next/link'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { EmptyLessons, InterestLink } from '@/components/empty-lessons'
import { useRouter, useSearchParams } from 'next/navigation'
import { LocateFixed, MapPin, Search, ShieldCheck } from 'lucide-react'
import { LocationLink } from '@/components/location-link'
import { DirectoryLink } from '@/components/directory-link'
import { supabase } from '@/lib/supabase'
import { lessonTypes, matchingSpecialties } from '@/lib/data'
import { canRequest, isFutureSlot, formatLessonDay } from '@/lib/booking-time'
import { fetchRegions, readPages } from '@/lib/catalog'
import { usePublicSchedule } from '@/lib/use-public-schedule'
import { forgetLocation, readLocation, saveLocation } from '@/lib/location-draft'
import { matchesServiceRegion } from '@/lib/regions'

declare global{interface Window{kakao:any}}
type Instructor={id:string;name:string;area:string;specialties:string[];vehicle:string;rating:number|string;reviews:number;lessons:number;base_price_2h:number;insurance_verified:boolean;dual_brake:boolean;licenses:string[]}
type Availability={instructor_id:string;lesson_date:string;start_time:string}
type ServiceRegion={instructor_id:string;region_name:string}
type Place={address:string;lat:number;lng:number}
type MapState='waiting'|'loading'|'ready'|'error'
const KAKAO_KEY=process.env.NEXT_PUBLIC_KAKAO_JS_KEY,DEFAULT_CENTER={lat:37.4979,lng:127.0276};

function MapContent() {
  const params = useSearchParams()
  const router = useRouter()
  const draft = params.get('draft') || ''
  const initialQ = params.get('q') || ''
  const initialPurpose = params.get('purpose') || ''
  const mapNode = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const version = useRef(0)
  const timeout = useRef<number | undefined>(undefined)
  const [sdkReady, setSdkReady] = useState(false)
  const [mapState, setMapState] = useState<MapState>(KAKAO_KEY ? 'loading' : 'waiting')
  const [dataLoading, setDataLoading] = useState(true)
  const [dataError, setDataError] = useState('')
  const [retry, setRetry] = useState(0)
  const [instructors, setInstructors] = useState<Instructor[]>([])
  const scheduleTarget = useMemo(() => instructors.some(canRequest) ? undefined : null, [instructors])
  const { slots: availability, status, retry: retrySchedule } = usePublicSchedule(scheduleTarget)
  const [regions, setRegions] = useState<ServiceRegion[]>([])
  const [query, setQuery] = useState(initialQ)
  const typed = useRef(false)
  const [purpose, setPurpose] = useState(initialPurpose)
  const [place, setPlace] = useState<Place | null>(null)
  const [searching, setSearching] = useState(false)
  const [searchFailed, setSearchFailed] = useState(Boolean(draft || initialQ))
  const [applied, setApplied] = useState('')
  const [message, setMessage] = useState('주소나 동네를 검색하면 해당 지역에서 활동하는 교관을 확인할 수 있습니다.')
  const [onlyAvailable, setOnlyAvailable] = useState(params.get('available') === '1')
  const requestedDay = params.get('date') || ''
  const [selectedDay, setSelectedDay] = useState(/^\d{4}-\d{2}-\d{2}$/.test(requestedDay) &&
    Number.isFinite(Date.parse(requestedDay)) ? requestedDay : '')
  const [now, setNow] = useState(Date.now)
  const local = mapState === 'error' || mapState === 'waiting'

  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    setDataError('')
    setDataLoading(true)
    setInstructors([])
    setRegions([])
    const deadline = window.setTimeout(() => {
      controller.abort()
      setDataError('교관 정보 확인이 지연되고 있습니다. 다시 시도해주세요.')
      setDataLoading(false)
    }, 15_000)
    async function load() {
      const people = await readPages<Instructor>((from, to) => supabase.from('instructors')
        .select('id,name,area,specialties,vehicle,rating,reviews,lessons,base_price_2h,insurance_verified,dual_brake,licenses')
        .eq('active', true).order('rating', { ascending: false }).order('id')
        .range(from, to).abortSignal(signal), signal)
      if (signal.aborted) return
      // Start times and coverage in parallel, and skip both for an empty catalog.
      setInstructors(people)
      if (!people.length) return
      const coverage = await fetchRegions(signal, people.length <= 40 ? people.map(i => i.id) : undefined)
      if (!signal.aborted) { setRegions(coverage); setNow(Date.now()) }
    }
    void load().catch(() => {
      if (!signal.aborted) setDataError('교관 정보를 불러오지 못했습니다. 연결을 확인하고 다시 시도해주세요.')
    }).finally(() => {
      window.clearTimeout(deadline)
      if (!signal.aborted) setDataLoading(false)
    })
    return () => { window.clearTimeout(deadline); controller.abort() }
  }, [retry])

  useEffect(() => {
    const tick = () => setNow(Date.now())
    const timer = window.setInterval(tick, 60_000)
    window.addEventListener('focus', tick)
    return () => {
      window.removeEventListener('focus', tick)
      window.clearInterval(timer); window.clearTimeout(timeout.current); version.current++
    }
  }, [])

  useEffect(() => {
    if (mapState !== 'loading') return
    let disposed = false
    const timer = window.setTimeout(() => setMapState('error'), 9000)
    if (sdkReady && mapNode.current) {
      const maps = window.kakao?.maps
      try {
        maps.load(() => {
          if (disposed || !mapNode.current) return
          try {
            if (!maps.services) throw new Error('services missing')
            mapRef.current = new maps.Map(mapNode.current, {
              center: new maps.LatLng(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng), level: 6,
            })
            setMapState('ready')
          } catch { setMapState('error') }
        })
      } catch { setMapState('error') }
    }
    return () => { disposed = true; window.clearTimeout(timer) }
  }, [sdkReady, mapState])

  useEffect(() => {
    if (mapState !== 'ready' || !mapRef.current || !place) return
    const maps = window.kakao.maps
    const point = new maps.LatLng(place.lat, place.lng)
    const marker = new maps.Marker({ position: point })
    marker.setMap(mapRef.current)
    mapRef.current.relayout()
    mapRef.current.setCenter(point)
    mapRef.current.setLevel(5)
    return () => marker.setMap(null)
  }, [place, mapState])

  const byInstructor = useMemo(() => {
    const index = new Map<string, Availability[]>()
    for (const slot of availability) {
      if (!isFutureSlot(slot, now)) continue
      const slots = index.get(slot.instructor_id) || []
      slots.push(slot)
      index.set(slot.instructor_id, slots)
    }
    return index
  }, [availability, now])

  const inArea = useMemo(() => {
    if (searchFailed || searching || dataError || dataLoading) return []
    const address = place?.address || applied
    const ids = address ? new Set(regions.filter(r => matchesServiceRegion(address, r.region_name) ||
      matchesServiceRegion(r.region_name, address)).map(r => r.instructor_id)) : null
    const open = (i: Instructor) => canRequest(i) && byInstructor.has(i.id)
    return instructors.filter(i => (!ids || ids.has(i.id)) &&
      (!purpose || matchingSpecialties(i.specialties, purpose).length > 0))
      .sort((a, b) => Number(open(b)) - Number(open(a)) ||
        (byInstructor.get(b.id)?.length ?? 0) - (byInstructor.get(a.id)?.length ?? 0))
  }, [searchFailed, searching, dataError, dataLoading, place, applied, regions, instructors, purpose, byInstructor])

  const scheduled = useMemo(() => inArea.filter(i => canRequest(i) && byInstructor.has(i.id)), [inArea, byInstructor])
  const days = useMemo(() => {
    const dates = new Set<string>()
    for (const person of scheduled) {
      for (const slot of byInstructor.get(person.id) ?? []) dates.add(slot.lesson_date)
    }
    return Array.from(dates).sort()
  }, [scheduled, byInstructor])
  const daySlots = (id: string) => {
    const slots = byInstructor.get(id) || []
    return selectedDay ? slots.filter(slot => slot.lesson_date === selectedDay) : slots
  }
  const matched = selectedDay ? scheduled.filter(person => daySlots(person.id).length)
    : onlyAvailable ? scheduled : inArea
  const noTimes = inArea.length > 0 && !inArea.some(i => byInstructor.has(i.id))
  const missingDay = Boolean(selectedDay && !days.includes(selectedDay))
  const waitingForFilter = !!inArea.length && (onlyAvailable || !!selectedDay) && status !== 'ready'
  const address = place?.address || applied

  function detailHref(id: string) {
    const filters = new URLSearchParams()
    if (purpose) filters.set('purpose', purpose)
    if (selectedDay) filters.set('date', selectedDay)
    if (onlyAvailable) filters.set('available', '1')
    return '/instructors/' + id + (filters.size ? '?' + filters.toString() : '')
  }

  function runSearch(keyword: string) {
    const current = ++version.current
    window.clearTimeout(timeout.current)
    setSearching(false)
    setPlace(null)
    setSearchFailed(false)
    setApplied(keyword)
    if (!keyword) { setMessage('전체 활동지역의 교관을 표시합니다.'); return }
    function useText() {
      if (version.current !== current) return
      window.clearTimeout(timeout.current)
      version.current++
      setSearching(false)
      setMessage('등록된 활동지역에서 ‘' + keyword + '’을 검색했습니다. 시·군·구 또는 동 이름으로 찾아보세요.')
    }
    if (mapState !== 'ready' || !window.kakao?.maps?.services) { useText(); return }
    setSearching(true)
    setMessage('지역을 찾고 있습니다...')
    timeout.current = window.setTimeout(useText, 8000)
    const services = window.kakao.maps.services
    function finish(item: any) {
      if (version.current !== current) return
      const lat = Number(item.y), lng = Number(item.x)
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) { useText(); return }
      const address = item.address_name || item.road_address_name || item.place_name || keyword
      window.clearTimeout(timeout.current)
      version.current++
      setPlace({ address, lat, lng })
      setMessage(address + '에서 활동 가능한 교관을 표시합니다.')
      setSearching(false)
    }
    try {
      new services.Geocoder().addressSearch(keyword, (rows: any[], status: string) => {
        if (current !== version.current) return
        if (status === services.Status.OK && rows?.[0]) { finish(rows[0]); return }
        try {
          new services.Places().keywordSearch(keyword, (items: any[], result: string) => {
            if (current !== version.current) return
            if (result === services.Status.OK && items?.[0]) { finish(items[0]); return }
            if (result !== 'ZERO_RESULT') { useText(); return }
            window.clearTimeout(timeout.current)
            version.current++
            setSearching(false)
            setSearchFailed(true)
            setMessage('검색 결과가 없습니다. 도로명 주소나 동 이름으로 다시 검색해 주세요.')
          })
        } catch { useText() }
      })
    } catch { useText() }
  }

  useEffect(() => {
    if (mapState === 'loading') return
    if (typed.current) return
    const saved = readLocation('map-return', window.history.state?.yataMapDraft)
    const keyword = saved ? saved.query : readLocation('map', draft)?.query || initialQ
    if (saved) setPurpose(saved.purpose || '')
    if (!saved && draft && !keyword) {
      setSearchFailed(true)
      setMessage('이전에 입력한 지역이 만료되었습니다. 지역을 다시 검색해주세요.')
      return
    }
    setQuery(keyword)
    runSearch(keyword.trim())
  }, [mapState, initialQ, initialPurpose, draft])

  // Associate the filters with this history entry only. Neither the address nor
  // the search text goes into the URL or the district-only interest request.
  function rememberSearch() {
    const state = window.history.state
    forgetLocation(state?.yataMapDraft)
    const id = saveLocation('map-return', '', applied, purpose)
    window.history.replaceState({ ...state, yataMapDraft: id }, '')
  }

  function resetSearch() {
    typed.current = true
    const { yataMapDraft, ...state } = window.history.state || {}
    forgetLocation(yataMapDraft)
    window.history.replaceState(state, '')
    forgetLocation(draft)
    setQuery('')
    setPurpose('')
    setSelectedDay('')
    setOnlyAvailable(false)
    runSearch('')
    if (params.size) router.replace('/map', { scroll: false })
  }

  function editQuery(value: string) {
    typed.current = true
    setQuery(value)
    // Hide previous matches immediately so a changed input cannot book the old pickup.
    version.current++
    window.clearTimeout(timeout.current)
    setSearching(false)
    setPlace(null)
    setSearchFailed(true)
    setMessage(value.trim() ? '지역 검색을 눌러 변경한 지역의 교관을 확인하세요.' : '지역 검색을 누르면 모든 지역의 교관이 보입니다.')
  }

  return <main className="container section pageTop">
    {KAKAO_KEY && <Script id="kakao-maps-sdk"
      src={'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + KAKAO_KEY + '&autoload=false&libraries=services'}
      strategy="afterInteractive" onReady={() => setSdkReady(true)} onError={() => setMapState('error')}/>}
    <div className="pageTitle mapTitle"><h1>내 주변 교관 찾기</h1>
      <DirectoryLink address={address || query} purpose={purpose} className="catalogMapLink">목록으로 보기</DirectoryLink>
    </div>
    <form className="yataMapSearch" onSubmit={e => { e.preventDefault(); runSearch(query.trim()) }}>
      <Search size={19}/>
      <input type="search" autoComplete="off" enterKeyHint="search" value={query} onChange={e => editQuery(e.target.value)} placeholder={local ? '강남구, 분당구, 백현동' : '강남역, 판교역, 역삼동'} aria-label="연수 지역 검색"/>
      <select value={purpose} onChange={e => setPurpose(e.target.value)} aria-label="연수 목적">
        <option value="">전체 연수</option>
        {Array.from(new Set([...lessonTypes.map(([title]) => title), ...instructors.flatMap(i => i.specialties || [])])).map(title =>
          <option key={title} value={title}>{title}</option>)}
      </select>
      <button type="submit" className="primaryBtn" disabled={mapState === 'loading' || searching}>{searching ? '검색 중' : '지역 검색'}</button>
    </form>
    {local && <div role="status" className="mapFallback">지도를 불러오지 못했습니다. 시·군·구 또는 동 이름으로 검색할 수 있어요.</div>}
    <div className="regionSuggestions" aria-label="빠른 지역 검색">
      <span>지역 바로 찾기</span>
      {['강남구', '분당구', local ? '백현동' : '판교역'].map(region => <button key={region} type="button" disabled={mapState === 'loading'}
        onClick={() => { setQuery(region); runSearch(region) }}>{region}</button>)}
      {!local && <a className="mobileResultsJump" href="#instructor-results">교관 목록 보기 ↓</a>}
    </div>
    <div className={'yataMapLayout' + (local ? ' listOnly' : '')}>
      <section className="yataMapResults" id="instructor-results" aria-label="교관 검색 결과">
        <div className="marketMeta">
          <div><strong>{dataLoading || searching ? '확인 중' : dataError ? '조회 오류' : searchFailed ? '지역 검색 안내' :
            waitingForFilter ? (status === 'loading' ? '일정 확인 중' : '일정 확인 필요') : matched.length + '명의 교관'}</strong></div>
          <span><ShieldCheck size={15}/>활동지역 기준</span>
        </div>
        {(instructors.length > 0 || onlyAvailable || selectedDay) && <div className="scheduleTools">
          <label className="scheduleFilter">
            <input type="checkbox" checked={onlyAvailable || !!selectedDay} onChange={event => {
              setOnlyAvailable(event.target.checked)
              if (!event.target.checked) setSelectedDay('')
            }}/> 일정 있는 교관만
          </label>
          {(days.length > 0 || selectedDay) && <label className="scheduleDay">
            <select aria-label="연수 날짜 필터" value={selectedDay} onChange={e => setSelectedDay(e.target.value)}>
              <option value="">날짜 전체</option>
              {missingDay && <option value={selectedDay}>{formatLessonDay(selectedDay)}</option>}
              {days.map(day => <option key={day} value={day}>{formatLessonDay(day)}</option>)}
            </select>
          </label>}
        </div>}
        {(instructors.length > 0 || searchFailed || searching || applied) &&
          <p className="yataMapMessage" role="status"><LocateFixed size={15}/>{message}</p>}
        {inArea.length > 0 && status === 'error' && (
          <section className="scheduleNotice" role="alert">
            <strong>공개 일정을 불러오지 못했습니다.</strong>
            <p>{waitingForFilter ? '일정 필터를 해제하면 지역과 목적에 맞는 교관을 볼 수 있습니다.' : '교관 정보와 요금은 확인할 수 있습니다.'}</p>
            <div>
              <button className="ghostBtn" type="button" onClick={retrySchedule}>일정 다시 확인</button>
              {waitingForFilter && <button className="ghostBtn" type="button" onClick={() => {
                setOnlyAvailable(false); setSelectedDay('')
              }}>일정 필터 해제</button>}
            </div>
          </section>
        )}
        {inArea.length > 0 && status === 'ready' && missingDay && (
          <section className="scheduleNotice" aria-label="선택한 날짜 안내">
            <strong role="status">{formatLessonDay(selectedDay)}에 공개된 일정이 없습니다.</strong>
            <div>
              <button className="ghostBtn" type="button" onClick={() => setSelectedDay('')}>날짜 필터 해제</button>
              <InterestLink className="ghostBtn" address={address} purpose={purpose} onInterest={rememberSearch}/>
              <Link className="ghostBtn" href="/support#schedule">일정 문의</Link>
            </div>
          </section>
        )}
        {inArea.length > 0 && status === 'ready' && !selectedDay && !scheduled.length && (
          <section className="scheduleNotice" aria-label="공개 일정 안내">
            <strong role="status">{noTimes ? '아직 공개된 연수 일정이 없습니다.' : '지금 신청할 수 있는 일정이 없습니다.'}</strong>
            <p>검색 조건에 맞는 교관은 {inArea.length}명입니다. {onlyAvailable
              ? '일정 필터만 해제하면 지역과 연수 목적을 유지한 채 교관을 볼 수 있습니다.'
              : '아래에서 교관 정보를 먼저 확인할 수 있습니다.'}</p>
            <div>
              {onlyAvailable && <button type="button" className="ghostBtn" onClick={() => setOnlyAvailable(false)}>일정 필터 해제</button>}
              <button type="button" className="ghostBtn" onClick={retrySchedule}>일정 다시 확인</button>
              <InterestLink className="ghostBtn" address={address} purpose={purpose} onInterest={rememberSearch}/>
              <Link className="ghostBtn" href="/support#schedule">일정 문의</Link>
            </div>
          </section>
        )}
        <div className="yataMapCards">
          {dataError && <div role="alert" className="bookingError">{dataError}{' '}
            <button type="button" className="ghostBtn" onClick={() => setRetry(n => n + 1)}>다시 불러오기</button></div>}
          {matched.map(i => {
            const slots = daySlots(i.id)
            const next = slots[0]
            const topics = i.specialties ?? []
            const relevant = matchingSpecialties(topics, purpose)
            const preview = [...relevant, ...topics.filter(item => !relevant.includes(item))].slice(0, 3)
            return <LocationLink href={detailHref(i.id)} className="yataMapCard" key={i.id}
              scope={i.id} pickup={place?.address || applied} query={applied}>
              <div><strong>{i.name} 교관</strong><span>{i.area}</span>
                <small>{preview.join(' · ') || '운전 연수'}{topics.length > preview.length && ' 외 ' + (topics.length - preview.length) + '개'}</small>
                <small>{i.vehicle || '차량 미등록'}</small>
                <small>{status === 'loading' ? '일정 확인 중' : status === 'error' ? '일정 확인 필요' :
                  next ? '첫 일정 ' + formatLessonDay(next.lesson_date) + ' ' + next.start_time + ' · ' + slots.length + '개' : '공개 일정 없음'}</small>
              </div>
              <div className="yataMapPrice"><small>기본 2시간</small><b>{i.base_price_2h > 0 ? Number(i.base_price_2h).toLocaleString('ko-KR') + '원' : '요금 확인 중'}</b>
                <span>{!canRequest(i) ? '예약 준비 중' : status !== 'ready' ? '상세 보기' : next ? '일정 확인' : '일정 준비 중'}</span></div>
            </LocationLink>
          })}
          {!dataLoading && !dataError && !searching && !searchFailed && inArea.length === 0 &&
            <EmptyLessons map onInterest={rememberSearch} filtered={instructors.length > 0} address={address} purpose={purpose}
              reset={query || purpose || draft || onlyAvailable || selectedDay ? resetSearch : undefined}/>}
        </div>
      </section>
      {!local && <section className="yataMapCanvasWrap">
        <div ref={mapNode} className="yataKakaoMap" aria-label="Kakao 지도"/>
        {mapState === 'loading' && <div className="yataMapLoading">Kakao 지도를 불러오고 있습니다...</div>}
        {place && <div className="yataMapSelected"><MapPin size={15}/><span>{place.address}</span></div>}
      </section>}
    </div>
  </main>
}

function MapKey() {
  const params = useSearchParams()
  return <MapContent key={params.toString()}/>
}

export default function MapPage() {
  return ( <Suspense fallback={<main className="container section pageTop"><div className="panel">지도 검색을 준비하는 중...</div></main>}><MapKey/></Suspense>)
}
