export type LessonSlot = { lesson_date: string; start_time: string }
export type ScheduledLesson = LessonSlot & { duration_minutes: number }

export function koreaToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now)
}

export function isFutureSlot(slot: LessonSlot, now = Date.now()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(slot.lesson_date) ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d(?::00)?$/.test(slot.start_time)) return false
  const date = Date.parse(`${slot.lesson_date}T00:00:00Z`)
  if (!Number.isFinite(date) || new Date(date).toISOString().slice(0, 10) !== slot.lesson_date) return false
  const start = Date.parse(`${slot.lesson_date}T${slot.start_time.slice(0, 5)}:00+09:00`)
  return Number.isFinite(start) && start > now
}

export function hasLessonEnded(lesson: ScheduledLesson, now = Date.now()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lesson.lesson_date) ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d(?::00)?$/.test(lesson.start_time) ||
      !Number.isInteger(lesson.duration_minutes) || lesson.duration_minutes <= 0) return false
  const date = Date.parse(`${lesson.lesson_date}T00:00:00Z`)
  if (!Number.isFinite(date) || new Date(date).toISOString().slice(0, 10) !== lesson.lesson_date) return false
  const start = Date.parse(`${lesson.lesson_date}T${lesson.start_time.slice(0, 5)}:00+09:00`)
  const end = start + lesson.duration_minutes * 60_000
  return Number.isFinite(end) && end <= now
}

// create_booking_request accepts HH:MM and rejects lessons ending the next day.
export function bookableSlots<T extends LessonSlot>(rows: T[], now = Date.now()): T[] {
  return rows.filter(row => isFutureSlot(row, now) && row.start_time.slice(0, 5) < '22:00')
    .map(row => row.start_time.length === 5 ? row : { ...row, start_time: row.start_time.slice(0, 5) })
}

export function initialSelection(slots: LessonSlot[], date: string, time: string): LessonSlot {
  const available = date ? slots.filter(slot => slot.lesson_date === date) : slots
  const first = available[0]
  const exact = time && /^(?:[01]\d|2[0-3]):[0-5]\d(?::00)?$/.test(time)
    ? available.find(slot => slot.start_time === time.slice(0, 5)) : undefined
  if (time && !date) return { lesson_date: '', start_time: '' }
  return {
    lesson_date: first?.lesson_date ?? '',
    start_time: (time ? exact : first)?.start_time ?? '',
  }
}

export type InstructorChecks = {
  insurance_verified: boolean; dual_brake: boolean; licenses: string[]; base_price_2h: number
}

export function missingRequirements(instructor: InstructorChecks) {
  const missing: string[] = []
  if (instructor.insurance_verified !== true) missing.push('보험 확인')
  if (instructor.dual_brake !== true) missing.push('보조브레이크 등록')
  if (!(instructor.licenses?.length > 0)) missing.push('교육 가능 종별 등록')
  if (!(Number(instructor.base_price_2h) > 0)) missing.push('기본 2시간 가격 설정')
  return missing
}

export function canRequest(instructor: InstructorChecks) {
  return missingRequirements(instructor).length === 0
}

const lessonDay = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'short',
})

export function formatLessonDay(date: string) {
  return lessonDay.format(new Date(date + 'T00:00:00+09:00'))
}
