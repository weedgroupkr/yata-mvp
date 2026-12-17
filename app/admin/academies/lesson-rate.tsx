'use client'

import { useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import styles from './rate.module.css'

type Props = {
  coach: { id:string; name:string; base_price_2h:number }
  school?: {id:string; name:string; status:string}
  pending: boolean
  saved: (amount:number) => void
}

export function LessonRate({coach,school,pending,saved}:Props) {
  const [input,setInput] = useState('')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const writing = useRef(false)
  const amount = Number(input)
  const valid = /^\d+$/.test(input) && Number.isSafeInteger(amount) && amount>0 && amount<=2147483647
  const old = coach.base_price_2h
  const disabled = pending || busy || !school || school.status!=='active' || !Number.isInteger(old)
  async function save() {
    if (!school || disabled || !valid || amount===old || writing.current) return
    if (!window.confirm(school.name+' · '+coach.name+' 교관의 2시간 총액을 '+amount.toLocaleString('ko-KR')+'원으로 저장할까요? 기존 예약 금액은 유지됩니다.')) return
    writing.current=true
    setBusy(true)
    setError('')
    try {
      const {error} = await supabase.rpc('set_lesson_price',{school:school.id,coach:coach.id,expected:old,amount})
      if (!error) { saved(amount); return }
      if (error.message.includes('PENDING_REQUESTS')) setError('확정 대기 중인 예약 요청을 먼저 처리해주세요.')
      else if (error.message.includes('PRICE_STALE')) setError('다른 담당자가 요금을 변경했습니다. 새로고침 후 다시 확인해주세요.')
      else if (error.message.includes('ACADEMY_UNAVAILABLE')) setError('학원 소속과 제휴 기간을 확인해주세요.')
      else throw error
    } catch { setError('저장 결과를 확인할 수 없습니다. 새로고침 후 요금을 확인해주세요.') }
    finally {writing.current=false; setBusy(false)}
  }
  return <div className={styles.rate}>
    <div><strong>기본 2시간 · {old>0?old.toLocaleString('ko-KR')+'원':'미설정'}</strong>
      <p>학원과 합의한 필수 비용 포함 총액을 입력하세요. 저장 즉시 새 요청에 적용됩니다.</p></div>
    <label>2시간 요금 (원)
      <input aria-label={coach.name+' 2시간 요금 (원)'} type="text" inputMode="numeric" maxLength={10}
        value={input} onChange={e=>{setInput(e.target.value);setError('')}} disabled={disabled} placeholder="합의한 금액"/>
    </label>
    <button type="button" className="ghostBtn" disabled={disabled || !valid || old===amount}
      onClick={()=>void save()}>{busy?'저장 중…':'요금 저장'}</button>
    {(!school || school.status!=='active') && <small>학원을 운영 중으로 전환한 뒤 설정해주세요.</small>}
    {input && !valid && <small role="alert">0보다 큰 금액을 숫자만 입력해주세요.</small>}
    {error && <small role="alert">{error}</small>}
  </div>
}
