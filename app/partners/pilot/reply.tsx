'use client'

import { useState } from 'react'
import { Printer } from 'lucide-react'
import { SUPPORT_EMAIL } from '@/lib/support'
import s from './pilot.module.css'

export function PrintButton(){
  return <button type="button" onClick={()=>window.print()}><Printer size={16} aria-hidden="true"/>제휴안 인쇄 · PDF 저장</button>
}

const options = [
  ['수업 단위','2시간 단독 접수 가능','묶음 과정만 운영','단독 접수 여부 협의 필요'],
  ['교육 준비','소속 강사와 연수 차량 배정 가능','배정 조건 확인 필요'],
  ['수업 가능 시간대','평일 오전','평일 오후','평일 저녁','주말','시간 협의'],
] as const

export function PilotReply(){
  const [values,setValues]=useState<string[]>(['','',''])
  const [copied,setCopied]=useState('')
  const body = [
    '안녕하세요. 야타 도로연수 제휴 상담을 희망합니다.','',
    '학원명 (직접 입력)','운영 지역 (시·군·구만 입력)','',
    ...options.map(([label],i)=>label+' · '+(values[i] || '상담 시 확인')),
    '', '2시간 수강료와 추가 비용, 수업 장소 및 취소·환불 조건을 협의하고 싶습니다.',
  ].join('\n')
  const subject = '[YA TA] 운전학원 첫 도로연수 제휴 상담'
  const ready=values.some(Boolean)
  async function copy(){
    try {
      await navigator.clipboard.writeText(body)
      setCopied('상담 문구를 복사했습니다. 학원명과 운영 지역을 넣어 보내주세요.')
    } catch { setCopied('아래 상담 문구를 선택해 직접 복사해주세요.') }
  }
  return <section className={s.consult} id="consult" aria-labelledby="reply-title">
    <div className={s.toolbar}>
      <h2 id="reply-title">학원 상담 내용 정리하기</h2>
      <button type="button" disabled={!ready&&!copied} onClick={()=>{setValues(['','','']);setCopied('')}}>선택 초기화</button>
    </div>
    <p>아는 항목만 골라도 됩니다. 선택값은 이 화면에서만 사용하며 서버에 저장하지 않습니다.</p>
    <div className={s.fields}>{options.map(([label,...choices],index)=><label key={label}>{label}
      <select value={values[index]} onChange={event=>{
        const choice=event.target.value
        setValues(old=>old.map((value,i)=>i===index ? choice : value))
        setCopied('')
      }}>
        <option value="">상담 시 확인</option>
        {choices.map(item=><option key={item} value={item}>{item}</option>)}
      </select>
    </label>)}</div>
    {values[0]==='묶음 과정만 운영' && <p role="status" className={s.warning}>묶음 과정의 총액을 시간으로 나눠 단독 수업 가격으로 표시하지 않습니다. 별도 접수 가능 여부부터 협의합니다.</p>}
    <label className={s.draft}>상담 문구 미리보기
      <textarea readOnly rows={9} value={body} onFocus={e=>e.currentTarget.select()} />
    </label>
    <div className={s.actions}>
      <a href={'mailto:'+SUPPORT_EMAIL+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body)}>메일 초안 열기</a>
      <button type="button" onClick={()=>void copy()}>상담 문구 복사</button>
    </div>
    {copied && <p role="status">{copied}</p>}
    <p className={s.fine}>메일 앱에서 학원명과 운영 지역을 입력한 후 직접 보내주세요. 면허번호, 보험 서류, 신분증이나 수강생 명단을 첨부하지 마세요. 메일 앱이 열리지 않으면 {SUPPORT_EMAIL}으로 문의해주세요.</p>
  </section>
}
