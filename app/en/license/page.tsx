import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, ArrowLeftRight, BookOpen, CarFront, Globe2 } from 'lucide-react'
import { Road } from '@/app/license/road'
import { englishBank } from '@/lib/english-license'
import s from './guide.module.css'

export const metadata: Metadata = {
  title: 'Getting a driver’s license in Korea | English guide for foreigners | YATA',
  description: 'Get a first license, exchange a foreign license or drive on a visit to South Korea. Check documents, fees, test requirements and the official English question bank.',
}

const routes = [
  ['new', CarFront, 'Get your first license', 'Follow the seven steps from safety education to the road test and your license card.', 'See steps and fees'],
  ['exchange', ArrowLeftRight, 'Exchange a license', 'Check whether you need a written test and what documents to bring from abroad.', 'Check your license'],
  ['visit', Globe2, 'Drive on a visit', 'Check your international permit, rental documents and how long you can drive.', 'Check visitor rules'],
] as const

export default function Page() {
  return <>
    <header className={s.hero}>
      <div>
        <span className={s.kicker}>English guide for residents and visitors</span>
        <h1>Driving in Korea</h1>
        <p>Find the right license for your stay, prepare your paperwork and study for the test in English.</p>
      </div>
      <Road/>
    </header>
    <nav className={s.routes} aria-label="Choose a guide">
      {routes.map(([slug, Icon, title, text, label]) =>
        <Link key={slug} href={'/en/license/' + slug}>
          <span><Icon size={23} aria-hidden="true"/></span>
          <h2>{title}</h2>
          <p>{text}</p>
          <strong>{label}<ArrowRight aria-hidden="true" size={18}/></strong>
        </Link>
      )}
    </nav>
    <Link className={s.study} href="/en/license/written">
      <BookOpen size={29} aria-hidden="true"/>
      <div><h2>Prepare for the written test</h2>
        <p>Find a question in the official English PDF. Updated {englishBank.date}.</p></div>
      <strong>Study in English <ArrowRight size={18} aria-hidden="true"/></strong>
    </Link>
    <Link className={s.next} href="/en/license/test-prep" prefetch={false}>
      <CarFront size={20} aria-hidden="true"/>Test centers, course videos and driving test practice<ArrowRight size={18} aria-hidden="true"/>
    </Link>
    <Link className={s.next} href="/en/license/abroad" prefetch={false}>
      <Globe2 size={20} aria-hidden="true"/>Exchange a Korean license abroad<ArrowRight size={18} aria-hidden="true"/>
    </Link>
  </>
}
