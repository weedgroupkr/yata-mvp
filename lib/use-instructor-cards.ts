'use client'

import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import { readPages } from './catalog'
import { usePublicSchedule } from './use-public-schedule'
import { canRequest, isFutureSlot, type InstructorChecks, type LessonSlot } from './booking-time'

export type InstructorSummary = InstructorChecks & {
  id: string
  name: string
  area: string
  specialties: string[]
  vehicle: string
  rating: number | string
  reviews: number
  lessons: number
  intro: string | null
}

export type Schedules = {
  status: 'loading' | 'ready' | 'error'
  next: Map<string, LessonSlot>
}

const fields = 'id,name,area,specialties,licenses,vehicle,rating,reviews,lessons,intro,base_price_2h,insurance_verified,dual_brake'

export function useInstructorCards(mode: 'featured' | 'all') {
  const [attempt, setAttempt] = useState(0)
  const [instructors, setInstructors] = useState<InstructorSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const target = useMemo(() => {
    if (loading || error || !instructors.some(canRequest)) return null
    return mode === 'featured' ? instructors.filter(canRequest).map(i => i.id) : undefined
  }, [instructors, mode, loading, error])
  const { slots, status, retry: retrySchedule } = usePublicSchedule(target)
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setLoading(true)
    setError('')
    const timeout = window.setTimeout(() => {
      controller.abort()
      setError('교관 정보 확인이 지연되고 있습니다. 다시 시도해주세요.')
      setLoading(false)
    }, 15_000)

    async function load() {
      const read = (from: number, to: number) => supabase.from('instructors')
        .select(fields).eq('active', true).order('rating', { ascending: false }).order('id')
        .range(from, to).abortSignal(signal)
      let people: InstructorSummary[]
      try {
        if (mode === 'featured') {
          const result = await read(0, 1)
          if (result.error) throw result.error
          if (!Array.isArray(result.data)) throw Error('CATALOG_UNAVAILABLE')
          people = result.data
        } else {
          people = await readPages<InstructorSummary>(read, signal)
        }
      } catch {
        if (!signal.aborted) {
          setError('교관 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.')
          setLoading(false)
        }
        return
      }
      if (signal.aborted) return
      setInstructors(people)
      setLoading(false)
    }
    void load().finally(() => window.clearTimeout(timeout))
    return () => { window.clearTimeout(timeout); controller.abort() }
  }, [mode, attempt])

  useEffect(() => {
    if (!slots.length) return
    const tick = () => setNow(Date.now())
    tick()
    const timer = window.setInterval(tick, 60_000)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', tick)
    }
  }, [slots])

  const next = useMemo(() => {
    const first = new Map<string, LessonSlot>()
    // fetchSlots returns rows in chronological order.
    for (const slot of slots) {
      if (!first.has(slot.instructor_id) && isFutureSlot(slot, now)) first.set(slot.instructor_id, slot)
    }
    return first
  }, [slots, now])

  return { instructors, loading, error, retry: () => setAttempt(n => n + 1), retrySchedule, schedules: { status, next } }
}
