'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CalendarDays, CarFront, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { koreaToday } from '@/lib/booking-time'
import { formatCheckedAt } from '@/lib/bookings'
import {
  dayNames, dispatchError, duties, monday, moveDay, openLesson,
  type Lesson, type School, type Week,
} from '@/lib/dispatch'
import { OutsideCalendar } from './outside-calendar'
import { Appointment } from './appointment'
import { Fleet, Staff, type Save } from './settings'
import s from './desk.module.css'

type Directory = {schools:School[]; admin:boolean}
type Tab = 'calendar'|'vehicles'|'staff'
type Scope = 'all'|'unassigned'|'requested'|'confirmed'

function Desk({school, accessLost}:{school:School;accessLost:()=>void}) {
  const [day,setDay]=useState(()=>koreaToday())
  const week=monday(day)
  const [tab,setTab]=useState<Tab>('calendar')
  const [scope,setScope]=useState<Scope>('all')
  const [teacher,setTeacher]=useState('')
  const [data,setData]=useState<Week|null>(null)
  const [checked,setChecked]=useState<number|null>(null)
  const [loading,setLoading]=useState(true)
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [issue,setIssue]=useState('')
  const serial=useRef(0), writing=useRef(false)
  const refresh=useCallback(async (quiet=false)=>{
    const id=++serial.current
    if(!quiet) setLoading(true)
    try {
      const result=await supabase.rpc('dispatch_week',{school:school.id,first_day:week})
      if (id!==serial.current) return
      if (result.error?.message.includes('SCHOOL_ACCESS_DENIED') || (!result.error && result.data?.duty!==school.duty)) {
        setData(null)
        accessLost()
        return
      }
      if (result.error || !Array.isArray(result.data?.lessons) || !Array.isArray(result.data?.vehicles)) throw Error()
      setData(result.data)
      setChecked(Date.now())
      setIssue('')
    } catch {
      if(id===serial.current) {
        setData(null)
        setIssue('최신 예약표를 확인하지 못했습니다. 연결을 확인한 뒤 다시 시도해주세요.')
      }
    } finally { if(id===serial.current) setLoading(false) }
  },[school.id,school.duty,week,accessLost])
  useEffect(()=>{
    setData(null)
    setChecked(null)
    setTeacher('')
    setScope('all')
    void refresh()
    function sync() {
      if(!writing.current && document.visibilityState==='visible') void refresh(true)
    }
    const timer=window.setInterval(sync,30000)
    window.addEventListener('focus',sync)
    document.addEventListener('visibilitychange',sync)
    return ()=>{++serial.current;window.clearInterval(timer);window.removeEventListener('focus',sync);document.removeEventListener('visibilitychange',sync)}
  },[refresh])
  const save:Save=async (action,params,success)=>{
    if(writing.current || !data || loading) return false
    writing.current=true
    ++serial.current
    setBusy(true)
    setIssue('')
    setNotice('')
    let error=''
    try {
      const res=await supabase.rpc(action,{...params,school:school.id})
      if(res.error) error=dispatchError(res.error.message)
    } catch {error=dispatchError('')}
    await refresh(true)
    writing.current=false
    setBusy(false)
    if(error) setIssue(error)
    else setNotice(success)
    return !error
  }
  const pickDay=(next:string)=>{
    if(!next || busy) return
    if(monday(next)!==week) setData(null)
    setDay(next)
    setNotice('')
  }
  const days=Array.from({length:7},(_,n)=>moveDay(week,n))
  const labels={calendar:'예약표',vehicles:'차량 관리',staff:'직원 권한'}
  const tabs:Tab[]=school.duty==='admin'?['calendar','vehicles','staff']:school.duty==='manager'?['calendar','vehicles']:['calendar']
  const lessons=data?.lessons || []
  const teachers=Array.from(new Map(lessons.map(l=>[l.teacherId,l.teacher])).entries())
  const teacherId=teachers.some(([id])=>id===teacher)?teacher:''
  const daily=lessons.filter(l=>l.day===day && (!teacherId || l.teacherId===teacherId))
  const needsCar=(l:Lesson)=>openLesson(l) && l.vehicle===null
  const visible=daily.filter(l=>scope==='all' || (scope==='unassigned'?needsCar(l):l.state===scope))
  return <>
    <div className={s.bar}>
      <div className={s.tabs}>{tabs.map(key=><button key={key} disabled={busy}
        aria-pressed={tab===key} onClick={()=>{setTab(key);setNotice('')}}>{labels[key]}</button>)}</div>
      <button className={s.secondary} disabled={busy || loading} onClick={()=>void refresh()}>
        <RefreshCw size={15} aria-hidden="true"/> 새로고침</button>
    </div>
    {!school.open && <p className={s.alert}>현재 운영 중인 학원이 아닙니다. 신규 배차와 권한 추가가 제한됩니다.</p>}
    {issue && <p role="alert" className={s.alert}>{issue}</p>}
    {notice && <p role="status" className={s.success}>{notice}</p>}
    {loading && <p role="status">예약표를 확인하고 있어요.</p>}
    {data && tab==='calendar' && <>
      <div className={s.sheet}>
        <div className={s.bar}>
          <h2>{day.slice(0,4)}년 {Number(day.slice(5,7))}월</h2>
          <div className={s.switcher}>
            <button aria-label="지난주" disabled={busy} onClick={()=>pickDay(moveDay(day,-7))}><ChevronLeft size={18}/></button>
            <button disabled={busy} onClick={()=>pickDay(koreaToday())}>오늘</button>
            <button aria-label="다음 주" disabled={busy} onClick={()=>pickDay(moveDay(day,7))}><ChevronRight size={18}/></button>
          </div>
        </div>
        <div className={s.days}>{days.map((date,n)=>{
          const entries=lessons.filter(l=>l.day===date && (!teacherId||teacherId===l.teacherId) && openLesson(l))
          return <button key={date} aria-label={date+' 수업 '+entries.length+'건'} disabled={busy}
            aria-pressed={day===date} onClick={()=>pickDay(date)}>
            <span>{dayNames[n]}</span><strong>{Number(date.slice(-2))}</strong>
            <small>{entries.length?entries.length+'건':'–'}</small></button>
        })}</div>
        <p className={s.sub}>날짜별 건수는 야타 요청과 확정을 합산합니다. 외부 일정은 별도로 표시됩니다. 한국시간 기준 · {formatCheckedAt(checked)} 확인</p>
      </div>
      <div className={s.filters}>
        <label>담당 교관<select value={teacherId} onChange={e=>setTeacher(e.target.value)} disabled={busy}>
          <option value="">전체 교관</option>{teachers.map(([id,name])=><option key={id} value={id}>{name}</option>)}
        </select></label>
        <label>날짜 선택<input type="date" value={day} onChange={e=>{if(e.target.validity.valid && /^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) pickDay(e.target.value)}} disabled={busy}/></label>
      </div>
      {data.blocks && <OutsideCalendar key={school.id+day} day={day} week={data} save={save} disabled={busy||loading||!school.open}/>}
      <div className={s.counts}>{(['all','unassigned','requested','confirmed'] as const).map(key=>
        <button key={key} aria-pressed={scope===key} onClick={()=>setScope(key)}>
          <span>{{all:'전체',unassigned:'미배차',requested:'요청',confirmed:'확정'}[key]}</span>
          <strong>{key==='all'?daily.length:daily.filter(l=>key==='unassigned'?needsCar(l):l.state===key).length}</strong>
        </button>)}</div>
      <div className={s.bar}><h2>{Number(day.slice(5,7))}월 {Number(day.slice(-2))}일 수업</h2>
        <span className={s.sub}>총 {visible.length}건</span></div>
      {!data.vehicles.some(v=>v.active) && <p className={s.help}>
        운행 중인 차량이 없습니다. {school.duty==='dispatcher'?'학원 관리자에게 등록을 요청하세요.':'차량 관리에서 교육 차량을 등록하세요.'}</p>}
      {visible.map(l=><Appointment key={l.id+':'+l.revision+':'+l.state} lesson={l} data={data}
        save={save} busy={busy || loading} enabled={school.open}/>)}
      {!visible.length && <div className={s.blank}><CalendarDays size={27} aria-hidden="true"/>
        <h3>{daily.length?'조건에 맞는 수업이 없습니다.':'이 날짜에 등록된 수업이 없습니다.'}</h3>
        {daily.length || teacherId ? <button className={s.secondary} onClick={()=>{setTeacher('');setScope('all')}}>전체 수업 보기</button> :
          <p>날짜를 선택하면 예약 요청과 담당 교관을 확인할 수 있습니다.</p>}</div>}
      <p className={s.sub}>요청 시 차량을 임시 확보합니다. 직원이 차량을 배정한 뒤 담당 교관이 수업을 확정합니다. 배차만 해제하면 임시 확보는 유지됩니다. 수업 시작 후에는 배차를 수정할 수 없습니다.</p>
    </>}
    {data && tab==='vehicles' && data.duty!=='dispatcher' && <Fleet data={data} save={save} disabled={busy || !school.open || loading}/>}
    {data && tab==='staff' && data.duty==='admin' && <Staff data={data} save={save} busy={busy || loading} school={school}/>}
  </>
}

export default function AcademyPage() {
  const router=useRouter()
  const [directory,setDirectory]=useState<Directory|null>(null)
  const [account,setAccount]=useState('')
  const [schoolId,setSchoolId]=useState('')
  const [attempt,retry]=useState(0)
  const [error,setError]=useState('')
  const [pending,setPending]=useState(false)
  const refreshAccess=useCallback(()=>{setDirectory(null);setSchoolId('');retry(n=>n+1)},[])
  useEffect(()=>{
    let live=true
    let uid=''
    setError('');setPending(false)
    const {data:observer}=supabase.auth.onAuthStateChange((event,session)=>{
      if(!live) return
      if(event==='SIGNED_OUT' || (uid && session && session.user.id!==uid)) {
        setDirectory(null);setAccount('');live=false
        router.replace('/login?next=%2Facademy')
      }
    })
    async function load(){
      try{
        const {data:{user},error:authError}=await supabase.auth.getUser()
        if(!live) return
        if(!user) {
          if(authError && authError.name!=='AuthSessionMissingError' && authError.status!==401) throw authError
          router.replace('/login?next=%2Facademy')
          return
        }
        uid=user.id
        const {data,error}=await supabase.rpc('dispatch_schools')
        if(!live) return
        if(error?.code==='PGRST202' || error?.code==='42883') {setPending(true);return}
        if(error || !Array.isArray(data?.schools)) throw Error()
        setAccount(user.id);setDirectory(data);setSchoolId(data.schools[0]?.id || '')
      }catch{if(live)setError('소속 학원을 확인하지 못했습니다. 잠시 뒤 다시 시도해주세요.')}
    }
    void load()
    return ()=>{live=false;observer.subscription.unsubscribe()}
  },[attempt,router])
  const school=directory?.schools.find(a=>a.id===schoolId)
  return <main className={'container section pageTop '+s.desk}>
    <header className={s.header}>
      <div><span className={s.kicker}><CarFront size={18} aria-hidden="true"/> 학원 센터</span>
        <h1>수업 일정과 차량 배정</h1></div>
      {school && <label className={s.school}>소속 학원
        <select aria-label="소속 학원" value={school.id} onChange={e=>setSchoolId(e.target.value)}>
          {directory?.schools.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
        </select><small>{duties[school.duty]}</small></label>}
    </header>
    {pending && <section className={s.sheet}><h2>학원 센터를 준비하고 있습니다.</h2>
      <p>제휴와 수업 일정은 위드그룹 담당자에게 문의해주세요. 예시로 차량 배정 과정을 먼저 살펴볼 수 있습니다.</p>
      <div className={s.row}><Link href="/partners/demo">차량 배정 체험하기 →</Link>
        <Link href="/partners">학원 제휴 안내 →</Link></div>
      <button className={s.secondary} onClick={refreshAccess}>다시 확인</button></section>}
    {error && <div className={s.alert}><p role="alert">{error}</p><button className={s.secondary} onClick={refreshAccess}>다시 확인</button></div>}
    {!directory && !error && !pending && <p role="status">소속 학원을 확인하고 있습니다.</p>}
    {directory && !school && <section className={s.sheet}>
      <h2>{directory.admin?'등록된 제휴 학원이 없습니다.':'연결된 운영 학원이 없습니다.'}</h2>
      {directory.admin?<Link href="/admin/academies">제휴 학원 관리로 이동 →</Link>:<>
        <p>학원 담당자라면 위드그룹 운영자에게 소속 확인을 요청하세요. 연결 ID만으로 권한이 생기지 않습니다.</p>
        <details><summary>내 계정 연결 ID 보기</summary><code>{account}</code><p>협의한 위드그룹 담당자에게만 알려주세요.</p></details>
        <Link href="/partners">학원 제휴 안내 →</Link></>}
      <button className={s.secondary} onClick={refreshAccess}>소속 다시 확인</button>
    </section>}
    {school && <Desk key={school.id} school={school} accessLost={refreshAccess}/>}
    {school && <button className={s.reload} onClick={refreshAccess}>학원 목록 다시 확인</button>}
  </main>
}
