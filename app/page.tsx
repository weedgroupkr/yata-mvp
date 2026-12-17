'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import {
  ArrowRight, ArrowLeftRight, BookOpen, CarFront, ChevronDown, ChevronRight,
  CircleParking, MapPin, Moon, Route, Search, TrafficCone,
} from 'lucide-react'
import { InstructorCard } from '@/components/instructor-card'
import { LocationLink } from '@/components/location-link'
import { useInstructorCards } from '@/lib/use-instructor-cards'
import { lessonTypes } from '@/lib/data'
import { saveLocation } from '@/lib/location-draft'
import { EmptyLessons } from '@/components/empty-lessons'
import styles from './home.module.css'

const lessonIcons = { 장롱면허: CarFront, 초보운전: TrafficCone, 주차: CircleParking,
  차선변경: ArrowLeftRight, 고속도로: Route, 야간운전: Moon }

export default function HomePage() {
  const router = useRouter()
  const [region, setRegion] = useState('')
  const [purpose, setPurpose] = useState('')
  const { instructors, loading, error, retry, schedules } = useInstructorCards('featured')

  function startSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const params = new URLSearchParams()
    if (region.trim()) params.set('draft', saveLocation('map', '', region.trim()))
    if (purpose) params.set('purpose', purpose)
    router.push(params.size ? '/map?' + params.toString() : '/map')
  }

  return <main className={styles.home}>
    <section className={styles.hero} aria-labelledby="home-title">
      <div className={styles.photo}>
        <Image src="/driving-lesson.webp" alt="" width={1672} height={941} preload unoptimized />
      </div>
      <div className={'container ' + styles.heroContent}>
        <h1 id="home-title">내 주변에서 찾는<br/><em>맞춤 운전 연수</em></h1>
        {!loading && !error && !instructors.length
          ? <p className={styles.opening}>첫 연수 일정을 준비하고 있어요.<br/><Link className="inlineInquiry" href="/support#schedule">원하는 지역과 일정 문의하기 →</Link></p>
          : <p>지역과 연수 목적에 맞는 교관을 찾고<br/>차량과 요금, 일정을 한눈에 비교하세요.</p>}
        <form className={styles.search} onSubmit={startSearch} aria-label="교관 찾기">
          <label>
            <MapPin size={22} aria-hidden="true"/>
            <span>연수 지역
              <input aria-label="연수 지역" value={region} onChange={event => setRegion(event.target.value)}
                placeholder="역, 동네, 주소 검색" autoComplete="off" enterKeyHint="search"/>
            </span>
          </label>
          <label>
            <CarFront size={22} aria-hidden="true"/>
            <span>교육 목적
              <select aria-label="교육 목적" value={purpose} onChange={event => setPurpose(event.target.value)}>
                <option value="">전체 연수</option>
                {lessonTypes.map(([title]) => <option key={title} value={title}>{title}</option>)}
              </select>
            </span>
            <ChevronDown size={17} aria-hidden="true"/>
          </label>
          <button type="submit" className="primaryBtn"><Search size={20} aria-hidden="true"/>교관 찾기</button>
        </form>
      </div>
    </section>

    <section className={'container ' + styles.section} aria-labelledby="lesson-title">
      <h2 id="lesson-title">어떤 연수가 필요하세요?</h2>
      <div className={styles.categories}>
        {lessonTypes.map(([title, description]) => {
          const Icon = lessonIcons[title]
          return <LocationLink key={title} href={'/map?purpose=' + encodeURIComponent(title)}
            scope="map" pickup="" query={region.trim()} aria-label={title} className={styles.category}>
            <span className={styles.icon}><Icon size={25} aria-hidden="true"/></span>
            <span><strong>{title}</strong><small>{description}</small></span>
            <ChevronRight size={18} aria-hidden="true"/>
          </LocationLink>
        })}
      </div>
    </section>

    <section className={styles.teachers} aria-labelledby="teachers-title">
      <div className={'container ' + styles.section}>
        <div className={styles.titleRow}>
          <h2 id="teachers-title">교관 둘러보기</h2>
          <Link href="/instructors">전체 교관 보기 <ArrowRight size={17} aria-hidden="true"/></Link>
        </div>
        {loading ? <p role="status">교관 정보를 불러오는 중...</p>
          : error ? <div role="alert" className="panel">{error} <button type="button" className="ghostBtn" onClick={retry}>다시 찾기</button></div>
          : instructors.length ? <div className="instructorList">
            {instructors.map(instructor => <InstructorCard key={instructor.id} instructor={instructor} schedules={schedules}/>)}
          </div> : <EmptyLessons address={region} purpose={purpose}/>}
      </div>
    </section>

    <section className="section container splitBanner">
      <div>
        <h2>연수할수록 쌓이는<br/>나만의 운전 기록</h2>
        <p>교관이 남긴 수업 내용과 다음 목표를 모아 보고, 연수 전후의 변화를 확인하세요.</p>
        <Link className={styles.logLink} href="/logbook"><BookOpen size={18}/>내 Logbook 보기 <ArrowRight size={16}/></Link>
      </div>
      <div className="progressCard">
        <div className="progressTop"><strong>Logbook 예시</strong></div>
        {[['기본 조작', 100], ['차선 변경', 80], ['주차', 60], ['고속도로', 40]].map(([skill, percent]) =>
          <div className="skill" key={skill}>
            <div><span>{skill}</span><b>{percent}%</b></div>
            <div className="bar"><i style={{ width: percent + '%' }}/></div>
          </div>)}
      </div>
    </section>
  </main>
}
