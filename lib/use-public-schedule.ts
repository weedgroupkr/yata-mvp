'use client'

import { useEffect, useState } from 'react'
import { fetchSlots } from './catalog'

type Schedule = {
  status: 'loading' | 'ready' | 'error'
  slots: Awaited<ReturnType<typeof fetchSlots>>
}

const pending: Schedule = { status: 'loading', slots: [] }
const empty: Schedule = { status: 'ready', slots: [] }
type Target = string | string[] | undefined
type Result = Schedule & { target: Target; attempt: number }

// Profile and coverage requests are independent. Retrying a schedule must not
// clear the search, refetch profiles or leave a stale time available to book.
// null skips a lookup. undefined requests all currently bookable times.
export function usePublicSchedule(target?: Target | null) {
  const [schedule, setSchedule] = useState<Result | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (target === null) {
      setSchedule(null)
      return
    }
    const controller = new AbortController()
    const { signal } = controller
    const timeout = window.setTimeout(() => {
      controller.abort()
      setSchedule({ status: 'error', slots: [], target, attempt })
    }, 15_000)
    void fetchSlots(signal, target).then(slots => {
      if (!signal.aborted) setSchedule({ status: 'ready', slots, target, attempt })
    }).catch(() => {
      if (!signal.aborted) setSchedule({ status: 'error', slots: [], target, attempt })
    }).finally(() => window.clearTimeout(timeout))
    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [target, attempt])

  const current = target === null ? empty
    : schedule && schedule.target === target && schedule.attempt === attempt ? schedule : pending
  return { slots: current.slots, status: current.status, retry: () => setAttempt(n => n + 1) }
}
