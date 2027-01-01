'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { sitePath } from '@/lib/site-path'
import { EmptyLessons } from '@/components/empty-lessons'
import { LocationLink } from '@/components/location-link'
import { MapPin, Search, SlidersHorizontal } from 'lucide-react'
import { InstructorResults } from './compare'
import styles from './compare.module.css'
import { useInstructorCards, type InstructorSummary } from '@/lib/use-instructor-cards'
import { canRequest } from '@/lib/booking-time'
import { directoryRegion, matchesServiceRegion } from '@/lib/regions'
import { interestTopic, matchingSpecialties } from '@/lib/data'
import { forgetLocation, readLocation } from '@/lib/location-draft'

function Directory({ draft }: { draft: string }) {
  const { instructors, loading, error, retry, retrySchedule, schedules } = useInstructorCards('all')
  const [query, setQuery] = useState('')
  const [specialty, setSpecialty] = useState('전체')
  const [scheduled, setScheduled] = useState(false)
  const [sort, setSort] = useState('rating')
  const [restoredTopic, setRestoredTopic] = useState('')
  const [expired, setExpired] = useState(false)

  useEffect(() => {
    if (!draft) return
    const saved = readLocation('directory', draft)
    if (!saved) { setExpired(true); return }
    const topic = interestTopic(saved.purpose)
    setQuery(directoryRegion(saved.query))
    setSpecialty(topic || '전체')
    setRestoredTopic(topic)
  }, [draft])

  function reset() {
    if (draft) {
      forgetLocation(draft)
      window.history.replaceState(null, '', sitePath('/instructors'))
    }
    setQuery('')
    setSpecialty('전체')
    setScheduled(false)
    setExpired(false)
    setRestoredTopic('')
  }

  const specialties = useMemo(() => {
    const values = instructors.flatMap((item) => item.specialties ?? [])
    return ['전체', ...Array.from(new Set([restoredTopic, ...values].filter(Boolean)))]
  }, [instructors, restoredTopic])

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    const matches = instructors.filter((item) => {
      if (scheduled && schedules.status === 'ready' && (!canRequest(item) || !schedules.next.has(item.id))) return false
      const matchesSpecialty = specialty === '전체' || item.specialties?.includes(specialty) ||
        (specialty === restoredTopic && matchingSpecialties(item.specialties, specialty).length > 0)
      const haystack = [item.name, item.area, item.vehicle, item.intro, ...(item.specialties ?? []), ...(item.licenses ?? [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return matchesSpecialty && (!keyword || haystack.includes(keyword) ||
        (item.area || '').split(/[,·/;\n]+/).some(region => matchesServiceRegion(keyword, region.trim()) || matchesServiceRegion(region.trim(), keyword)))
    })
    if (sort === 'price') {
      const cost = (item: InstructorSummary) => item.base_price_2h > 0 ? Number(item.base_price_2h) : Infinity
      return matches.sort((a, b) => cost(a) - cost(b))
    }
    if (sort === 'schedule') {
      const first = (item: InstructorSummary) => {
        const slot = canRequest(item) && schedules.next.get(item.id)
        return slot ? slot.lesson_date + slot.start_time : '9999-12-3123:59'
      }
      return matches.sort((a, b) => first(a).localeCompare(first(b)))
    }
    return matches
  }, [instructors, query, specialty, restoredTopic, sort, schedules.next, schedules.status, scheduled])

  if (loading) return <main className="container section pageTop"><div className="panel">교관 정보를 불러오는 중...</div></main>
  if (error) return <main className="container section pageTop"><div className="panel"><strong>교관 조회 오류</strong><p role="alert">{error}</p><button className="ghostBtn" type="button" onClick={retry}>다시 찾기</button></div></main>

  return (
    <main className="container section pageTop">
      <div className="pageTitle">
        <h1>교관 둘러보기</h1>
        <LocationLink href={interestTopic(specialty) ? '/map?purpose=' + encodeURIComponent(specialty) : '/map'}
          scope="map" pickup="" query={directoryRegion(query)} className="catalogMapLink">
          <MapPin size={17} aria-hidden="true"/>지도에서 교관 찾기
        </LocationLink>
      </div>

      {expired && <p role="status">검색 조건이 만료됐습니다. 지역과 교육 분야를 다시 선택해주세요.</p>}
      {(instructors.length > 0 || query || specialty !== '전체' || expired) && <section className="marketSearch" aria-label="교관 검색">
        <div className="marketSearchInput">
          <Search size={19}/>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="지역, 교관명, 차량, 교육 분야 검색" aria-label="교관 검색어" />
        </div>
        {specialties.length > 1 && <div className="marketFilterTitle"><SlidersHorizontal size={16}/> 교육 분야</div>}
        {specialties.length > 1 && <div className="filterChips">
          {specialties.map((item) => (
            <button key={item} type="button" aria-pressed={specialty === item} className={specialty === item ? 'active' : ''} onClick={() => setSpecialty(item)}>{item}</button>
          ))}
        </div>}
        {!!instructors.length && <label className={styles.filter}>
          <input type="checkbox" checked={scheduled && schedules.status==='ready'}
            disabled={schedules.status!=='ready'} onChange={event=>setScheduled(event.target.checked)}/>
          공개 일정 있는 교관만
        </label>}
      </section>}

      {instructors.length > 0 && <div className="marketMeta catalogMeta">
        <div role="status">교관 <strong>{filtered.length}명</strong></div>
        <select aria-label="교관 정렬" value={sort} onChange={event => setSort(event.target.value)}>
          <option value="rating">평점 높은 순</option>
          <option value="price">요금 낮은 순</option>
          <option value="schedule" disabled={schedules.status !== 'ready'}>일정 빠른 순</option>
        </select>
      </div>}
      {schedules.status === 'error' && <p className="bookingError" role="status">
        일정을 불러오지 못했습니다. <button className="ghostBtn" type="button" onClick={retrySchedule}>다시 확인</button>
      </p>}

      <InstructorResults all={instructors} visible={filtered} schedules={schedules}
        purpose={specialty === '전체' ? '' : specialty}>
        <EmptyLessons filtered={instructors.length > 0} address={query} purpose={specialty}
          reset={query || specialty !== '전체' || scheduled || draft ? reset : undefined}/>
      </InstructorResults>
    </main>
  )
}

function DirectoryRoute() {
  const value = useSearchParams().get('draft') || ''
  const draft = /^[0-9a-f]{32}$/.test(value) ? value : ''
  return <Directory key={draft} draft={draft}/>
}

export default function InstructorsPage() {
  return <Suspense fallback={<main className="container section pageTop" role="status">교관 정보를 불러오는 중...</main>}>
    <DirectoryRoute/>
  </Suspense>
}
