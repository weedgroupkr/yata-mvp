import type { BookingStatus } from './bookings'

export type Duty = 'admin' | 'manager' | 'dispatcher'
export type School = {id:string; name:string; duty:Duty; open:boolean}
export type Vehicle = {id:number; label:string; model:string; buffer:number; active:boolean; revision:string}
export type Member = {id:string; name:string|null; duty:'manager'|'dispatcher'; revision:string}
export type Lesson = {
  id:string; day:string; start:string; minutes:number; state:BookingStatus; topic:string
  held?:number|null; delayed?:boolean
  teacher:string; teacherId:string; model:string|null; vehicle:number|null; revision:string|null; availableAt:string|null
}
export type Block = {
  id:string; day:string; start:string; minutes:number; vehicle:number; availableAt:string
  teacherId:string|null; source:'phone'|'visit'|'maintenance'
}
export type Week = {teachers?:{id:string;name:string;model:string}[]; blocks?:Block[]; duty:Duty; vehicles:Vehicle[]; models:string[]; lessons:Lesson[]; members?:Member[]}
export const duties = {admin:'위드그룹 운영자', manager:'학원 관리자', dispatcher:'접수 직원'}
export const dayNames = ['월','화','수','목','금','토','일']

// Operate on civil dates. Timestamps returned by the fleet RPC are Seoul local time.
export function moveDay(ymd:string, offset:number) {
  const d = new Date(ymd + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate()+offset)
  return d.toISOString().slice(0,10)
}
export function monday(ymd:string) {
  return moveDay(ymd,-((new Date(ymd+'T00:00:00Z').getUTCDay()+6)%7))
}
export function lessonStart(l:Pick<Lesson,'day'|'start'>) {
  return Date.parse(l.day+'T'+l.start+'+09:00')
}
export function endTime(l:Pick<Lesson,'start'|'minutes'>) {
  const [h,m] = l.start.split(':').map(Number)
  const minutes=h*60+m+l.minutes
  return String(Math.floor(minutes/60)%24).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')
}
export function openLesson(l:Lesson) {
  return l.state==='requested' || l.state==='confirmed'
}
export function blockedCar(v:Vehicle, target:Lesson, lessons:Lesson[], blocks:Block[]=[]):string {
  if (!v.active) return '운행 중지'
  if (v.model!==target.model) return '차종 다름'
  const start=lessonStart(target), end=start+(target.minutes+v.buffer)*60000
  const conflict=lessons.some(other=>{
    if (other.id===target.id || (other.vehicle??other.held)!==v.id || other.state==='cancelled') return false
    const until=other.availableAt ? Date.parse(other.availableAt.replace(' ','T')+'+09:00')
      : lessonStart(other)+(other.minutes+v.buffer)*60000
    return start<until && lessonStart(other)<end
  })
  if (conflict) return '수업·이동 시간 겹침'
  return blocks.some(b=>b.vehicle===v.id && lessonStart(b)<end &&
    start<Date.parse(b.availableAt.replace(' ','T')+'+09:00')) ? '외부 예약·정비 시간 겹침' : ''
}

const messages:Record<string,string>={
  INVALID_BLOCK:'시작 시각과 소요 시간을 확인하세요. 일정을 날짜별로 나눠 등록해주세요.',
  TEACHER_CONFLICT:'담당 교관이 같은 시간 다른 수업에 배정되어 있습니다.',
  SCHOOL_ACCESS_DENIED:'학원 접근 권한이 변경되었습니다. 담당자에게 확인해주세요.',
  ADMIN_REQUIRED:'위드그룹 관리자만 직원 권한을 변경할 수 있습니다.',
  MANAGER_REQUIRED:'차량 등록과 운행 중지는 학원 관리자에게 요청해주세요.',
  VERIFIED_ACCOUNT_REQUIRED:'이메일 인증을 마친 기존 일반 회원의 연결 ID를 확인해주세요.',
  ALREADY_MEMBER:'이미 권한이 있습니다. 변경하려면 기존 권한을 먼저 해제해주세요.',
  DISPATCH_STALE:'다른 담당자가 먼저 처리했습니다. 최신 예약표를 확인해주세요.',
  VEHICLE_CONFLICT:'이미 다른 수업이나 이동 시간에 쓰는 차량입니다. 다른 차량을 선택해주세요.',
  VEHICLE_MODEL_MISMATCH:'담당 교관에 등록된 차종과 같은 운행 차량을 선택해주세요.',
  VEHICLE_IN_USE:'예정된 수업이나 이동 시간이 남아 있습니다. 먼저 다른 차량으로 바꿔주세요.',
  VEHICLE_EXISTS:'같은 이름의 차량이 이미 등록되어 있습니다.',
  INVALID_VEHICLE:'차량 이름과 이동 여유시간을 확인해주세요.',
  LESSON_STARTED:'시작 시각이 지난 수업은 배차를 수정할 수 없습니다.',
  REASSIGN_REQUIRED:'확정된 수업은 다른 차량으로 바로 교체해주세요.',
  ACADEMY_UNAVAILABLE:'제휴 기간이나 교관의 소속·공개 상태를 확인해주세요.',
}
export function dispatchError(message:string) {
  const code=Object.keys(messages).find(k=>message.includes(k))
  return code ? messages[code] : '처리 결과를 확인하지 못했습니다. 최신 목록을 확인한 뒤 다시 시도해주세요.'
}
