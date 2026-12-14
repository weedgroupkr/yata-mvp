'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { MapPin, Search, SlidersHorizontal } from 'lucide-react'
import { InstructorCard } from '@/components/instructor-card'
import { useInstructorCards, type InstructorSummary } from '@/lib/use-instructor-cards'
import { canRequest } from '@/lib/booking-time'
import { matchesServiceRegion } from '@/lib/regions'

export default function InstructorsPage() {
  const { instructors, loading, error, retry, schedules } = useInstructorCards('all')
  const [query, setQuery] = useState('')
  const [specialty, setSpecialty] = useState('전체')
  const [sort, setSort] = useState('rating')

  const specialties = useMemo(() => {
    const values = instructors.flatMap((item) => item.specialties ?? [])
    return ['전체', ...Array.from(new Set(values.filter(Boolean)))]
  }, [instructors])

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    const matches = instructors.filter((item) => {
      const matchesSpecialty = specialty === '전체' || item.specialties?.includes(specialty)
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
  }, [instructors, query, specialty, sort, schedules.next])

  if (loading) return <main className="container section pageTop"><div className="panel">교관 정보를 불러오는 중...</div></main>
  if (error) return <main className="container section pageTop"><div className="panel"><strong>교관 조회 오류</strong><p role="alert">{error}</p><button className="ghostBtn" type="button" onClick={retry}>다시 찾기</button></div></main>

  return (
    <main className="container section pageTop">
      <div className="pageTitle">
        <h1>교관 둘러보기</h1>
        <Link href="/map" className="catalogMapLink"><MapPin size={17}/>지도에서 교관 찾기</Link>
      </div>

      <section className="marketSearch" aria-label="교관 검색">
        <div className="marketSearchInput">
          <Search size={19}/>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="지역, 교관명, 차량, 교육 분야 검색" aria-label="교관 검색어" />
        </div>
        <div className="marketFilterTitle"><SlidersHorizontal size={16}/> 교육 분야</div>
        <div className="filterChips">
          {specialties.map((item) => (
            <button key={item} type="button" aria-pressed={specialty === item} className={specialty === item ? 'active' : ''} onClick={() => setSpecialty(item)}>{item}</button>
          ))}
        </div>
      </section>

      <div className="marketMeta catalogMeta">
        <div role="status">교관 <strong>{filtered.length}명</strong></div>
        <select aria-label="교관 정렬" value={sort} onChange={event => setSort(event.target.value)}>
          <option value="rating">평점 높은 순</option>
          <option value="price">요금 낮은 순</option>
          <option value="schedule" disabled={schedules.status !== 'ready'}>일정 빠른 순</option>
        </select>
      </div>
      {schedules.status === 'error' && <p className="bookingError" role="status">
        일정을 불러오지 못했습니다. <button className="ghostBtn" type="button" onClick={retry}>다시 확인</button>
      </p>}

      {filtered.length > 0 ? (
        <div className="instructorList">
          {filtered.map((instructor) => <InstructorCard key={instructor.id} instructor={instructor} schedules={schedules}
            purpose={specialty === '전체' ? '' : specialty} fromList/>) }
        </div>
      ) : (
        <div className="panel emptyState"><strong>조건에 맞는 교관이 없습니다.</strong><p>검색어나 교육 분야를 바꿔 다시 찾아보세요.</p><button type="button" className="ghostBtn" onClick={() => { setQuery(''); setSpecialty('전체') }}>검색 조건 초기화</button></div>
      )}
    </main>
  )
}
