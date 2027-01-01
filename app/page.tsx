'use client'

import Image from 'next/image'
import { sitePath } from '@/lib/site-path'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import {
  ArrowRight, ArrowLeftRight, Bell, BookOpen, CalendarCheck, CarFront, ChevronDown,
  CircleParking, CirclePlay, IdCard, MapPin, MoonStar, Route, Search, TrafficCone, Waypoints,
} from 'lucide-react'
import { InstructorCard } from '@/components/instructor-card'
import { DirectoryLink } from '@/components/directory-link'
import { LocationLink } from '@/components/location-link'
import { InterestLink } from '@/components/empty-lessons'
import { useInstructorCards } from '@/lib/use-instructor-cards'
import { lessonTypes } from '@/lib/data'
import { saveLocation } from '@/lib/location-draft'
import styles from './home.module.css'

const lessons = {
  장롱면허: [CarFront, '오랜만에 잡는 운전대'], 초보운전: [TrafficCone, '기본 조작과 도심 주행'],
  주차: [CircleParking, '평행·후진 주차'], 차선변경: [ArrowLeftRight, '안전한 차선 진입'],
  고속도로: [Route, '합류와 장거리 주행'], 야간운전: [MoonStar, '밤길 시야와 주행'],
} as const

function LessonGuide() {
  return <section className={styles.guide} aria-labelledby="guide-title">
    <div className={'container ' + styles.section}>
      <h2 id="guide-title">첫 도로연수, 이렇게 시작해요</h2>
      <ol>
        <li><MapPin aria-hidden="true"/><div><strong>지역과 목적 선택</strong>
          <p>연수를 시작할 동네와 연습하고 싶은 운전 기술을 고르세요.</p></div></li>
        <li><CarFront aria-hidden="true"/><div><strong>교관과 차량 비교</strong>
          <p>교관의 활동지역과 교육 차량, 기본 2시간 요금을 확인하세요.</p></div></li>
        <li><CalendarCheck aria-hidden="true"/><div><strong>시간 선택 후 예약 요청</strong>
          <p>학원에서 차량을 배정하고 교관이 확정하면 내 예약에서 확인할 수 있어요.</p></div></li>
      </ol>
      <div className={styles.contact}>
        <Link href="/support#schedule" prefetch={false}>원하는 지역과 일정 문의하기 <ArrowRight size={16} aria-hidden="true"/></Link>
        <Link href="/partners" prefetch={false}>학원 제휴 문의 <ArrowRight size={16} aria-hidden="true"/></Link>
      </div>
    </div>
  </section>
}

export default function HomePage() {
  const router = useRouter()
  const [region, setRegion] = useState('')
  const [purpose, setPurpose] = useState('')
  const { instructors, loading, error, retry, schedules } = useInstructorCards('featured')
  const opening = !loading && !error && instructors.length === 0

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
        <Image src={sitePath('/driving-lesson.webp')} alt="" width={1672} height={941}
          sizes="(max-width: 580px) 105vw, (max-width: 1000px) 90vw, 70vw" preload/>
      </div>
      <div className={'container ' + styles.heroContent}>
        <div className={styles.kicker}><Waypoints size={17} aria-hidden="true"/>면허 소지자를 위한 도로연수</div>
        <h1 id="home-title">내 주변에서 찾는<br/><em>맞춤 운전연수</em></h1>
        <p className={styles.tagline}>지역과 목적에 맞는 교관을 찾고, 차량과 요금을 비교하세요.</p>
        <form className={styles.search} onSubmit={startSearch} aria-label="교관 찾기">
          <label>
            <MapPin size={22} aria-hidden="true"/>
            <span>연수 지역
              <input type="search" aria-label="연수 지역" value={region} onChange={event => setRegion(event.target.value)}
                placeholder="역, 동네, 주소" autoComplete="off" enterKeyHint="search"/>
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
        <div className={styles.notice}>
          <Bell size={17} aria-hidden="true"/>
          <span aria-live="polite">{opening ? '첫 연수 일정을 준비하고 있어요' : '원하는 일정이 아직 없나요?'}</span>
          <InterestLink address={region} purpose={purpose} className={styles.alertLink}/>
        </div>
      </div>
    </section>

    <nav className={'container ' + styles.videos} aria-label="운전면허 동영상 학습">
      <Link href="/license/videos" prefetch={false}>
        <CirclePlay size={24} aria-hidden="true"/>운전면허 동영상 학습
      </Link>
      <Link href="/license/videos#written" prefetch={false}>필기 영상 <span>35개</span><ArrowRight size={16} aria-hidden="true"/></Link>
      <Link href="/license/videos#road" prefetch={false}>도로주행 영상 <span>108개</span><ArrowRight size={16} aria-hidden="true"/></Link>
    </nav>
    <section className={'container ' + styles.license} aria-labelledby="license-title">
      <div><IdCard size={26} aria-hidden="true"/><h2 id="license-title">운전면허를 준비 중이세요?</h2>
        <Link className={styles.englishGuide} prefetch={false} href="/en/license" lang="en" aria-label="English guide to driving in Korea">English</Link>
      </div>
      <nav aria-label="운전면허 준비">
        <Link prefetch={false} href="/license">면허 따는 법</Link>
        <Link prefetch={false} href="/license/written">필기 자료</Link>
        <Link prefetch={false} href="/license/bank">문제은행 <ArrowRight size={16} aria-hidden="true"/></Link>
      </nav>
    </section>

    <section className={'container ' + styles.section} aria-labelledby="lesson-title">
      <div className={styles.titleRow}>
        <h2 id="lesson-title">어떤 연수가 필요하세요?</h2>
        <DirectoryLink address={region} purpose={purpose}>교관 둘러보기 <ArrowRight size={16} aria-hidden="true"/></DirectoryLink>
      </div>
      <div className={styles.categories}>
        {lessonTypes.map(([title]) => {
          const [Icon, description] = lessons[title]
          return <LocationLink key={title} href={'/map?purpose=' + encodeURIComponent(title)}
            scope="map" pickup="" query={region.trim()} aria-label={title} className={styles.category}>
            <span className={styles.icon}><Icon size={28} strokeWidth={1.85} aria-hidden="true"/></span>
            <strong>{title}</strong><small>{description}</small>
          </LocationLink>
        })}
      </div>
    </section>

    {opening ? <LessonGuide/> : <section className={styles.teachers} aria-labelledby="teachers-title">
      <div className={'container ' + styles.section}>
        <div className={styles.titleRow}>
          <h2 id="teachers-title">추천 교관</h2>
          <DirectoryLink address={region} purpose={purpose}>목록에서 보기 <ArrowRight size={17} aria-hidden="true"/></DirectoryLink>
        </div>
        {loading ? <p role="status">교관 정보를 불러오는 중...</p>
          : error ? <div role="alert" className="panel">{error} <button type="button" className="ghostBtn" onClick={retry}>다시 찾기</button></div>
          : <div className="instructorList">
            {instructors.map(instructor => <InstructorCard key={instructor.id} instructor={instructor} schedules={schedules}/>)}
          </div>}
      </div>
    </section>}

    <section className={'container ' + styles.logbook} aria-labelledby="logbook-title">
      <div>
        <h2 id="logbook-title">연수할수록 쌓이는<br/>나만의 운전 기록</h2>
        <p>교관이 남긴 수업 내용과 다음 목표를 모아 보고, 연수 전후의 변화를 확인하세요.</p>
        <Link prefetch={false} className={styles.logLink} href="/logbook"><BookOpen size={18} aria-hidden="true"/>내 Logbook 보기 <ArrowRight size={16} aria-hidden="true"/></Link>
      </div>
      <div className={styles.progress}>
        <strong>운전 기록 예시</strong>
        {[['기본 조작', 100], ['차선 변경', 80], ['주차', 60], ['고속도로', 40]].map(([skill, percent]) =>
          <div key={skill}><span>{skill}</span><div><i style={{width: percent + '%'}}/></div><b>{percent}%</b></div>)}
      </div>
    </section>
  </main>
}
