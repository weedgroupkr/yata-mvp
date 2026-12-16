'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { InstructorCard } from '@/components/instructor-card'
import { canRequest, formatLessonDay, isFutureSlot, type LessonSlot } from '@/lib/booking-time'
import { fetchSlots } from '@/lib/catalog'
import { supabase } from '@/lib/supabase'
import type { InstructorSummary, Schedules } from '@/lib/use-instructor-cards'
import s from './compare.module.css'

const storageKey = 'yata:compare:v1'
const limit = 3
type Person = InstructorSummary
type Provider = { name?: string; booking_allowed: boolean; refund_policy?: string }
type Lookup = { schools: Map<string, Provider | null | 'error'>; times: Map<string,LessonSlot> | null }

function restore(people: Person[]): string[] {
  // Only public profile IDs live in this tab. Never save searches, addresses or schedules.
  if (people.length < 2) return []
  try {
    const ids: unknown = JSON.parse(sessionStorage.getItem(storageKey) || '[]')
    if (!Array.isArray(ids)) return []
    return Array.from(new Set(ids.filter(id => people.some(p => p.id === id)))).slice(0, limit)
  } catch { return [] }
}

function price(person: Person) {
  return person.base_price_2h > 0 ? Number(person.base_price_2h).toLocaleString('ko-KR')+'원' : '요금 확인 필요'
}

function Comparison({people, purpose, dismiss}: {
  people: Person[]; purpose: string; dismiss: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [result, setResult] = useState<Lookup | null>(null)
  const [attempt, setAttempt] = useState(0)
  const signature = JSON.stringify(people.map(p=>p.id))
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  useEffect(() => {
    const ctl = new AbortController()
    const ids: string[] = JSON.parse(signature)
    setResult(null)
    async function read() {
      const schools = new Map<string, Provider | null | 'error'>()
      const times = new Map<string, LessonSlot>()
      const schedule = fetchSlots(ctl.signal, ids).then(rows => {
        for (const slot of rows) {
          if (ids.includes(slot.instructor_id) && !times.has(slot.instructor_id)) times.set(slot.instructor_id,slot)
        }
        return times
      }).catch(() => null)
      const providers = ids.map(async id => {
        try {
          const {data,error} = await supabase.rpc('get_booking_academy',{
            p_instructor_id:id, p_booking_id:null,
          }).abortSignal(ctl.signal)
          schools.set(id, error ? 'error' : data)
        } catch { schools.set(id,'error') }
      })
      const [latest] = await Promise.all([schedule, Promise.all(providers)])
      if (!ctl.signal.aborted) setResult({schools, times:latest})
    }
    void read()
    return () => ctl.abort()
  }, [signature,attempt])

  function next(p: Person) {
    if (!result) return '확인 중…'
    const school = result.schools.get(p.id)
    if (school === 'error' || !result.times) return '다시 확인 필요'
    if (!canRequest(p) || !school?.booking_allowed) return '예약 준비 중'
    const slot = result.times.get(p.id)
    return slot && isFutureSlot(slot)
      ? <strong className={s.time}>{formatLessonDay(slot.lesson_date)} {slot.start_time.slice(0,5)}</strong>
      : '공개 일정 없음'
  }
  function provider(p: Person, refund=false) {
    if (!result) return '확인 중…'
    const school = result.schools.get(p.id)
    if (school === 'error') return '조회 실패'
    if (!school?.booking_allowed) return refund ? '–' : '제휴 확인 필요'
    if (!refund) return school.name || '학원명 확인 필요'
    if (!school.refund_policy?.trim()) return '학원 문의'
    return <details><summary>규정 보기</summary><p>{school.refund_policy}</p></details>
  }
  function row(label:string, content:(p:Person)=>ReactNode) {
    return <tr><th scope="row">{label}</th>{people.map(p=><td key={p.id}>{content(p)}</td>)}</tr>
  }
  const partial = result && (!result.times || Array.from(result.schools.values()).includes('error'))
  return <dialog className={s.dialog} ref={dialog} aria-labelledby="compare-title" onCancel={e=>{e.preventDefault();dismiss()}}>
    <div className={s.heading}>
      <h2 id="compare-title">교관 {people.length}명 비교</h2>
      <button type="button" aria-label="비교표 닫기" onClick={dismiss}><X size={20}/></button>
    </div>
    <div className={s.meta}>
      <span>기본 2시간 기준 · 한국시간</span>
      <button type="button" disabled={!result} onClick={()=>setAttempt(n=>n+1)}>일정·학원 다시 확인</button>
    </div>
    {partial && <p role="alert">일부 정보를 불러오지 못했습니다. 다시 확인해주세요.</p>}
    {people.length===3 && <small className={s.swipe}>표를 좌우로 밀어 세 명을 비교하세요.</small>}
    <div className={s.scroll} role="region" aria-label="교관 조건 비교표" tabIndex={0}>
      <table style={{minWidth:68+people.length*114}}>
        <thead><tr><th scope="col">항목</th>{people.map(p=><th scope="col" key={p.id}>{p.name} 교관</th>)}</tr></thead>
        <tbody>
          {row('기본요금',p=><strong>{price(p)}</strong>)}
          {row('첫 일정',next)}
          {row('제휴 학원',p=>provider(p))}
          {row('활동 지역',p=>p.area || '지역 미등록')}
          {row('차량',p=>p.vehicle || '차량 미등록')}
          {row('교육 분야',p=>p.specialties?.join(' · ') || '확인 필요')}
          {row('면허 종별',p=>p.licenses?.join(' · ') || '확인 필요')}
          {row('평점',p=>p.reviews>0 ? Number(p.rating).toFixed(2)+' / 5 · 후기 '+p.reviews+'개' : '후기 없음')}
          {row('취소·환불',p=>provider(p,true))}
          {row('교관 정보',p=>{
            const params = new URLSearchParams({from:'list'})
            if (purpose && p.specialties?.includes(purpose)) params.set('purpose',purpose)
            return <Link prefetch={false} aria-label={p.name+' 상세 보기'} href={'/instructors/'+p.id+'?'+params.toString()}>상세 보기</Link>
          })}
        </tbody>
      </table>
    </div>
    <p className={s.note}>공개 일정은 변경될 수 있습니다. 상세 화면에서 날짜와 요금을 확인한 뒤 예약을 요청하세요.</p>
  </dialog>
}

export function InstructorResults({all,visible,schedules,purpose,children}: {
  all:Person[]; visible:Person[]; schedules:Schedules; purpose:string; children:ReactNode
}) {
  const [ids, select] = useState<string[]>(()=>restore(all))
  const [open, show] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const selected = ids.flatMap(id => all.filter(p=>p.id===id))
  useEffect(()=>{
    try {
      if (ids.length) sessionStorage.setItem(storageKey, JSON.stringify(ids))
      else sessionStorage.removeItem(storageKey)
    } catch { /* Storage can be disabled. Selection still works on this page. */ }
  },[ids])
  function toggle(id:string) {
    select(current=>current.includes(id) ? current.filter(i=>i!==id) :
      current.length<limit ? [...current,id] : current)
  }
  function close() {
    show(false)
    requestAnimationFrame(()=>button.current?.focus())
  }
  return <>
    {all.length>=2 && <section className={s.tray} aria-label="교관 비교">
      <div className={s.bar}>
        <div><strong>교관 비교</strong><span role="status">{ids.length} / 3명 선택</span></div>
        <button ref={button} type="button" className={s.open} onClick={()=>show(true)} disabled={selected.length<2}>비교표 열기</button>
      </div>
      {selected.length ? <div className={s.picks}>{selected.map(p=><button type="button" key={p.id}
        aria-label={p.name+' 비교에서 빼기'} onClick={()=>toggle(p.id)}>{p.name} <X aria-hidden="true" size={15}/></button>)}
        {selected.length>1 && <button className={s.clear} type="button" onClick={()=>select([])}>전체 해제</button>}
      </div> : <p>두세 명을 골라 요금과 첫 일정, 학원별 환불 규정을 비교해 보세요.</p>}
    </section>}
    {visible.length ? <div className="instructorList">{visible.map(p=>{
      const picked = ids.includes(p.id)
      return <div className={s.item} key={p.id}>
        <InstructorCard instructor={p} schedules={schedules} purpose={purpose} fromList/>
        {all.length>=2 && <button type="button" aria-label={p.name+' 비교 선택'} aria-pressed={picked}
          disabled={!picked && selected.length>=limit} onClick={()=>toggle(p.id)}>
          {picked ? <Check size={17} aria-hidden="true"/> : <Plus size={17} aria-hidden="true"/>}
          {picked ? '비교 선택됨' : '비교에 담기'}</button>}
      </div>
    })}</div> : children}
    {open && selected.length>=2 && <Comparison people={selected} purpose={purpose} dismiss={close}/>}
  </>
}
