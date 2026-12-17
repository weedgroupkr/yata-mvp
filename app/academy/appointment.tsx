'use client'

import { useState } from 'react'
import { bookingStatusLabels } from '@/lib/bookings'
import { blockedCar, endTime, lessonStart, openLesson, type Lesson, type Week } from '@/lib/dispatch'
import type { Save } from './settings'
import s from './desk.module.css'

export function Appointment({lesson:l, data, save, busy, enabled}:{
  lesson:Lesson; data:Week; save:Save; busy:boolean; enabled:boolean
}) {
  const [selected,setSelected] = useState('')
  const current = data.vehicles.find(v=>v.id===l.vehicle)
  const candidate = data.vehicles.find(v=>String(v.id)===selected)
  const held = data.vehicles.find(v=>v.id===l.held)
  const writable = enabled && openLesson(l) && lessonStart(l)>Date.now()
  const canRelease = !!current && l.state==='requested'
  const blocked = candidate && blockedCar(candidate,l,data.lessons,data.blocks)
  const apply = async () => {
    if (!writable || busy || blocked || (!candidate && !(canRelease && selected==='release'))) return
    const car = candidate?.id ?? null
    const ok = await save('dispatch_assign', {lesson:l.id,vehicle:car,expected:l.revision,expected_state:l.state},
      car===null?'배차를 해제했습니다.':'차량 배정을 저장했습니다. 예약 상태는 그대로입니다.')
    if (ok) setSelected('')
  }
  return <article className={s.lesson} aria-label={l.start.slice(0,5)+' '+l.teacher+' 교관'}>
    <div className={s.when}><strong>{l.start.slice(0,5)} – {endTime(l)}</strong>
      <span className={s.badge} data-state={l.state}>{bookingStatusLabels[l.state]}</span></div>
    <div className={s.description}>
      <h3>{l.teacher} 교관 · {l.topic}</h3>
      <p>{l.model || '차종 미등록'} · {l.minutes}분</p>
      {current ? <p className={s.assigned}>{current.label} 배정{l.availableAt && ' · '+l.availableAt.slice(l.availableAt.startsWith(l.day)?11:5)+'부터 사용 가능'}</p>
        : openLesson(l) && <p className={s.pending}>{held?held.label+' 임시 확보 · 배차 필요':'미배차'}</p>}
      {l.delayed && <p className={s.pending}>확인 필요 · 응답 지연 또는 수업 임박</p>}
    </div>
    {writable && <div className={s.actions}>
      <select aria-label={l.teacher+' 교관 배차 차량'} value={selected} disabled={busy}
        onChange={e=>setSelected(e.target.value)}>
        <option value="">{current?'교체할 차량':'배정할 차량'}</option>
        {data.vehicles.filter(v=>v.id!==l.vehicle && v.active).map(v=>{
          const reason=blockedCar(v,l,data.lessons,data.blocks)
          return <option key={v.id} value={v.id} disabled={!!reason}>
            {v.label} · {reason || (held?.id===v.id?'임시 확보':'이동 '+v.buffer+'분')}</option>
        })}
        {canRelease && <option value="release">배차 해제</option>}
      </select>
      <button className={s.primary} disabled={busy || !selected || !!blocked || (!candidate && selected!=='release')}
        onClick={()=>void apply()}>{selected==='release'?'해제':'저장'}</button>
    </div>}
  </article>
}
