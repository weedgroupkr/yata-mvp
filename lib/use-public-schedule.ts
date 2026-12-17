'use client'

import { useEffect, useState } from 'react'
import { fetchSlots } from './catalog'

type Schedule = {
  status: 'loading' | 'ready' | 'error'
  slots: Awaited<ReturnType<typeof fetchSlots>>
}

const pending: Schedule = { status: 'loading', slots: [] }

// Profile and coverage requests are independent. Retrying a schedule must not
// clear the search, refetch profiles or leave a stale time available to book.
export function usePublicSchedule(instructorId?: string) {
  const [schedule, setSchedule] = useState<Schedule>(pending)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setSchedule(pending)
    const timeout = window.setTimeout(() => {
      controller.abort()
      setSchedule({ status: 'error', slots: [] })
    }, 15_000)
    void fetchSlots(signal, instructorId).then(slots => {
      if (!signal.aborted) setSchedule({ status: 'ready', slots })
    }).catch(() => {
      if (!signal.aborted) setSchedule({ status: 'error', slots: [] })
    }).finally(() => window.clearTimeout(timeout))
    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [instructorId, attempt])

  return { ...schedule, retry: () => setAttempt(n => n + 1) }
}
