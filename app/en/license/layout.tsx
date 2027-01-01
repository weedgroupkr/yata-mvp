import type { ReactNode } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { sitePath } from '@/lib/site-path'
import { Languages, MapPin } from 'lucide-react'
import { DomesticOnly, GuideLanguage } from '@/components/license-navigation'
import { links, reviewed } from '@/lib/english-license'
import s from './guide.module.css'

export default function EnglishGuide({ children }: { children: ReactNode }) {
  return <div className={s.guide} lang="en">
    <header className={s.header}>
      <nav className={s.wrap} aria-label="English guide">
        <Link className={s.brand} href="/en/license" aria-label="YATA driving guide">
          <Image src={sitePath('/yata.svg')} unoptimized alt="" width={33} height={33}/>YATA
        </Link>
        <DomesticOnly><a href={links.offices} target="_blank" rel="noreferrer"><MapPin size={17} aria-hidden="true"/>Test centers</a></DomesticOnly>
        <GuideLanguage className={s.switch} lang="ko">
          <Languages size={17} aria-hidden="true"/>한국어
        </GuideLanguage>
      </nav>
    </header>
    <main className={s.wrap}>{children}</main>
    <footer className={s.wrap}>
      <DomesticOnly>
        <strong>YATA · Driving in Korea</strong>
        <p>Reviewed {reviewed}. This independent guide covers ordinary car licenses. Confirm your documents, fees and eligibility with the Korea Road Traffic Authority (KoROAD) before applying.</p>
      </DomesticOnly>
      <Link prefetch={false} href="/" hrefLang="ko">YATA home (Korean)</Link>
    </footer>
  </div>
}
