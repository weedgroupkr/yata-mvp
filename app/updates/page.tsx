'use client'

import Link from 'next/link'
import { sitePath } from '@/lib/site-path'
import { useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {supabase} from '@/lib/supabase'
import { interestTopic, lessonTypes } from '@/lib/data'
import { useAccount } from '@/components/navigation'
import { forgetLocation, readLocation } from '@/lib/location-draft'
import { interestProvinces, interestRegion, validDistrict } from '@/lib/regions'
import {usePageRefresh} from '@/lib/use-page-refresh'
import {periods,privacyKinds,outcomes,dateTime,describe,type Notice} from '@/lib/lesson-inbox'
import s from '@/components/operations.module.css'

type Feed={
  interest:{region:string;topic:string;period:keyof typeof periods}|null
  matches:{id:string;name:string;day:string;starts:string}[]
  notices:Notice[]
  privacy:{request_kind:keyof typeof privacyKinds;received_at:string;reviewed_at:string|null;outcome:keyof typeof outcomes|null}|null
}
function UpdatesContent({ draft }: { draft: string }) {
  const teaching = useAccount().role === 'instructor'
  const [feed,show]=useState<Feed|null>(null)
  const [visitor,setVisitor]=useState(false)
  const [area,setArea]=useState('경기'),[district,setDistrict]=useState('')
  const [topic,setTopic]=useState<string>(lessonTypes[0][0]),[period,setPeriod]=useState('any')
  const [kind,setKind]=useState('access'),[agreed,agree]=useState(false)
  const [busy,setBusy]=useState(false),[error,fail]=useState(''),[message,note]=useState('')
  const generation=useRef(0),writing=useRef(false)
  const initialized = useRef<string | null>(null)
  const [hint, setHint] = useState('')
  const [preview, setPreview] = useState('')
  const returnTo = draft ? '/updates?draft=' + draft : '/updates'
  const load=useCallback(async()=>{
    const n=++generation.current
    try{
      const {data:{user},error:authError}=await supabase.auth.getUser()
      if(n!==generation.current)return
      if (authError && authError.name !== 'AuthSessionMissingError' && authError.status !== 401) throw authError
      setVisitor(!user)
      if (!user) {
        const saved = draft ? readLocation('interest', draft) : null
        const selected = [interestRegion(saved?.query || ''), interestTopic(saved?.purpose)].filter(Boolean)
        setPreview(selected.join(' · '))
        show(null);fail('');return
      }
      const r=await supabase.rpc('my_lesson_updates')
      if(n!==generation.current)return
      if(r.error||!Array.isArray(r.data?.notices)||!Array.isArray(r.data?.matches))throw Error()
      // Background refreshes must never overwrite an edit or grant consent.
      if (initialized.current !== draft) {
        const saved = draft ? readLocation('interest', draft) : null
        const region = interestRegion(saved?.query || '')
        const purpose = interestTopic(saved?.purpose)
        const current = (r.data as Feed).interest
        const initial = region || (!draft && current ? interestRegion(current.region) : '')
        if (initial) {
          const [province, ...parts] = initial.split(' ')
          setArea(province)
          setDistrict(parts.join(' '))
        }
        if (purpose || current) setTopic(purpose || interestTopic(current?.topic) || lessonTypes[0][0])
        if (current) setPeriod(current.period)
        if (region || purpose) setHint('검색 조건을 가져왔습니다. 희망 지역과 연수 목적을 확인한 뒤 신청해주세요.')
        else if (draft) setHint('이 탭에서 검색 조건을 찾을 수 없습니다. 희망 지역과 연수 목적을 다시 선택해주세요.')
        initialized.current = draft
      }
      show(r.data);fail('')
    }catch{if(n===generation.current){show(null);fail('소식을 확인하지 못했습니다. 다시 시도해주세요.')}}
  },[draft])
  useEffect(()=>{void load();return ()=>{generation.current++}},[load])
  usePageRefresh(load,busy)
  const name=district.trim().replace(/\s+/g,' ')
  const valid=validDistrict(name)
  async function save(action:'submit_privacy_request'|'set_lesson_interest',params:Record<string,string|null>,success:string){
    if(!feed||writing.current)return
    writing.current=true;generation.current++;setBusy(true);note('');fail('')
    try{
      const {error}=await supabase.rpc(action,params)
      if(error)throw Error(error.message)
      note(success)
      if (action === 'set_lesson_interest') {
        if (draft) forgetLocation(draft)
        setHint('')
        agree(false)
        setDistrict(params.area ? name : '')
        if (draft) {
          initialized.current = ''
          window.history.replaceState(null, '', sitePath('/updates') + window.location.hash)
          return // Updating the search params triggers load() with the clean URL.
        }
      }
      await load()
    }catch{fail('처리 결과를 확인할 수 없습니다. 새로 확인한 뒤 다시 시도해주세요.')}
    finally{writing.current=false;setBusy(false)}
  }
  function submit(e:FormEvent){
    e.preventDefault()
    if(agreed&&valid)void save('set_lesson_interest',{area:area+' '+name,purpose:topic,window_name:period},'희망 조건을 저장했습니다. 일치하는 수업이 공개되면 이 화면에 표시됩니다.')
  }
  const current=feed?.interest, q=feed?.privacy
  return <main className={s.wrap}>
    <span className={s.kicker}>YA TA　/　내 소식</span><h1>예약 소식과 지역 알림</h1>
    <p>예약 상태와 수업 전 알림을 이 화면에서 확인하세요. 화면을 열어 두면 30초마다 갱신합니다. 메일이나 문자는 발송하지 않습니다.</p>
    {message&&<div className={s.msg} role="status">{message}</div>}
    {error&&<div className={s.msg} role="alert">{error} <button onClick={()=>void load()}>다시 확인</button></div>}
    {visitor?<section className={s.card}><h2>지역 사전 신청</h2>
      {preview && <p role="status"><strong>선택한 조건 · {preview}</strong><br/>로그인 후 희망 시간대를 선택하고 신청을 마무리하세요.</p>}
      <p>로그인 후 시·군·구, 연수 목적, 희망 시간대를 등록하면 조건에 맞는 공개 수업을 모아서 볼 수 있습니다. 사전 신청으로 예약이 확정되지는 않습니다.</p>
      <div className={s.actions}><Link href={'/login?next='+encodeURIComponent(returnTo)}>로그인하고 신청하기</Link><Link href="/support#schedule">이메일로 문의하기</Link></div>
    </section>:!feed&&!error?<p>소식을 확인하고 있습니다.</p>:null}
    {feed&&<>
      <section className={s.card} aria-label="예약 소식">
        <div className={s.actions}>
          <h2>예약 소식</h2>
          {teaching && <Link href="/dashboard/instructor#instructor-bookings">담당 수업 관리</Link>}
          <Link href="/bookings">{teaching ? '수강생으로 예약한 수업' : '내 예약'}</Link>
        </div>
        {!feed.notices.length && <p>새 예약 소식이 없습니다. {teaching ? '담당 수업과 수업 기록은 교관센터에서 확인할 수 있습니다.' : '기존 예약은 내 예약에서 확인할 수 있습니다.'}</p>}
        <div aria-live="polite">{feed.notices.map(n=><div key={n.id} className={s.row}>
          <div><strong>{n.day} · {n.starts.slice(0,5)} · {n.topic}</strong><p>{describe(n)}</p></div>
          {n.audience==='teacher'?<Link href="/dashboard/instructor">교관센터</Link>:<Link href="/bookings">예약 확인</Link>}
        </div>)}</div>
      </section>
      <section className={s.card} id="interest"><h2>지역 사전 신청</h2>
        {current&&<div className={s.notice}><strong>{current.region} · {current.topic} · {periods[current.period]}</strong>
          {feed.matches.length?feed.matches.map(m=><Link key={m.id+m.day+m.starts} href={'/instructors/'+m.id+'?'+new URLSearchParams({date:m.day,time:m.starts,purpose:current.topic}).toString()}>
            {m.day} {m.starts.slice(0,5)} · {m.name} 교관 일정 보기</Link>):<p>아직 조건에 맞는 공개 일정이 없습니다.</p>}
          <button disabled={busy} onClick={()=>void save('set_lesson_interest',{area:null,purpose:null,window_name:null},'사전 신청을 해제했습니다.')}>사전 신청 해제</button>
        </div>}
        <p>신청은 계정당 한 건입니다. 조건을 변경하면 기존 신청을 대체합니다. 조건이 맞는 일정 중 빠른 순으로 최대 3개를 보여드립니다.</p>
        <form onSubmit={submit} className={s.card}>
          {hint && <p role="status">{hint}</p>}
          <div className={s.grid}>
            <label>시·도<select disabled={busy} value={area} onChange={e=>{setArea(e.target.value);setDistrict('')}}>{interestProvinces.map(x=><option key={x}>{x}</option>)}</select></label>
            <label>시·군·구<input disabled={busy} maxLength={24} required value={district} onChange={e=>setDistrict(e.target.value)}
              aria-invalid={!!name && !valid} aria-describedby="district-help" placeholder="성남시 분당구"/></label>
            <label>연수 목적<select value={topic} disabled={busy} onChange={e=>setTopic(e.target.value)}>{lessonTypes.map(([t])=><option key={t}>{t}</option>)}</select></label>
            <label>희망 시간대<select value={period} disabled={busy} onChange={e=>setPeriod(e.target.value)}>{Object.entries(periods).map(([k,t])=><option key={k} value={k}>{t}</option>)}</select></label>
          </div>
          <p id="district-help">{name && !valid ? '강남구 또는 성남시 분당구처럼 시·군·구 이름만 입력해주세요.' : '시·군·구까지만 입력하세요.'} 도로명, 상세 주소, 이름과 전화번호는 입력하지 마세요. 평일 오후는 낮 12시부터입니다.</p>
          <label className={s.check}><input type="checkbox" disabled={busy} checked={agreed} onChange={e=>agree(e.target.checked)}/>
            일정 안내와 지역별 수요 집계를 위해 계정 식별자·시군구·목적·시간대를 신청 해제 또는 탈퇴까지 보관하는 데 동의합니다. 선택 사항이며 동의하지 않아도 수업을 검색하고 예약할 수 있습니다.</label>
          <button className={s.main} disabled={busy||!valid||!agreed}>{current?'희망 조건 변경':'지역 알림 신청'}</button>
        </form>
      </section>
      <section className={s.card} id="privacy"><h2>개인정보 요청</h2>
        <p>신청 후 운영자가 본인 여부와 진행 중인 예약, 법령상 보존 대상을 확인합니다. 신청만으로 계정이나 기록이 삭제되지는 않습니다.</p>
        {q&&<strong>{dateTime(q.received_at)} · {privacyKinds[q.request_kind]} · {q.outcome?outcomes[q.outcome]:q.reviewed_at?'검토 중':'접수 완료'}</strong>}
        {(!q||q.outcome)&&<div className={s.actions}><label>요청 유형<select disabled={busy} value={kind} onChange={e=>setKind(e.target.value)}>
          {Object.entries(privacyKinds).map(([k,t])=><option key={k} value={k}>{t}</option>)}</select></label>
          <button disabled={busy} onClick={()=>{if(window.confirm(privacyKinds[kind as keyof typeof privacyKinds]+' 요청을 접수할까요?'))void save('submit_privacy_request',{kind},'운영자에게 검토 요청을 접수했습니다.')}}>검토 요청하기</button></div>}
        <Link href="/support#account">이메일로 문의하기</Link>
      </section>
    </>}
  </main>
}

function UpdatesRoute() {
  const params = useSearchParams()
  const value = params.get('draft') || ''
  const draft = /^[0-9a-f]{32}$/.test(value) ? value : ''
  return <UpdatesContent draft={draft}/>
}

export default function Updates() {
  return <Suspense fallback={<main className={s.wrap}>소식을 확인하고 있습니다.</main>}>
    <UpdatesRoute/>
  </Suspense>
}
