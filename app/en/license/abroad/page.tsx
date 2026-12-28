import type { Metadata } from 'next'
import { AbroadGuide } from '@/components/license-abroad'

export const metadata: Metadata = {
  title: 'How to exchange a Korean driver’s license abroad | YATA',
  description: 'Moving from Korea? Check local licensing authorities, tests, driving history, translations and when you may need to surrender your Korean license.',
}

export default function Page() {
  return <AbroadGuide lang="en"/>
}
