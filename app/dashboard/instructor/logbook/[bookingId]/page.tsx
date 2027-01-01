'use client'

import { formatMinutes, teachingMinutes, validMinutes } from '@/lib/lesson-minutes'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { loginLink } from '@/lib/navigation'
import { supabase } from '@/lib/supabase'

type Booking = {
  id: string
  lesson_type: string
  lesson_date: string
  start_time: string
  duration_minutes: number
  pickup_text: string
  status: string
}

type Instructor = {
  id: string
  name: string
  vehicle: string
}

const skillItems = [
  ['basic_control', '기본 조작'], ['lane_keeping', '차선 유지'], ['lane_change', '차선 변경'],
  ['parking', '주차'], ['highway', '고속도로'], ['night_driving', '야간주행'],
] as const
type SkillKey = typeof skillItems[number][0]
type SkillState = Partial<Record<SkillKey, number>>

export default function InstructorLogbookPage() {
  const bookingId = useParams().bookingId as string
  return <LessonEditor key={bookingId} bookingId={bookingId} />
}

function LessonEditor({ bookingId }: { bookingId: string }) {
  const router = useRouter()

  const [booking, setBooking] = useState<Booking | null>(null)
  const [instructor, setInstructor] = useState<Instructor | null>(null)

  const [minutes, setMinutes] = useState('')
  const [note, setNote] = useState('')
  const [nextGoal, setNextGoal] = useState('')

  const [skills, setSkills] = useState<SkillState>({})
  const [saved, setSaved] = useState(false)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [savedLog, setSavedLog] = useState<{minutes:number;instructor_note:string;next_goal:string|null}|null>(null)

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true)
        setError('')

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError && userError.name !== 'AuthSessionMissingError' && userError.status !== 401) {
          setError('로그인 상태를 확인할 수 없습니다. 잠시 후 다시 시도해주세요.')
          return
        }
        if (!user) {
          router.replace(loginLink('/dashboard/instructor/logbook/' + encodeURIComponent(bookingId)))
          return
        }

        const {
          data: instructorData,
          error: instructorError,
        } = await supabase
          .from('instructors')
          .select('id, name, vehicle')
          .eq('user_id', user.id)
          .maybeSingle()

        if (instructorError) {
          setError('교관 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.')
          return
        }

        if (!instructorData) {
          setError('현재 계정에 연결된 교관 프로필이 없습니다.')
          return
        }

        setInstructor(instructorData)

        const {
          data: bookingData,
          error: bookingError,
        } = await supabase
          .from('bookings')
          .select('id,lesson_type,lesson_date,start_time,duration_minutes,pickup_text,status')
          .eq('id', bookingId)
          .eq('instructor_id', instructorData.id)
          .maybeSingle()

        if (bookingError) {
          setError('예약 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.')
          return
        }

        if (!bookingData) {
          setError('해당 예약을 찾을 수 없습니다.')
          return
        }

        if (bookingData.status !== 'completed') {
          setError('수업 완료된 예약만 Logbook을 작성할 수 있습니다.')
          return
        }

        const { data: existingLog, error: logError } = await supabase.from('lesson_logs')
          .select('minutes,instructor_note,next_goal').eq('booking_id', bookingId).maybeSingle()
        if (logError) { setError('저장된 수업 기록을 확인하지 못했습니다. 다시 확인해주세요.'); return }
        setSavedLog(existingLog)
        setBooking(bookingData as Booking)

        if (bookingData.duration_minutes) {
          setMinutes(String(teachingMinutes(bookingData.duration_minutes)))
        }
      } catch (err) {
        console.error(err)
        setError('Logbook 정보를 불러오는 중 오류가 발생했습니다.')
      } finally {
        setLoading(false)
      }
    }

    if (bookingId) {
      loadData()
    }
  }, [bookingId, router])

  async function handleSave() {
    if (!booking || !instructor || booking.id !== bookingId || saving || saved) return

    if (!validMinutes(minutes, booking.duration_minutes)) {
      setMessage('실제 교육시간을 1분부터 예약 시간 이내의 정수로 입력해주세요.')
      return
    }
    if (!note.trim()) {
      setMessage('교관 코멘트를 입력해주세요.')
      return
    }

    setSaving(true)
    setMessage('')

    try {
      const skillRows = skillItems.flatMap(([skill_key]) => {
        const score = skills[skill_key]
        return score === undefined ? [] : [{ skill_key, score }]
      })

      const { error: skillError } = await supabase.rpc('create_lesson_log', {
        target_booking_id: booking.id,
        lesson_minutes: Number(minutes),
        note_text: note.trim(),
        next_goal_text: nextGoal.trim(),
        skills: skillRows,
      })

      if (skillError) {
        setMessage((skillError.message || '').includes('이미 이 수업의 Logbook') ? '이미 이 수업의 Logbook이 저장되어 있습니다.' : 'Logbook을 저장하지 못했습니다. 입력 내용을 확인한 뒤 다시 시도해주세요.')
        return
      }

      setSaved(true)
      setMessage('Logbook이 저장되었습니다.')

      setTimeout(() => {
        router.push('/dashboard/instructor')
      }, 1000)
    } catch (err) {
      console.error(err)
      setMessage('Logbook 저장 중 오류가 발생했습니다.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <main className="container section pageTop">
        <div className="panel">
          Logbook 정보를 불러오는 중...
        </div>
      </main>
    )
  }

  if (error) {
    return (
      <main className="container section pageTop">
        <div className="panel">
          <strong>Logbook 오류</strong>
          <p>{error}</p>
          <button type="button" onClick={() => router.push('/dashboard/instructor')}>대시보드로 돌아가기</button>
        </div>
      </main>
    )
  }

  if (!booking || !instructor) {
    return null
  }

  if (savedLog) return <main className="container section pageTop narrow"><section className="panel">
    <h1>저장된 수업 기록</h1><p>{booking.lesson_date} · {booking.start_time} · {formatMinutes(savedLog.minutes)}</p>
    <h2>교관 코멘트</h2><p>{savedLog.instructor_note}</p>
    {savedLog.next_goal && <><h2>다음 수업 목표</h2><p>{savedLog.next_goal}</p></>}
    <p>이 수업의 Logbook은 이미 저장되어 있습니다. 정정이 필요하면 고객 문의로 알려주세요.</p>
    <div className="supportLinks"><Link href="/dashboard/instructor">대시보드로 돌아가기</Link><Link href="/support">고객 문의</Link></div>
  </section></main>

  return (
    <main className="container section pageTop">
      <div
        style={{
          maxWidth: 820,
          margin: '0 auto',
        }}
      >
        <div className="pageTitle">
          <span>YA TA LOGBOOK</span>

          <h1>수업 기록 작성</h1>

          <p>
            수업 내용을 기록하면 학습자의 YA TA Logbook에
            누적됩니다.
          </p>
        </div>

        <section
          className="panel"
          style={{
            marginTop: 28,
            marginBottom: 18,
          }}
        >
          <h3>{booking.lesson_type}</h3>

          <p>
            {booking.lesson_date} · {booking.start_time}
          </p>

          <p>
            {booking.pickup_text} ·{' '}
            {instructor.vehicle}
          </p>

          <p>
            담당 교관: {instructor.name}
          </p>
        </section>

        <section
          className="panel"
          style={{
            display: 'grid',
            gap: 24,
          }}
        >
          <label>
            <div
              style={{
                fontWeight: 700,
                marginBottom: 8,
              }}
            >
              실제 교육시간 (분)
            </div>
            <input aria-label="실제 교육시간 (분)" type="number" inputMode="numeric"
              min={1} max={booking.duration_minutes} step={1} required
              value={minutes} disabled={saving || saved}
              onChange={e => setMinutes(e.target.value)}
              aria-describedby="teaching-note"
              style={{width:'100%', padding:13, borderRadius:10, border:'1px solid #aaa'}} />
            <p className="helper" id="teaching-note">
              예약 {formatMinutes(booking.duration_minutes)} · 기본 교육 {teachingMinutes(booking.duration_minutes)}분.
              휴식 시간을 빼고 직접 교육한 시간을 확인해주세요.
              {validMinutes(minutes, booking.duration_minutes) && <strong> 기록할 시간 {formatMinutes(Number(minutes))}</strong>}
            </p>
          </label>

          <div>
            <h3>운전 숙련도</h3>

            <p className="helper">이번에 연습한 항목만 평가해주세요. 미평가는 평균에 포함되지 않으며 코멘트만 저장해도 됩니다.</p>
            <div className="skillChoices">
              {skillItems.map(([key, label]) => (
                <label key={key}>{label}
                  <select aria-label={label} value={skills[key] ?? ''} disabled={saving || saved}
                    onChange={e => {
                      const value = e.currentTarget.value
                      setSkills(current => ({ ...current, [key]: value === '' ? undefined : Number(value) }))
                    }}>
                    <option value="">미평가</option>
                    {Array.from({length: 11}, (_, n) => n * 10).map(value =>
                      <option key={value} value={value}>{value}%</option>)}
                  </select>
                </label>
              ))}
            </div>
          </div>

          <label>
            <div
              style={{
                fontWeight: 700,
                marginBottom: 8,
              }}
            >
              교관 코멘트
            </div>

            <textarea
              value={note}
              onChange={(e) =>
                setNote(e.target.value)
              }
              rows={5}
              placeholder="예: 차선 유지가 안정적이며 차선 변경 전 후방 확인을 조금 더 연습할 필요가 있습니다."
              style={{
                width: '100%',
                padding: 14,
                borderRadius: 10,
                border: '1px solid #ddd',
                resize: 'vertical',
              }}
            />
          </label>

          <label>
            <div
              style={{
                fontWeight: 700,
                marginBottom: 8,
              }}
            >
              다음 수업 목표
            </div>

            <textarea
              value={nextGoal}
              onChange={(e) =>
                setNextGoal(e.target.value)
              }
              rows={3}
              placeholder="예: 평행주차와 자동차전용도로 진입 연습"
              style={{
                width: '100%',
                padding: 14,
                borderRadius: 10,
                border: '1px solid #ddd',
                resize: 'vertical',
              }}
            />
          </label>

          <button
            type="button"
            className="primaryBtn full"
            disabled={saving || saved}
            onClick={handleSave}
          >
            {saving
              ? '저장 중...'
              : 'Logbook 저장'}
          </button>

          {message && (
            <p
              style={{
                margin: 0,
                fontWeight: 700,
              }}
            >
              {message}
            </p>
          )}
        </section>
      </div>
    </main>
  )
}
