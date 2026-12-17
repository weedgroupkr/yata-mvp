'use client'

import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import { fetchSlots, readPages } from './catalog'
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

type Availability = LessonSlot & { instructor_id: string }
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
  const [slots, setSlots] = useState<Availability[]>([])
  const [status, setStatus] = useState<Schedules['status']>('loading')
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setLoading(true)
    setError('')
    setStatus('loading')
    setSlots([])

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

      // Display profiles and prices immediately, even if schedule lookup fails.
      const ids = people.filter(canRequest).map(person => person.id)
      if (!ids.length) { setStatus('ready'); return }
      try {
        const rows = await fetchSlots(signal, mode === 'featured' ? ids : undefined)
        if (signal.aborted) return
        setSlots(rows)
        setNow(Date.now())
        setStatus('ready')
      } catch {
        if (!signal.aborted) setStatus('error')
      }
    }
    void load()
    return () => controller.abort()
  }, [mode, attempt])

  useEffect(() => {
    if (!slots.length) return
    const tick = () => setNow(Date.now())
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

  return { instructors, loading, error, retry: () => setAttempt(n => n + 1), schedules: { status, next } }
}
