'use client'

import { useRef, useState, type FormEvent } from 'react'
import { deskIssue, endTime, type Block, type Week } from '@/lib/dispatch'
import type { Save } from './settings'
import s from './desk.module.css'

const sources = {phone:'전화 예약',visit:'방문 예약',maintenance:'차량 정비'}
type Props = {day:string;week:Week;save:Save;disabled:boolean}

export function OutsideCalendar({day,week,save,disabled}:Props) {
  const [kind,choose]=useState<Block['source']>('phone')
  const [person,pick]=useState('')
  const [car,setCar]=useState('')
  const [start,setStart]=useState('')
  const [minutes,duration]=useState('120')
  const form=useRef<HTMLDetailsElement>(null)
  const repair=kind==='maintenance'
  const teachers=week.teachers||[]
  const teacher=teachers.find(t=>t.id===person)
  const options=week.vehicles.filter(v=>v.active && (repair || v.model===teacher?.model))
  const vehicle=options.find(v=>String(v.id)===car)
  const entries=(week.blocks||[]).filter(b=>b.day===day || (b.day<day && b.availableAt>day+' 00:00'))
  const issue = deskIssue({ day, start, minutes: Number(minutes), teacherId: repair ? null : person }, vehicle, week)
  const valid = !!vehicle && (repair || !!teacher) && !!start && !issue
  async function add(e:FormEvent) {
    e.preventDefault()
    if (!valid||disabled||!vehicle) return
    const ok=await save('desk_block',{car:vehicle.id,teacher:repair?null:person,service_day:day,start_label:start,
      length_minutes:+minutes,channel:kind},'외부 일정을 등록했습니다. 겹치는 시간은 공개되지 않습니다.')
    if(ok){setStart('');setCar('');if(form.current)form.current.open=false}
  }
  async function release(b:Block) {
    if(!disabled && window.confirm(b.day+' '+b.start+' '+sources[b.source]+' 일정을 해제할까요? 조건을 충족하면 다시 예약할 수 있습니다.'))
      await save('release_desk_block',{entry:b.id},'외부 일정을 해제했습니다.')
  }
  return <section className={s.sheet} aria-label="외부 일정">
    <div className={s.bar}><h2>외부 예약·정비</h2><span className={s.sub}>{entries.length}건</span></div>
    {entries.map(b=><div className={s.row} key={b.id}>
      <div><strong>{b.day<day?'전날 이동':b.start+' – '+endTime(b)} · {sources[b.source]}</strong>
        <p>{week.vehicles.find(v=>v.id===b.vehicle)?.label} {teachers.find(t=>t.id===b.teacherId)?.name} · {b.availableAt.slice(b.availableAt.startsWith(day)?11:5)}부터 사용 가능</p>
      </div>
      {Date.parse(b.availableAt.replace(' ','T')+'+09:00')>Date.now() &&
        <button type="button" disabled={disabled} onClick={()=>void release(b)}>일정 해제</button>}
    </div>)}
    <details ref={form} className={s.blockForm}>
      <summary>외부 일정 추가</summary>
      <form onSubmit={add}>
        <p>{day} · 학원에서 따로 받은 예약과 정비 시간을 등록하세요. 수강생 개인정보는 받지 않습니다.</p>
        <div className={s.filters}>
          <label>일정 구분<select value={kind} disabled={disabled} onChange={e=>{choose(e.target.value as Block['source']);pick('');setCar('')}}>
            {Object.entries(sources).map(([key,value])=><option key={key} value={key}>{value}</option>)}</select></label>
          {!repair && <label>외부 수업 교관<select value={teacher?.id||''} required disabled={disabled} onChange={e=>{pick(e.target.value);setCar('')}}>
            <option value="">교관 선택</option>{teachers.map(t=><option key={t.id} value={t.id}>{t.name} · {t.model}</option>)}</select></label>}
          <label>사용 차량<select required disabled={disabled||(!repair&&!teacher)} value={vehicle?car:''} onChange={e=>setCar(e.target.value)}>
            <option value="">차량 선택</option>{options.map(v=><option key={v.id} value={v.id}>{v.label} · {v.model}</option>)}</select></label>
          <label>시작 시각<input type="time" required value={start} disabled={disabled} onChange={e=>setStart(e.target.value)}/></label>
          <label>소요 시간(분)<input type="number" min="1" max="1440" required value={minutes} disabled={disabled} onChange={e=>duration(e.target.value)}/></label>
        </div>
        {issue && <p role="alert" className={s.alert}>{issue}</p>}
        <div className={s.bar}><p>{repair?'정비 시간만 차단합니다.':vehicle?'수업 종료 뒤 차량 이동 시간 '+vehicle.buffer+'분을 반영합니다.':'수업 종료 뒤 차량 이동 시간도 반영합니다.'}</p>
          <button className={s.primary} disabled={disabled||!valid}>외부 일정 등록</button></div>
      </form>
    </details>
  </section>
}
