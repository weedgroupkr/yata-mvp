'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CarFront, RotateCcw } from 'lucide-react'
import { koreaToday } from '@/lib/booking-time'
import { blockedCar, moveDay, type Lesson, type Week } from '@/lib/dispatch'
import { Appointment } from '../../academy/appointment'
import type { Save } from '../../academy/settings'
import s from '../../academy/desk.module.css'

export default function PracticePage() {
  const [day] = useState(() => moveDay(koreaToday(), 1))
  const [late, setLate] = useState(false)
  const [car, setCar] = useState<number|null>(null)
  const [version, setVersion] = useState(0)
  const model = '준중형 자동'
  const first:Lesson = {
    id:'example-a', day, start:'12:00', minutes:120, state:'confirmed', topic:'도심 주행',
    teacher:'가', teacherId:'demo-a', model, vehicle:1, revision:null, availableAt:day+' 14:20',
  }
  const second:Lesson = {
    id:'example-b', day, start:late?'14:20':'14:00', minutes:120, state:'requested', topic:'주차 연습',
    teacher:'나', teacherId:'demo-b', model, vehicle:car, revision:null,
    availableAt:car ? day+(late?' 16:40':' 16:20') : null,
  }
  const data:Week = {
    duty:'dispatcher', models:[model], lessons:[first,second],
    vehicles:[1,2].map(id=>({id,label:'연수 '+id+'호',model,active:true,buffer:20,revision:'demo'})),
  }

  // Keep practice entirely in the page. No dispatch API or browser storage is used.
  const practice:Save = async (action, params) => {
    if (action!=='dispatch_assign' || params.lesson!==second.id) return false
    const vehicle = data.vehicles.find(v=>v.id===params.vehicle)
    if (params.vehicle!==null && (!vehicle || blockedCar(vehicle,second,data.lessons))) return false
    setCar(vehicle?.id ?? null)
    return true
  }
  function reset(delay:boolean) {
    setCar(null)
    setLate(delay)
    setVersion(n=>n+1)
  }

  return <main className={'container section pageTop '+s.desk}>
    <header className={s.header}>
      <div><span className={s.kicker}><CarFront size={18} aria-hidden="true"/> 학원 센터 체험</span>
        <h1>다음 수업에 쓸 차를 골라보세요</h1></div>
      <button onClick={()=>reset(false)}><RotateCcw size={16} aria-hidden="true"/>처음부터</button>
    </header>
    <p className={s.help}>가상 교관과 차량을 사용하는 연습용 예약표입니다. 선택한 내용은 저장되지 않으며 실제 예약에 영향을 주지 않습니다.</p>
    <section className={s.sheet} aria-labelledby="practice-heading">
      <h2 id="practice-heading">두 번째 수업 시작 시각</h2>
      <div className={s.tabs}>
        <button aria-pressed={!late} onClick={()=>{if(late) reset(false)}}>14시 정각</button>
        <button aria-pressed={late} onClick={()=>{if(!late) reset(true)}}>14시 20분</button>
      </div>
      <p>연수 1호는 오후 2시에 수업이 끝나고 다음 장소까지 이동하는 데 20분이 걸려요.
        {late?' 이제 1호와 2호 모두 배정할 수 있어요.':' 오후 2시 수업에는 연수 2호를 배정해 보세요.'}</p>
    </section>
    <Appointment lesson={first} data={data} busy={false} enabled={false} save={practice}/>
    <Appointment key={version+'-'+car} lesson={second} data={data} busy={false} enabled save={practice}/>
    <p role="status" className={car?s.success:s.help}>{car
      ? '연수 '+car+'호를 배정했습니다. 수업은 아직 예약 요청 상태입니다. 담당 교관이 확인하면 예약이 확정됩니다.'
      : '두 번째 수업에서 차량을 선택하고 저장을 눌러보세요. 시작 시각을 바꾸면 배차가 초기화됩니다.'}</p>
    <div className={s.row}>
      <Link href="/partners">학원 제휴 안내로 돌아가기</Link>
      <Link href="/academy">학원 센터 열기 →</Link>
    </div>
  </main>
}
