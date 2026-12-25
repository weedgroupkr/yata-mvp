import { ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'
import s from './license.module.css'

export function Reference({ href, children }: { href: string; children: ReactNode }) {
  return <a className={s.reference} href={href} target="_blank" rel="noreferrer">
    {children}<ArrowUpRight size={15} aria-hidden="true"/><span className={s.sr}> (새 창)</span>
  </a>
}
