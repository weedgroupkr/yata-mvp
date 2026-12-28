'use client'

import { useEffect, useState } from 'react'

export function useLicenseChecklist(key: string, count: number) {
  const [checked, setChecked] = useState<number[]>([])
  const [temporary, setTemporary] = useState(false)

  useEffect(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(key) || '[]')
      setChecked(Array.isArray(stored) ? Array.from({ length: count }, (_,i) => i).filter(i => stored.includes(i)) : [])
      setTemporary(false)
    } catch {
      setChecked([])
      setTemporary(true)
    }
  }, [key, count])

  function toggle(i: number) {
    const next = checked.includes(i) ? checked.filter(n => n !== i) : [...checked, i]
    setChecked(next)
    try { sessionStorage.setItem(key, JSON.stringify(next)) } catch { setTemporary(true) }
  }

  return { checked, toggle, temporary }
}
