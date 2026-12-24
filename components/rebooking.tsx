'use client'

import Link from 'next/link'
import { RotateCcw } from 'lucide-react'
import { useMemo } from 'react'
import { usePublicSchedule } from '@/lib/use-public-schedule'
import { LocationLink } from './location-link'

type PastLesson = { instructor: { id: string } | null }

export function useRebooking(lessons: PastLesson[], enabled: boolean) {
  // A historical instructor can still be visible after leaving the public catalog.
  // The public schedule checks current approval, academy, vehicle and future availability.
  const target = useMemo(() => {
    if (!enabled) return null
    const ids = new Set(lessons.flatMap(row => row.instructor?.id ? [row.instructor.id] : []))
    return ids.size ? Array.from(ids) : null
  }, [lessons, enabled])
  const { slots, status } = usePublicSchedule(target)
  const available = useMemo(() => new Set(slots.map(row => row.instructor_id)), [slots])
  return { status, available }
}

export function RebookingLink({ schedule, instructor, purpose, pickup, logbook = false }: {
  schedule: ReturnType<typeof useRebooking>
  instructor: PastLesson['instructor']
  purpose?: string
  pickup?: string
  logbook?: boolean
}) {
  const style = logbook ? { className: 'primaryBtn', style: { marginTop: 14 } } : {}
  if (instructor && schedule.status === 'loading') return <small>예약 가능 시간 확인 중…</small>
  if (!instructor || !schedule.available.has(instructor.id)) {
    return <>
      <small>{schedule.status === 'error' ? '예약 가능 시간을 확인하지 못했습니다.' : '현재 이 교관의 예약 가능 시간이 없습니다.'}</small>
      <Link href={logbook ? '/instructors' : '/map'} {...style}>다른 교관 찾기</Link>
    </>
  }
  const href = '/book?instructor=' + encodeURIComponent(instructor.id)
    + (purpose ? '&purpose=' + encodeURIComponent(purpose) : '')
  return (
    <LocationLink href={href} scope={instructor.id} pickup={pickup || ''} {...style}>
      <RotateCcw size={15} /> {logbook ? '같은 교관과 이어서 연습' : '다시 예약'}
    </LocationLink>
  )
}
