'use client'

import { useEffect, useState } from 'react'
import { Printer } from 'lucide-react'
import s from './guide.module.css'

export type Task = { title: string; detail: string; fee?: number }
function money(amount: number) {
  return amount ? '₩' + amount.toLocaleString('en-US') : 'Free'
}

export function Checklist({ name, title, items }: {
  name: string
  title: string
  items: Task[]
}) {
  const key = 'yata:en:license:1:' + name
  const [checked, setChecked] = useState<number[]>([])
  const [temporary, setTemporary] = useState(false)

  useEffect(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(key) || '[]')
      if (Array.isArray(stored)) setChecked(items.map((_,i) => i).filter(i => stored.includes(i)))
    } catch { setTemporary(true) }
  }, [key, items])

  function toggle(i: number) {
    const next = checked.includes(i) ? checked.filter(n => n !== i) : [...checked, i]
    setChecked(next)
    try { sessionStorage.setItem(key, JSON.stringify(next)) } catch { setTemporary(true) }
  }

  return <section className={s.tasks}>
    <div className={s.row}>
      <h2>{title}</h2>
      <button type="button" onClick={() => window.print()}><Printer size={17} aria-hidden="true"/>Print</button>
    </div>
    <div className={s.progress}>
      <progress max={items.length} value={checked.length} aria-label={title}/>
      <span role="status">{checked.length} of {items.length} done</span>
    </div>
    <p className={s.small}>{temporary ? 'Checks last only until you leave this page.' : 'Check off items as you go. Your progress stays in this tab.'}</p>
    <ol>
      {items.map(({title, detail, fee}, i) => <li key={title}>
        <label>
          <input type="checkbox" checked={checked.includes(i)} onChange={() => toggle(i)} aria-label={title}/>
          <span><strong>{title}</strong>
            {fee !== undefined && <b>{money(fee)}</b>}
          </span>
        </label>
        <p>{detail}</p>
      </li>)}
    </ol>
  </section>
}
