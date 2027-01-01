import type { Metadata } from 'next'
import Link from 'next/link'
import { categories, sources, writtenExam } from '@/lib/license'
import { englishBank, links } from '@/lib/english-license'
import { Intro, NextGuide, Phrase, Source } from '../guide'
import { Finder } from './finder'
import s from '../guide.module.css'

export const metadata: Metadata = {
  title: 'English driving test question bank for Korea | YATA',
  description: 'Find the page for any of the 1,136 questions in KoROAD’s English PDF and check Korean driver’s license test times, scores and preparation tips.',
}

export default function Page() {
  return <>
    <Intro label="Written test" title="Study for the test in English">
      KoROAD’s official Class 1 and 2 English question bank has {englishBank.count.toLocaleString('en-US')} questions on {englishBank.pages} pages. This guide uses the edition effective {englishBank.date}.
    </Intro>
    <div className={s.columns}>
      <div>
        <Finder/>
        <section className={s.block}>
          <h2>How to use the question bank</h2>
          <ol className={s.steps}>
            <li><b>Practice before checking the key.</b> Cover the answer and decide whether the question asks for one or two choices. Mark the numbers you miss.</li>
            <li><b>Study the visuals separately.</b> Start with question 681 for photos, 781 for drawings and 866 for signs. For video questions beginning at 966, open the video board and match the question number.</li>
            <li><b>Practice with a timer.</b> Pick 40 questions from different sections and allow 40 minutes. Review anything you guessed. Only your official test result determines whether you pass.</li>
          </ol>
          <Source href={sources.video}>KoROAD video questions (Korean)</Source>
        </section>
        <section className={s.block}>
          <h2>On test day</h2>
          <p>Request English when registering. For a first license, complete the safety class and health check first. Ask the center which registration steps apply to an exchange. The computer displays your score and result when the test ends.</p>
          <NextGuide href="new">First license checklist</NextGuide>
          <NextGuide href="exchange">Check if you need the test</NextGuide>
        </section>
      </div>
      <aside>
        <section className={s.summary}>
          <h2>Ordinary license test</h2>
          <strong>{writtenExam.count} questions · {writtenExam.minutes} min</strong>
          <p>Multiple choice, out of {writtenExam.maxScore} points.</p>
          <p><b>Class 1</b>　{categories.first.passing} or above<br/><b>Class 2</b>　{categories.second.passing} or above</p>
          <Source href={sources.written}>KoROAD test rules (Korean)</Source>
          <Source href={links.first}>Test procedure in English</Source>
        </section>
        <Phrase ko="영어로 학과시험을 접수할 수 있을까요?">Could I register for the written test in English?</Phrase>
        <section className={s.office}>
          <h2>Other languages</h2>
          <p>Check the official board for the latest editions in other languages. YATA’s interactive question bank and mock exam are in Korean.</p>
          <Source href={sources.translations}>Foreign language editions</Source>
          <Link className={s.next} href="/license/bank" hrefLang="ko" prefetch={false}>Practice in Korean →</Link>
        </section>
      </aside>
    </div>
  </>
}
