'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { bankStorage, emptyProgress, finish, readProgress, type Item, type Progress } from '@/lib/license-bank'

// All tabs share one active round. Never write a cached snapshot back on mount
// or after another tab has submitted, cleared, or started a different round.
export function useRecord(items: Item[]) {
  const [progress, show] = useState<Progress>(emptyProgress)
  const [temporary, setTemporary] = useState(false)
  const [ready, setReady] = useState(false)
  const [revision, setRevision] = useState(0)
  const current = useRef(emptyProgress)
  const raw = useRef<string | null>(null)
  const memoryOnly = useRef(false)

  const fallback = useCallback(() => {
    memoryOnly.current = true
    setTemporary(true)
  }, [])

  const commit = useCallback((next: Progress) => {
    current.current = next
    show(next)
    if (memoryOnly.current) return
    try {
      const encoded = JSON.stringify(next)
      localStorage.setItem(bankStorage, encoded)
      raw.current = encoded
    } catch { fallback() }
  }, [fallback])

  const sync = useCallback(() => {
    if (memoryOnly.current || !items.length) return false
    try {
      const snapshot = localStorage.getItem(bankStorage)
      if (snapshot === raw.current) return false
      const restored = readProgress(snapshot, items)
      raw.current = snapshot
      current.current = restored
      if (restored.round?.deadline && !restored.round.done && restored.round.deadline <= Date.now()) {
        commit(finish(restored, items, true))
      } else show(restored)
      setRevision(n => n + 1)
      return true
    } catch {
      fallback()
      return false
    }
  }, [items, commit, fallback])

  useEffect(() => {
    if (!items.length) return
    sync()
    setReady(true)
    function refresh(event: StorageEvent) {
      if (event.key === bankStorage || event.key === null) sync()
    }
    window.addEventListener('storage', refresh)
    window.addEventListener('pageshow', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener('pageshow', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [items, sync])

  const update = useCallback((fn: (previous: Progress) => Progress) => {
    // An older tab can receive a click before its pending storage event.
    if (sync()) return
    const previous = current.current
    const next = fn(previous)
    if (next !== previous) commit(next)
  }, [sync, commit])
  return { progress, update, ready, revision, temporary }
}
