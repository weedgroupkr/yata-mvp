'use client'

import Link from 'next/link'
import {useCallback,useEffect,useRef,useState} from 'react'
import {useRouter} from 'next/navigation'
import {supabase} from '@/lib/supabase'
import {usePageRefresh} from '@/lib/use-page-refresh'
import {periods,privacyKinds,dateTime} from '@/lib/lesson-inbox'
import s from '@/components/operations.module.css'

type Ticket={id:string;email:string|null;received_at:string;reviewed_at:string|null;request_kind:keyof typeof privacyKinds}
type Summary={
  members:number;newMembers:number;available:number;upcoming:number;urgent:number;unassigned:number;unresolved:number
  sales:{all:number;confirmed:number;complete:number;cancelled:number;amount:number}
  demand:{region:string;period:keyof typeof periods;topic:string;total:number}[]
  schools:{name:string;expires_on:string|null;status:string;counts:number;complete:number;amount:number}[]
  pendingPrivacy:number;requests:Ticket[]
}
const amount=(v:number)=>v.toLocaleString('ko-KR')+'원'
const ratio=(n:number,d:number)=>d?(100*n/d).toFixed(1)+'%':'–'

export default function Overview(){
  const router=useRouter()
  const [data,show]=useState<Summary|null>(null),[issue,fail]=useState(''),[note,tell]=useState('')
  const [busy,setBusy]=useState(false),[checked,stamp]=useState('')
  const serial=useRef(0),writing=useRef(false)
  const load=useCallback(async()=>{
    const id=++serial.current
    try{
      const {data:{user}}=await supabase.auth.getUser()
      if(id!==serial.current)return
      if(!user){show(null);router.replace('/login?next=%2Fadmin%2Foverview');return}
      const res=await supabase.rpc('ops_overview')
      if(id!==serial.current)return
      if(res.error||!res.data?.sales)throw Error(res.error?.message||'')
      show(res.data);stamp(dateTime(new Date().toISOString()));fail('')
    }catch(e){
      if(id===serial.current){show(null);fail(String(e).includes('ADMIN_REQUIRED')?'운영 관리자만 확인할 수 있습니다.':'운영 현황을 불러오지 못했습니다. 다시 확인해주세요.')}
    }
  },[router])
  useEffect(()=>{void load();return ()=>{serial.current++}},[load])
  usePageRefresh(load,busy)
  async function review(q:Ticket,step:'review'|'processed'|'retained'){
    if(writing.current)return
    if(step!=='review'&&!window.confirm(step==='processed'?'본인 확인과 요청 처리를 실제로 마치셨나요? 이 버튼은 처리 결과만 기록합니다.':'보관 근거와 기간을 확인하고 실제로 분리 보관했나요? 이 버튼은 검토 결과만 기록합니다.'))return
    writing.current=true;setBusy(true);serial.current++;tell('')
    try{
      const {error}=await supabase.rpc('review_privacy_request',{ticket:q.id,step})
      if(error)throw Error()
      tell(step==='review'?'검토를 시작했습니다.':'검토 결과를 기록했습니다.')
    }catch{tell('기록 여부를 확인하지 못했습니다. 최신 상태를 확인해주세요.')}
    finally{await load();writing.current=false;setBusy(false)}
  }
  const a=data?.sales
  return <main className={s.wrap}>
    <span className={s.kicker}>YA TA　/　운영자</span><h1>운영 현황</h1>
    <p>한국시간 기준 {checked&&'· '+checked+' 확인'}</p>
    <div className={s.actions}><Link href="/admin/bookings">예약 관리</Link><Link href="/admin/academies">제휴 학원</Link><Link href="/academy">배차 센터</Link>
      <button disabled={busy} onClick={()=>void load()}>새로 확인</button></div>
    {issue&&<div role="alert" className={s.msg}>{issue}</div>}
    {note&&<div role="status" className={s.msg}>{note}</div>}
    {data&&a?<>
      <section className={s.card}>
        <h2>오늘 확인할 일</h2>
        <div className={s.stats}>{[['오늘 확정 수업',data.upcoming],['미배차 요청',data.unassigned],['지연·임박 요청',data.urgent],['종료 후 미처리',data.unresolved],['예약 가능 시간',data.available],['개인정보 요청',data.pendingPrivacy]].map(([label,value])=>
          <div key={label}><small>{label}</small><strong>{value}건</strong></div>)}</div>
        <p>미확정 요청은 접수 후 24시간이 지났거나 수업까지 2시간 이하이면 표시합니다. 자동 취소하지 않습니다. 한 예약이 여러 항목에 포함될 수 있습니다.</p>
        <Link href="/admin/bookings">예약별 상태와 연락 이력 확인 →</Link>
      </section>
      <section className={s.card}><h2>최근 30일 접수 실적</h2>
        <div className={s.stats}>{[['전체 회원',data.members+'명'],['신규 회원',data.newMembers+'명'],['예약 요청',a.all+'건'],['확정·완료 비율',ratio(a.confirmed,a.all)],['취소 비율',ratio(a.cancelled,a.all)],['수업 완료',a.complete+'건'],['완료 예약 금액',amount(a.amount)]].map(([l,v])=><div key={l}><small>{l}</small><strong>{v}</strong></div>)}</div>
        <p>오늘을 포함한 30일 동안 접수된 예약의 현재 상태입니다. 완료 금액은 예약 당시 요금의 합계입니다. 학원의 실제 수납액이나 회사 매출과 다를 수 있습니다.</p>
        {!data.schools.length&&<p>등록된 제휴 학원이 없습니다.</p>}
        {data.schools.map((x,i)=><div key={i} className={s.row}><div><strong>{x.name}</strong>
          <p>계약 종료 {x.expires_on||'미지정'} · 접수 {x.counts}건 · 완료 {x.complete}건</p></div><strong>{amount(x.amount)}</strong></div>)}
      </section>
      <section className={s.card}><h2>지역별 사전 신청</h2>
        <p>현재 등록된 희망 조건을 회원당 한 건씩 집계합니다. 연락처는 표시하지 않습니다.</p>
        {!data.demand.length&&<p>아직 신청이 없습니다.</p>}
        {data.demand.map((d,i)=><div className={s.row} key={i}><div><strong>{d.region}</strong><p>{d.topic} · {periods[d.period]}</p></div><strong>{d.total}명</strong></div>)}
      </section>
      <section className={s.card}><h2>개인정보 요청 · {data.pendingPrivacy}건</h2>
        <p>오래된 요청부터 최대 50건을 표시합니다. 본인 확인, 법정 보존 여부 심사와 실제 처리는 별도로 진행하세요. 아래 버튼은 검토 이력만 남기며 계정과 데이터를 삭제하지 않습니다.</p>
        {data.requests.map(q=><div className={s.row} key={q.id}><div><strong>{privacyKinds[q.request_kind]} · {q.reviewed_at?'검토 중':'접수'}</strong>
          <p>{q.email||'회원 확인 필요'} · {dateTime(q.received_at)}</p></div>
          {q.reviewed_at?<div className={s.actions}><button disabled={busy} onClick={()=>void review(q,'retained')}>분리 보관 기록</button>
            <button className={s.main} disabled={busy} onClick={()=>void review(q,'processed')}>처리 완료 기록</button></div>:
            <button disabled={busy} onClick={()=>void review(q,'review')}>검토 시작</button>}</div>)}
      </section>
    </>:!issue&&<p>운영자 권한을 확인하고 있습니다.</p>}
  </main>
}
