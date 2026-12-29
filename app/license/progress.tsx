'use client'

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { DomesticOnly, GuideLanguage } from '@/components/license-navigation'
import { ArrowRight, BookOpen, CirclePlay, Clock3, LibraryBig, ListChecks, Route } from 'lucide-react'
import { bankStorage } from '@/lib/license-bank'
import { categories, steps, writtenExam, type Category } from '@/lib/license'
import s from './license.module.css'

type Progress = { category: Category; done: string[]; missed: string[] }
type Patch = Partial<Progress> | ((previous: Progress) => Partial<Progress>)
type Learning = Progress & { update: (patch: Patch) => void }
const key = 'yata:license:v1'
const initial: Progress = { category: 'second', done: [], missed: [] }
const Context = createContext<Learning | null>(null)

function readProgress(value: string | null): Progress {
  if (!value) return initial
  const data = JSON.parse(value)
  const missed = Array.isArray(data?.missed) ? data.missed.filter((id: unknown) =>
    typeof id === 'string' && /^[a-z-]{1,30}$/.test(id)) : []
  return {
    category: data?.category === 'first' ? 'first' : 'second',
    done: steps.filter(step => Array.isArray(data?.done) && data.done.includes(step.id)).map(step => step.id),
    missed: Array.from(new Set<string>(missed)),
  }
}

export function LearningProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState(initial)
  const [temporary, setTemporary] = useState(false)
  const current = useRef(initial)
  const unsaved = useRef(false)
  useEffect(() => {
    function sync() {
      if (unsaved.current) return
      try {
        current.current = readProgress(localStorage.getItem(key))
        setProgress(current.current)
        setTemporary(false)
      } catch { setTemporary(true) }
    }
    function refresh(e: StorageEvent) {
      if (e.key === key || e.key === null) sync()
    }
    sync()
    window.addEventListener('storage', refresh)
    window.addEventListener('pageshow', sync)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener('pageshow', sync)
    }
  }, [])

  function update(patch: Patch) {
    // A click in this tab can precede the storage event from a different tab.
    let previous = current.current
    if (!unsaved.current) {
      try { previous = readProgress(localStorage.getItem(key)) } catch { /* Keep this tab's copy. */ }
    }
    const next = { ...previous, ...(typeof patch === 'function' ? patch(previous) : patch) }
    current.current = next
    setProgress(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
      unsaved.current = false
      setTemporary(false)
    } catch { unsaved.current = true; setTemporary(true) }
  }

  return (
    <Context.Provider value={{ ...progress, update }}>
      {children}
      <DomesticOnly><p className={s.storage} role="status">{temporary
        ? '브라우저 저장소를 사용할 수 없어 이 화면을 이용하는 동안만 기록을 유지합니다.'
        : '면허 종류, 학습 진도, 저장 문제, 오답과 최근 점수는 이 브라우저에만 저장됩니다. 같은 브라우저를 쓰는 사람과 기록이 공유됩니다.'}</p></DomesticOnly>
    </Context.Provider>
  )
}

export function useLearning() {
  const value = useContext(Context)
  if (!value) throw Error('LearningProvider missing')
  return value
}

// Show the running clock on other guide pages without fetching the question bank.
function ExamReminder() {
  const [exam, setExam] = useState<{ deadline: number; target: number; index: number } | null>(null)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    function refresh() {
      try {
        const r = JSON.parse(localStorage.getItem(bankStorage) || 'null')?.round
        setExam(r && !r.done && Number.isSafeInteger(r.deadline) && r.deadline > 0 &&
          (r.target === categories.first.passing || r.target === categories.second.passing) &&
          r.ids?.length === writtenExam.count && Number.isInteger(r.index) &&
          r.index >= 0 && r.index < writtenExam.count ? r : null)
        setNow(Date.now())
      } catch { setExam(null) }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === bankStorage || event.key === null) refresh()
    }
    refresh()
    window.addEventListener('storage', onStorage)
    window.addEventListener('pageshow', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('pageshow', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  const remaining = exam ? Math.max(0, Math.ceil((exam.deadline - now) / 1000)) : 0
  const running = remaining > 0
  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [running])
  if (!exam) return null
  return <Link href="/license/bank" className={s.resume}>
    <Clock3 size={20} aria-hidden="true"/>
    <span><strong>{running ? '모의고사 이어 풀기' : '시간 종료 · 모의고사 결과 확인'}</strong>
      <small>{exam.target === categories.first.passing ? '1종' : '2종'} 보통 · {exam.index + 1} / {writtenExam.count}번</small>
    </span>
    {running && <b role="timer">{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')} 남음</b>}
    <ArrowRight size={18} aria-hidden="true"/>
  </Link>
}

export function GuideMenu() {
  const path = usePathname()
  const pages = [
    ['/license', '취득 절차', Route],
    ['/license/written', '필기 자료', BookOpen],
    ['/license/bank', '문제은행', LibraryBig],
    ['/license/videos', '동영상', CirclePlay],
    ['/license/practice', '연습 문제', ListChecks],
  ] as const
  return <><nav className={s.menu} aria-label="운전면허 가이드">
    {pages.map(([href, label, Icon]) => (
      <Link key={href} href={href} prefetch={href === '/license/videos' ? false : null} aria-current={path === href ? 'page' : undefined}>
        <Icon size={18} aria-hidden="true" />{label}
      </Link>
    ))}
    <GuideLanguage lang="en" className={s.english}>English</GuideLanguage>
  </nav>
    {path !== '/license/bank' && <ExamReminder/>}
  </>
}

export function ClassPicker() {
  const { category, update } = useLearning()
  return <div className={s.picker} role="group" aria-label="준비할 면허 종류">
    {(['second','first'] as const).map(id =>
      <button key={id} type="button" aria-pressed={category === id} onClick={() => update({category: id})}>
        {categories[id].title}
      </button>
    )}
  </div>
}
