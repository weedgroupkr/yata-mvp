import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, ChevronLeft, MapPin, MessageCircle } from 'lucide-react'
import { links } from '@/lib/english-license'
import s from './guide.module.css'

export function Source({ href, children, primary }: { href: string; children: ReactNode; primary?: boolean }) {
  return <a className={primary ? s.primary : s.source} href={href} target="_blank" rel="noreferrer">
    {children}<ArrowUpRight size={16} aria-label="opens in a new tab"/>
  </a>
}

export function Intro({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  return <header className={s.intro}>
    <Link href="/en/license" className={s.back}><ChevronLeft size={17} aria-hidden="true"/>All guides</Link>
    <div className={s.kicker}>{label}</div>
    <h1>{title}</h1>
    <p>{children}</p>
  </header>
}

export function NextGuide({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={'/en/license/' + href} className={s.next}>
    {children}<ArrowRight size={18} aria-hidden="true"/>
  </Link>
}

export function Office({ exchange = false }: { exchange?: boolean }) {
  return <section className={s.office}>
    <h2><MapPin size={20} aria-hidden="true"/>Plan your visit</h2>
    <p>Driver’s license test centers (<span lang="ko">운전면허시험장</span>) usually open on weekdays from 9 am to 6 pm. Check the schedule before you travel.</p>
    {exchange && <p>Apply in person by 5 pm. Arrive before 4 pm if you need the written test. A center may stop taking applications earlier.</p>}
    <p>Gangneung, Taebaek, Mungyeong, Gwangyang, Chungju and Chuncheon have no on-site medical clinic. Arrange a check at a nearby hospital first.</p>
    <Source href={links.offices} primary>Find a test center</Source>
    <p>KoROAD in Korea　<a href="tel:15771120">1577-1120</a></p>
  </section>
}

export function Phrase({ ko, children }: { ko: string; children: ReactNode }) {
  return <section className={s.phrase}>
    <h2><MessageCircle size={20} aria-hidden="true"/>At the counter</h2>
    <p>{children}</p>
    <strong lang="ko">{ko}</strong>
  </section>
}
