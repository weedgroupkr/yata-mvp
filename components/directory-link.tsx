import type { ReactNode } from 'react'
import { interestTopic } from '@/lib/data'
import { directoryRegion } from '@/lib/regions'
import { LocationLink } from './location-link'

export function DirectoryLink({ address, purpose, className, children }: {
  address: string; purpose: string; className?: string; children: ReactNode
}) {
  return <LocationLink href="/instructors" scope="directory" pickup="" className={className}
    query={directoryRegion(address)} lessonPurpose={interestTopic(purpose)}>
    {children}
  </LocationLink>
}
