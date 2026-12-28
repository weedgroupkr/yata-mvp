'use client'

import { useSyncExternalStore, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

function subscribe(notify: () => void) {
  window.addEventListener('hashchange', notify)
  return () => window.removeEventListener('hashchange', notify)
}

export function useDestinationId() {
  return useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => '')
}

function useAbroad() {
  const path = usePathname()
  return path === '/license/abroad' || path === '/en/license/abroad'
}

export function DomesticOnly({ children }: { children: ReactNode }) {
  return useAbroad() ? null : children
}

export function GuideLanguage({ lang, className, children }: {
  lang: 'ko' | 'en'
  className: string
  children: ReactNode
}) {
  const abroad = useAbroad()
  const id = useDestinationId()
  const root = lang === 'en' ? '/en/license' : '/license'
  const hash = /^[a-z-]+$/.test(id) ? '#' + id : ''
  return <Link href={abroad ? root + '/abroad' + hash : root}
    className={className} lang={lang} hrefLang={lang} prefetch={false}>
    {children}
  </Link>
}
