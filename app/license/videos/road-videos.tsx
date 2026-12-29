'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, ChevronDown, MapPin, Play, Search } from 'lucide-react'
import { testCenters } from '@/lib/license-prep'
import { Reference } from '../reference'
import g from '../license.module.css'
import s from './videos.module.css'

type Center = typeof testCenters[number]

function FindCenter() {
  const [text, setText] = useState('')
  const query = text.toLowerCase().replace(/\s/g, '')
  const matches = testCenters.filter(c => [c.ko, c.en, c.address].some(value =>
    value.toLowerCase().replace(/\s/g, '').includes(query)))
  return <section className={s.find}>
    <div className={s.row}>
      <h2>도로주행 시험장 선택</h2>
      <span role="status">{matches.length}곳</span>
    </div>
    <label>
      <Search size={20} aria-hidden="true"/>
      <input type="search" placeholder="지역이나 시험장 이름으로 찾기" aria-label="시험장 검색"
        value={text} onChange={event => setText(event.target.value)}/>
    </label>
    {matches.length === 0 && <div className={s.empty}>
      <p>일치하는 시험장이 없습니다. 지역명이나 시험장 이름을 확인해 주세요.</p>
      <button type="button" className={g.secondary} onClick={() => setText('')}>전체 시험장 보기</button>
    </div>}
    <div className={s.centers}>
      {matches.map(c => <a key={c.id} href={'#road-' + c.id}>
        <strong>{c.ko}</strong><span>{c.address.split(' ').slice(0,2).join(' ')}</span>
        <ArrowRight size={16} aria-hidden="true"/>
      </a>)}
    </div>
  </section>
}

export function RoadVideos({ center }: { center?: Center }) {
  const [selected, setSelected] = useState<Center['routes'][number]>()
  const picker = useRef<HTMLSelectElement>(null)
  useEffect(() => {
    if (picker.current && picker.current.getBoundingClientRect().top < 70) {
      picker.current.focus({ preventScroll: true })
      picker.current.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
  }, [center])
  if (!center) return <FindCenter/>

  const title = selected && center.ko + ' 도로주행 ' + selected.letter + '코스'
  return <div className={s.layout}>
    <section className={s.viewer} aria-label="도로주행 코스별 영상">
      <label className={s.select}>
        <MapPin size={19} aria-hidden="true"/>
        <select ref={picker} aria-label="도로주행 시험장 변경" value={center.id}
          onChange={event => { window.location.hash = 'road-' + event.target.value }}>
          {testCenters.map(c => <option key={c.id} value={c.id}>{c.ko} 운전면허시험장</option>)}
        </select>
        <ChevronDown size={19} aria-hidden="true"/>
      </label>
      <p>코스를 누르면 공단 YouTube 영상이 이 화면에서 열립니다.</p>
      <div className={s.courses}>
        {center.routes.map(route => <button type="button" key={route.letter}
          aria-pressed={route === selected} onClick={() => setSelected(route)}>
          <Play size={14} fill="currentColor" aria-hidden="true"/>{route.letter}코스
        </button>)}
      </div>
      {selected && <>
        <div className={s.row}>
          <h2 aria-live="polite">{title}</h2>
          <a href={selected.url} target="_blank" rel="noopener" className={g.inline}>
            YouTube에서 열기<ArrowUpRight size={16} aria-label="새 창"/>
          </a>
        </div>
        <iframe key={selected.url} title={title} className={s.player}
          src={'https://www.youtube-nocookie.com/embed/' + new URL(selected.url).searchParams.get('v') + '?autoplay=1&playsinline=1&rel=0'}
          referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen/>
        <p>재생이 안 되면 위의 ‘YouTube에서 열기’를 눌러 주세요.</p>
      </>}
      <div className={s.advice}>
        <h3>코스에서 먼저 찾을 세 곳</h3>
        <p>제한속도가 바뀌는 지점, 횡단보도, 미리 차로를 정해야 하는 교차로를 살펴보세요.</p>
        <p>촬영 뒤 경로가 달라질 수 있어요. 시험장 공지를 확인하고 운전 중에는 영상을 보지 마세요.</p>
      </div>
    </section>
    <aside className={s.playlist}>
      <h2>{center.ko} 시험장 안내</h2>
      <p>{center.address}</p>
      <Reference href={center.notices}>시험장 공지와 변경 사항</Reference>
      <Reference href={center.videos}>공단 코스 영상 목록</Reference>
      <Link href={'/license/test-prep#road-' + center.id} prefetch={false} className={g.inline}>
        도로주행 감점·실격 연습<ArrowRight size={16} aria-hidden="true"/>
      </Link>
      <a className={g.inline} href="#road">전체 시험장 보기</a>
    </aside>
  </div>
}
