import type { Metadata } from 'next'
import { links } from '@/lib/english-license'
import { categories, mobileTotal, sources, steps, totalFee, writtenExam } from '@/lib/license'
import { Checklist } from '../checklist'
import { Intro, NextGuide, Office, Phrase, Source } from '../guide'
import s from '../guide.module.css'

export const metadata: Metadata = {
  title: 'How to get your first Korean driver’s license | YATA',
  description: 'A seven-step checklist for foreign residents taking the Class 1 or Class 2 ordinary license tests in Korea. Includes documents, fees and pass scores.',
}

const copy: Record<typeof steps[number]['id'], [string, string]> = {
  safety: ['Take the safety class', 'Book a free, one-hour traffic safety class at a test center before the written test. Ask your accredited driving school if its training already covers this step.'],
  health: ['Complete the physical check', 'Bring your ID and three 3.5 × 4.5 cm color passport photos taken in the last six months. Fill out the application form. Ask whether a recent medical checkup can be used.'],
  written: ['Take the written test', 'Request English at registration. Bring your completed application, health check, ID and the three photos. Keep the stamped form. You can retry from the next day and must pass within a year of your first attempt.'],
  course: ['Pass the closed-course test', 'Bring the form and your ID. Score at least 80 out of 100 within one year of passing the written test. You will use the controls, park and drive through an intersection.'],
  permit: ['Get a learner’s permit', 'The permit lasts up to one year. For practice, display the required signs and take a supervisor with a valid license for that vehicle held for at least two years. Check insurance first. Never practice alone.'],
  road: ['Take the road test', 'Bring your ID and application with the permit attached. Score at least 70 out of 100 before the permit expires. After failing either driving test, wait three days before retaking it.'],
  issue: ['Collect your Korean license', 'Bring your ID, passed application and one more recent 3.5 × 4.5 cm color photo to the issuing counter. Check your name, license class and any restrictions.'],
}

export default function Page() {
  const list = steps.map(({ id, fee },i) => ({ title: (i+1) + '. ' + copy[id][0], detail: copy[id][1], fee }))
  return <>
    <Intro label="First license" title="Get a Korean driver’s license">
      For Class 1 or Class 2 ordinary licenses you must be at least 18. Foreign residents normally need to complete foreigner registration or an applicable domestic residence report. If you are exempt, ask the center which ID to bring.
    </Intro>
    <div className={s.columns}>
      <div>
        <section className={s.notice}>
          <h2>Before you apply</h2>
          <p>Bring your original residence card and passport. If you already hold a full foreign license, you may be able to skip the driving tests.</p>
          <NextGuide href="exchange">Check the exchange route</NextGuide>
        </section>
        <NextGuide href="test-prep">Find a test center and practice driving test scenarios</NextGuide>
        <Checklist items={list} name="first" title="Seven steps at a test center"/>
        <section className={s.block}>
          <h2>Which ordinary license?</h2>
          <p>Both cover passenger cars. Class 2 (<span lang="ko">2종 보통</span>) covers vans with up to {categories.second.seats} seats. Class 1 (<span lang="ko">1종 보통</span>) covers vans with up to {categories.first.seats} seats. Check vehicle and transmission limits before booking.</p>
          <p>For the {writtenExam.count}-question written test, aim for at least {categories.second.passing} points for Class 2 or {categories.first.passing} for Class 1.</p>
          <NextGuide href="written">Study for the written test</NextGuide>
        </section>
        <div className={s.sources}>
          <Source href={links.registration}>Age and residency rules</Source>
          <Source href={links.first}>KoROAD test guide</Source>
          <Source href={sources.schedule}>Safety class schedule (Korean)</Source>
          <Source href={sources.category}>Vehicle limits (Korean)</Source>
          <Source href={sources.permit}>Practice rules (Korean)</Source>
        </div>
      </div>
      <aside>
        <section className={s.summary}>
          <h2>First attempt</h2>
          <strong>₩{totalFee.toLocaleString('en-US')}</strong>
          <p>With an on-site check and standard card. The mobile IC card brings the total to ₩{mobileTotal.toLocaleString('en-US')}. Budget separately for photos, school fees, hospital visits and retakes.</p>
          <Source href={sources.papers}>Current fees (Korean)</Source>
        </section>
        <Office/>
        <Phrase ko="학과시험을 영어로 보고 싶어요.">I’d like to take the written test in English.</Phrase>
      </aside>
    </div>
  </>
}
