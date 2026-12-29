'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ChevronDown, CirclePlay, ListVideo, Route } from 'lucide-react'
import { useGuideHash } from '@/components/license-navigation'
import { bankStorage, promptText, type Item } from '@/lib/license-bank'
import { readPrepLocation, testCenters } from '@/lib/license-prep'
import { Movie } from '../bank/movie'
import { Explanation } from '../bank/explanation'
import { RoadVideos } from './road-videos'
import bank from '../bank/bank.module.css'
import g from '../license.module.css'
import s from './videos.module.css'

const watchedKey = bankStorage + ':watched'
const routeCount = testCenters.reduce((count, center) => count + center.routes.length, 0)

function readWatched(movies: Item[]) {
  const list = JSON.parse(localStorage.getItem(watchedKey) || '[]')
  return movies.filter(item => Array.isArray(list) && list.includes(item.id)).map(item => item.id)
}

function QuickQuestion({ item }: { item: Item }) {
  const [choice, setChoice] = useState(0)
  return <details className={s.quiz}>
    <summary>문제 풀고 해설 보기<ChevronDown size={20} aria-hidden="true"/></summary>
    <p>답을 하나 고르면 바로 채점합니다. 모의고사와 문제은행 기록에는 반영되지 않아요.</p>
    <div className={bank.options} role="group" aria-label="답 고르기">
      {item.choices.map((answer, i) => {
        const n = i + 1
        const mark = !choice ? undefined : item.answers.includes(n) ? 'right' : choice === n ? 'wrong' : undefined
        return <button key={n} type="button" onClick={() => setChoice(n)} disabled={!!choice} data-mark={mark}>
          <b>{n}</b><span>{answer}</span>{mark && <strong>{mark === 'right' ? '정답' : '내 답'}</strong>}
        </button>
      })}
    </div>
    <div role="status">{choice > 0 && <Explanation item={item} picked={[choice]}/>}</div>
    {choice > 0 && <button type="button" className={g.secondary} onClick={() => setChoice(0)}>다시 풀기</button>}
  </details>
}

function WrittenVideos({ movies, item }: { movies: Item[]; item: Item }) {
  const [watched, setWatched] = useState<number[]>([])
  const [temporary, setTemporary] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  const index = movies.indexOf(item)
  useEffect(() => {
    function refresh() {
      try { setWatched(readWatched(movies)) } catch { setTemporary(true) }
    }
    function sync(event: StorageEvent) {
      if (event.key === watchedKey || event.key === null) refresh()
    }
    refresh()
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [movies])

  function complete() {
    try {
      const ids = Array.from(new Set([...readWatched(movies), item.id]))
      localStorage.setItem(watchedKey, JSON.stringify(ids))
      setWatched(ids)
    } catch {
      setTemporary(true)
      setWatched(prev => prev.includes(item.id) ? prev : [...prev, item.id])
    }
  }

  function select(next: Item) {
    window.location.hash = 'written-' + next.id
    title.current?.focus({ preventScroll: true })
    title.current?.closest('article')?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }

  return <div className={s.layout}>
    <section className={s.viewer} aria-label="필기 동영상 문제">
      <h2 tabIndex={-1} ref={title} aria-live="polite">
        <small>공단 {item.id}번{watched.includes(item.id) && ' · 시청 완료'}</small>
        {promptText(item)}
      </h2>
      <Movie key={item.id} item={item} graded={false} onComplete={complete}/>
      <div className={s.pager}>
        <button type="button" disabled={!index} onClick={() => select(movies[index-1])}>
          <ArrowLeft size={17} aria-hidden="true"/>이전 영상
        </button>
        <span>{index+1} / {movies.length}</span>
        <button type="button" disabled={index === movies.length-1} onClick={() => select(movies[index+1])}>
          다음 영상<ArrowRight size={17} aria-hidden="true"/>
        </button>
      </div>
      <QuickQuestion key={'quiz-' + item.id} item={item}/>
    </section>
    <section className={s.playlist} aria-label="필기 영상 목록">
      <div className={s.row}>
        <h2><ListVideo size={21} aria-hidden="true"/>번호로 선택</h2>
        <span role="status">{watched.length} / {movies.length} 시청</span>
      </div>
      <progress value={watched.length} max={movies.length} aria-label="필기 영상 시청 완료"/>
      <div className={s.grid}>
        {movies.map(q => {
          const seen = watched.includes(q.id)
          return <button key={q.id} type="button" aria-label={q.id + '번 영상' + (seen ? ' 시청 완료' : '')}
            aria-current={q === item ? 'true' : undefined} onClick={() => select(q)}>
            {q.id}{seen && <Check size={14} aria-hidden="true"/>}
          </button>
        })}
      </div>
      <p>{temporary ? '저장소를 사용할 수 없어 지금 보는 화면에서만 완료 표시가 유지됩니다.'
        : '끝까지 본 영상은 이 브라우저에 체크 표시가 남아요.'}</p>
      <Link prefetch={false} href="/license/bank" className={g.inline}>문제은행과 모의고사<ArrowRight size={16} aria-hidden="true"/></Link>
    </section>
  </div>
}

export function VideoLessons({ movies }: { movies: Item[] }) {
  const hash = useGuideHash()
  const { stage, center } = readPrepLocation(hash)
  const road = stage === 'road'
  const item = movies.find(q => hash === 'written-' + q.id) ?? movies[0]
  const [writtenTab, setWrittenTab] = useState('written')
  const [roadTab, setRoadTab] = useState('road')
  useEffect(() => {
    if (road) setRoadTab(center ? 'road-' + center.id : 'road')
    else setWrittenTab('written-' + item.id)
  }, [road, center, item.id])

  return <article className={s.hub}>
    <header>
      <h1>운전면허 동영상 학습</h1>
      <nav aria-label="영상 종류">
        <a href={'#' + writtenTab} aria-current={!road ? 'page' : undefined}>
          <CirclePlay size={20} aria-hidden="true"/>필기 영상 <span>{movies.length}개</span>
        </a>
        <a href={'#' + roadTab} aria-current={road ? 'page' : undefined}>
          <Route size={19} aria-hidden="true"/>도로주행 <span>{routeCount}개</span>
        </a>
      </nav>
    </header>
    {road ? <RoadVideos key={center?.id} center={center}/> : <WrittenVideos movies={movies} item={item}/>}
  </article>
}
