'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { activationIssues, eligibleTimes, type PublishedTime, type Terms } from '@/lib/academy-checks'
import { canRequest, formatLessonDay, koreaToday, type InstructorChecks } from '@/lib/booking-time'
import { formatCheckedAt } from '@/lib/bookings'
import { fetchSlots } from '@/lib/catalog'
import { supabase } from '@/lib/supabase'
import s from './first-lesson.module.css'

export function FormChecklist({form, today}:{form:Terms & {status:string};today:string}) {
  const issues=activationIssues(form,today)
  return <section className={s.checks} aria-label="운영 시작 전 확인">
    <strong>운영 시작 전 확인</strong>
    <p role="status">{issues.length
      ? '확인할 항목 '+issues.length+'개 · '+(form.status==='active'?'모두 확인해야 운영 중으로 저장할 수 있습니다.':'학원명만 입력해도 준비 중으로 저장할 수 있습니다.')
      : '필수 입력과 자료 확인을 마쳤습니다. 운영 상태를 확인한 뒤 저장하세요.'}</p>
    {!!issues.length && <div className={s.list}>{issues.map(issue=><button key={issue.field} type="button"
      onClick={()=>document.getElementById('academy-'+issue.field)?.focus()}>{issue.label}</button>)}</div>}
    <details><summary>수강생에게 보이는 학원 정보 미리보기</summary>
      <div className={s.preview} role="group" aria-label="수강생 공개 항목">
        <strong>{form.name.trim() || '학원명 미입력'}</strong>
        <div>{form.address.trim() || '주소 미입력'}</div>
        <div>학원 문의 · {form.public_phone.trim() || '전화번호 미입력'}</div>
        <p>결제는 학원에 직접 진행합니다.</p>
        <strong>취소·환불 안내</strong>
        <p>{form.refund_policy.trim() || '환불 규정 미입력'}</p>
      </div>
      <p>사업자등록번호, 담당자 이메일과 운영 메모는 이 화면에 표시되지 않습니다.</p>
    </details>
  </section>
}

type Coach = InstructorChecks & {id:string; active:boolean; specialties:string[]}
type Check = {visible:number; complete:number; slots:number; first?:PublishedTime; checked:number}
type Linked = {id:string;name:string}

export function FirstLesson({school, linked, today}:{
  school:Terms & {status:string}; linked:Linked[]; today:string
}) {
  const [result,setResult]=useState<Check|null>(null)
  const [checking,setChecking]=useState(false)
  const [failed,setFailed]=useState(false)
  const request=useRef<AbortController|null>(null)
  useEffect(()=>()=>{request.current?.abort()},[])
  const missing=activationIssues(school,today)
  const expired=!!school.expires_on && school.expires_on<today
  const closed=school.status!=='active' || missing.length>0
  async function check(){
    if (checking || closed || !linked.length) return
    const ctl=new AbortController()
    request.current?.abort()
    request.current=ctl
    setChecking(true);setFailed(false);setResult(null)
    try {
      // Fetch only public fields for this school's linked instructors, in bounded groups.
      const visible:Coach[]=[]
      const times:PublishedTime[]=[]
      for(let offset=0;offset<linked.length;offset+=40){
        const ids=linked.slice(offset,offset+40).map(i=>i.id)
        const rows=await supabase.from('instructors')
          .select('id,active,licenses,specialties,base_price_2h,insurance_verified,dual_brake')
          .in('id',ids).eq('active',true).abortSignal(ctl.signal)
        if(rows.error || !Array.isArray(rows.data))throw Error()
        const profiles:Coach[]=rows.data.filter(i=>ids.includes(i.id) && i.active===true)
        visible.push(...profiles)
        const ready=profiles.filter(i=>canRequest(i) && i.specialties?.some(v=>v.trim())).map(i=>i.id)
        if (ready.length) times.push(...await fetchSlots(ctl.signal,ready))
      }
      if(ctl.signal.aborted)return
      const complete=visible.filter(i=>canRequest(i) && i.specialties?.some(v=>v.trim())).map(i=>i.id)
      const available=eligibleTimes(times,complete,school)
      setResult({visible:visible.length,complete:complete.length,slots:available.length,first:available[0],checked:Date.now()})
    } catch { if(!ctl.signal.aborted) setFailed(true) }
    finally { if(!ctl.signal.aborted) setChecking(false) }
  }
  const coach=linked.find(c=>c.id===result?.first?.instructor_id)
  return <div className={s.summary}>
    {closed ? <p className={s.warning}>{expired?'계약 기간이 지났습니다.':school.status==='paused'?'운영이 중지됐습니다.':'운영 전 확인이 필요합니다.'}
      {' '}학원 정보 수정에서 다음 항목을 확인하세요. {missing.length?missing.map(i=>i.label).join(' · '):'운영 상태'}</p>
    : !linked.length ? <p>연결된 교관이 없습니다. <a href="#academy-coaches">소속 교관 연결</a>에서 담당 교관을 지정하세요.</p>
    : <>
      <button className="ghostBtn" type="button" onClick={()=>void check()} disabled={checking}
        aria-label={school.name+' 첫 수업 점검'}>{checking?'확인 중…':result?'첫 수업 다시 점검':'첫 수업 점검'}</button>
      {failed && <p role="alert">공개 정보나 일정을 불러오지 못했습니다. 다시 점검해주세요.</p>}
      {result && <div className={s.result} role="status">
        <strong>공개 교관 {result.visible}명 · 수업 조건 충족 {result.complete}명 · 계약 기간 내 공개 일정 {result.slots}건</strong>
        {result.first && coach ? <p>가장 빠른 일정 · {formatLessonDay(result.first.lesson_date)} {result.first.start_time} · {coach.name} 교관
          {' '}<Link prefetch={false} href={'/instructors/'+coach.id+'?from=list&date='+result.first.lesson_date+'&time='+encodeURIComponent(result.first.start_time)}>수강생 화면 확인 →</Link></p>
          : !result.complete ? <p><Link href="/admin/instructors">교관 승인 관리</Link>에서 공개 여부를 확인하고 교관의 요금·보험·보조브레이크·종별·교육 분야를 확인하세요.</p>
          : <p>계약 기간 안에 공개한 미래 일정이 없습니다. 가능 시간과 해당 차종의 운행 차량·배차를 확인하세요.</p>}
        <small>한국시간 {formatCheckedAt(result.checked)} 기준 · 예약이나 배차를 생성하지 않습니다. 학원 계약과 차량의 운행·이동 시간을 반영합니다. 요청 접수 후 학원 센터에서 차량을 배정하세요.</small>
      </div>}
    </>}
  </div>
}
