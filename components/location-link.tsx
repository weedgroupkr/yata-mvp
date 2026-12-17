'use client'

import type { ComponentProps } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { saveLocation } from '@/lib/location-draft'

type Props = Omit<ComponentProps<typeof Link>, 'href' | 'onClick'> & {
  href: string
  scope: string
  pickup: string
  query?: string
  lessonPurpose?: string
}

// Keep both the rendered link and any Next.js prefetch free of personal locations.
export function LocationLink({ href, scope, pickup, query = '', lessonPurpose, ...props }: Props) {
  const router = useRouter()
  return <Link prefetch={false} {...props} href={href} onClick={event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || (!pickup && !query && !lessonPurpose)) return
    event.preventDefault()
    const url = new URL(href, window.location.origin)
    url.searchParams.set('draft', saveLocation(scope, pickup, query, lessonPurpose))
    router.push(url.pathname + url.search)
  }}/>
}
