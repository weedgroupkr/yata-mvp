'use client'
import { useState, type FormEvent } from 'react'
import { duties, type Member, type School, type Vehicle, type Week } from '@/lib/dispatch'
import s from './desk.module.css'

export type Save = (action:'desk_block'|'release_desk_block'|'dispatch_assign'|'dispatch_member'|'dispatch_vehicle',
  params:Record<string,string|number|boolean|null>,success:string)=>Promise<boolean>

export function Fleet({data,save,disabled}:{data:Week;save:Save;disabled:boolean}) {
  const [label,name]=useState('')
  const [model,pick]=useState('')
  const [gap,change]=useState(20)
  const selected=data.models.includes(model)?model:''
  async function submit(event:FormEvent) {
    event.preventDefault()
    if(disabled || !selected || !label.trim())return
    if(!data.vehicles.some(v=>v.active) && !window.confirm('첫 운행 차량을 등록할까요? 수강생에게 같은 차종의 수업 일정이 공개될 수 있습니다.')) return
    if(await save('dispatch_vehicle',{vehicle:null,display_label:label.trim(),model_name:selected,
      gap,enabled:true,expected:null},'운행 차량을 등록했습니다.')){name('');pick('');change(20)}
  }
  async function toggle(v:Vehicle) {
    if(disabled)return
    const last=v.active && data.vehicles.filter(item=>item.active).length===1
    const warn=last?'마지막 차량을 중지하면 운행 재개 전까지 새 수업을 확정할 수 없습니다. ':''
    if(!window.confirm(warn+v.label+' 운행을 '+(v.active?'중지':'재개')+'할까요?'))return
    await save('dispatch_vehicle',{vehicle:v.id,display_label:null,model_name:null,gap:null,enabled:!v.active,
      expected:v.revision},v.active?'차량 운행을 중지했습니다.':'운행을 재개했습니다.')
  }
  return <>
    <section className={s.sheet}>
      <h2>교육 차량 등록</h2>
      <p>실제 차량 한 대에 이름 하나만 등록하세요. 차량번호와 개인정보는 입력하지 마세요.</p>
      {!data.models.length?<p className={s.help}>소속 교관과 교육 차종을 먼저 등록해주세요.</p>:
        <form onSubmit={submit} className={s.fields}>
          <label>차량 이름<input required maxLength={30} value={label} onChange={e=>name(e.target.value)}
            placeholder="예) 연수 1호" disabled={disabled}/></label>
          <label>교관 등록 차종<select required value={selected} onChange={e=>pick(e.target.value)} disabled={disabled}>
            <option value="">차종 선택</option>
            {data.models.map(m=><option key={m} value={m}>{m}</option>)}
          </select></label>
          <label>수업 후 이동 여유<select value={gap} onChange={e=>change(Number(e.target.value))} disabled={disabled}>
            {[0,10,15,20,30,45,60,90].map(n=><option key={n} value={n}>{n}분</option>)}
          </select></label>
          <button type="submit" className={s.primary} disabled={disabled || !selected || !label.trim()}>차량 등록</button>
        </form>}
      <p className={s.help}>첫 수업부터 차량을 배정한 뒤 교관이 확정합니다. 수업과 이동 시간이 겹치는 차량은 선택할 수 없습니다.</p>
    </section>
    <section className={s.sheet}>
      <h2>보유 차량 {data.vehicles.length}대</h2>
      {data.vehicles.map(v=><div className={s.row} key={v.id}>
        <div><strong>{v.label} · {v.model}</strong><p>{v.active?'운행 중':'운행 중지'} · 이동 {v.buffer}분</p></div>
        <button type="button" className={s.secondary} onClick={()=>void toggle(v)} disabled={disabled}>{v.active?'운행 중지':'운행 재개'}</button>
      </div>)}
    </section>
  </>
}

export function Staff({data,save,school,busy}:{data:Week;save:Save;school:School;busy:boolean}) {
  const [id,setId]=useState('')
  const [role,setRole]=useState<Member['duty']>('dispatcher')
  const [verified,verify]=useState(false)
  function clear(){setId('');setRole('dispatcher');verify(false)}
  async function submit(e:FormEvent){
    e.preventDefault()
    if(!verified || !id.trim() || busy || !school.open)return
    if(!window.confirm(school.name+'에 '+id.trim()+' 계정을 '+duties[role]+'으로 연결할까요? 지금부터 이 학원 예약표를 볼 수 있습니다.'))return
    if(await save('dispatch_member',{account:id.trim(),duty_name:role,expected:null},'직원 권한을 등록했습니다.'))clear()
  }
  async function revoke(m:Member){
    if(!window.confirm(school.name+'의 '+(m.name || '직원')+' 계정에서 예약표 접근 권한을 해제할까요?'))return
    await save('dispatch_member',{account:m.id,duty_name:'revoke',expected:m.revision},'접근 권한을 해제했습니다.')
  }
  return <>
    <section className={s.sheet}>
      <h2>직원 연결</h2>
      <p>위드그룹 관리자가 소속과 본인을 확인한 뒤 이메일 인증을 마친 기존 회원의 연결 ID를 입력합니다. 초대 메일은 보내지 않습니다.</p>
      <form onSubmit={submit}>
        <div className={s.fields}>
          <label>회원 연결 ID<input required autoComplete="off" value={id} maxLength={36} disabled={busy || !school.open}
            placeholder="직원의 학원 센터에서 확인" onChange={e=>{setId(e.target.value);verify(false)}}
            pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"/></label>
          <label>직원 역할<select value={role} disabled={busy || !school.open}
            onChange={e=>{setRole(e.target.value as Member['duty']);verify(false)}}>
            <option value="dispatcher">접수 직원</option><option value="manager">학원 관리자</option>
          </select></label>
        </div>
        <p className={s.help}>접수 직원은 예약표 조회와 배차를 할 수 있습니다. 학원 관리자는 차량 등록과 운행 상태 관리도 할 수 있습니다.</p>
        <label className={s.confirm}><input type="checkbox" checked={verified} required disabled={busy || !school.open}
          onChange={e=>verify(e.target.checked)}/>{school.name} 소속과 계정, 역할을 확인했습니다.</label>
        <button type="submit" className={s.primary} disabled={busy || !school.open || !verified || !id.trim()}>직원 연결</button>
      </form>
    </section>
    <section className={s.sheet}><h2>접근 가능한 직원 {data.members?.length || 0}명</h2>
      {data.members?.map(m=><div key={m.id} className={s.row}>
        <div><strong>{m.name || '이름 미등록'} · {duties[m.duty]}</strong><p>연결 ID 끝자리 {m.id.slice(-8)}</p></div>
        <button type="button" className={s.secondary} disabled={busy} onClick={()=>void revoke(m)}>권한 해제</button>
      </div>)}
    </section>
  </>
}
