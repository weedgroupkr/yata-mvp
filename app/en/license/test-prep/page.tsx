import type { Metadata } from 'next'
import { TestPrep } from '@/components/license-test-prep'

export const metadata: Metadata = {
  title: 'Korean driving tests | Test centers, practice and road test videos | YATA',
  description: 'Find a test center in Korea, check documents and learner rules, practice test scenarios and find official route videos for Class 1 and 2 ordinary licenses.',
}

export default function Page() {
  return <TestPrep lang="en"/>
}
