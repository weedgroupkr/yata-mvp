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

type TimeRange = Pick<Lesson, 'day' | 'start' | 'minutes'> & { teacherId: string | null; id?: string }

// Match the desk's half-open time ranges. Existing reservations keep the
// original release time even if the vehicle's buffer has since changed.
function collision(vehicle: Vehicle, target: TimeRange, lessons: Lesson[], blocks: Block[]) {
  const start = lessonStart(target)
  const end = start + (target.minutes + (target.teacherId ? vehicle.buffer : 0)) * 60_000
  const overlaps = (entry: Lesson | Block, sameCar: boolean) => {
    const from = lessonStart(entry)
    const until = entry.availableAt
      ? Date.parse(entry.availableAt.replace(' ', 'T') + '+09:00')
      : from + (entry.minutes + (sameCar ? vehicle.buffer : 0)) * 60_000
    return from < end && start < until
  }
  for (const lesson of lessons) {
    if (lesson.id === target.id || lesson.state === 'cancelled') continue
    const sameCar = (lesson.vehicle ?? lesson.held) === vehicle.id
    if ((sameCar || lesson.teacherId === target.teacherId) && overlaps(lesson, sameCar)) {
      return sameCar ? '수업·이동 시간 겹침' : '교관 수업·이동 시간 겹침'
    }
  }
  for (const block of blocks) {
    const sameCar = block.vehicle === vehicle.id
    if ((sameCar || (target.teacherId && block.teacherId === target.teacherId)) && overlaps(block, sameCar)) {
      return sameCar ? '외부 예약·정비 시간 겹침' : '교관 외부 예약 시간 겹침'
    }
  }
  return ''
}

export function blockedCar(v:Vehicle, target:Lesson, lessons:Lesson[], blocks:Block[]=[]):string {
  if (!v.active) return '운행 중지'
  if (v.model!==target.model) return '차종 다름'
  return collision(v, target, lessons, blocks)
}

// Preview known conflicts only. The database checks the latest calendar at save.
export function deskIssue(target: TimeRange, vehicle: Vehicle | undefined, week: Week, now = Date.now()) {
  const { start, minutes } = target
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) return '소요 시간은 1분부터 1,440분까지 입력해주세요.'
  if (!start) return ''
  const begins = lessonStart(target)
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(start) || !Number.isFinite(begins)) return '시작 시각을 확인해주세요.'
  if (begins < Math.floor(now / 60_000) * 60_000) return '이미 지난 시간입니다. 한국시간 기준으로 다시 선택해주세요.'
  const [hour, minute] = start.split(':').map(Number)
  if (hour * 60 + minute + minutes > 1440) return '자정을 넘는 일정은 날짜별로 나눠 등록해주세요.'
  if (!vehicle) return ''
  const reason = collision(vehicle, target, week.lessons, week.blocks ?? [])
  return reason ? reason + ' · 차량, 교관 또는 시간을 다시 선택해주세요.' : ''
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
