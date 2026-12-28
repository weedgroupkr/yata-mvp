import type { Metadata } from 'next'
import { links } from '@/lib/english-license'
import { Checklist } from '../checklist'
import { Intro, NextGuide, Phrase, Source } from '../guide'
import s from '../guide.module.css'

export const metadata: Metadata = {
  title: 'Driving in South Korea as a visitor | International driving permits | YATA',
  description: 'What to check before renting a car in Korea, from recognized driving permits to validity, insurance and pickup documents.',
}

const documents = [
  { title: 'Confirm your driving permit', detail: 'Check that the issuing authority and permit are recognized in Korea. If you plan to use a foreign license directly, verify the specific agreement and its conditions before driving.' },
  { title: 'Pack the original documents', detail: 'Carry your valid driving document. For an IDP, take the original permit, passport and matching home license together. Check that the names match.' },
  { title: 'Check dates and vehicle class', detail: 'Confirm every document is valid for the whole trip and that the permit covers your vehicle. Check restrictions on each named driver.' },
  { title: 'Confirm the rental and insurance', detail: 'Ask about age, driving experience, payment card, additional drivers, exclusions and your share of repair costs before paying.' },
]

export default function Page() {
  return <>
    <Intro label="Short visits" title="Can I drive on a visit to Korea?">
      An ordinary foreign license alone is generally insufficient. Most visitors should arrange a recognized International Driving Permit (IDP) before travel. A separate agreement can allow direct use of a specific foreign license.
    </Intro>
    <div className={s.columns}>
      <div>
        <section className={s.notice}>
          <h2>Check the right agreement</h2>
          <p>Ask the authorized issuer in your home country about a permit under the 1949 Geneva Convention, the 1968 Vienna Convention or a separate agreement with Korea. A translation or a commercial “international license” alone does not establish driving rights.</p>
          <p>Being on the Korean license <b>exchange</b> list does not by itself allow you to drive on your home license. If in doubt, verify your documents with the authorities before driving.</p>
          <Source href={links.visitors}>Permits and recognized licenses</Source>
        </section>
        <Checklist name="visitor" title="Before you pick up the car" items={documents}/>
        <section className={s.block}>
          <h2>Staying longer?</h2>
          <p>Plan ahead if you will need a Korean license. Check your residence registration and arrange any foreign license authentication before your documents expire.</p>
          <NextGuide href="exchange">Exchange a foreign license</NextGuide>
          <NextGuide href="new">Take the Korean tests</NextGuide>
        </section>
      </div>
      <aside>
        <section className={s.summary}>
          <h2>Driving period</h2>
          <strong>Up to one year</strong>
          <p>Count from your date of entry into Korea. Stop earlier if your driving documents expire, driving rights are suspended or an applicable agreement sets a shorter limit. Only drive the permitted vehicle classes.</p>
          <Source href={links.law}>Road Traffic Act, Art. 96 (Korean)</Source>
        </section>
        <section className={s.office}>
          <h2>Renting a car</h2>
          <p>Some companies require drivers to be at least 21 with a year of experience. Confirm the provider’s rules before booking.</p>
          <Source href={links.rentals}>VisitKorea rental guide</Source>
        </section>
        <Phrase ko="이 서류로 차량을 빌릴 수 있나요? 보험 적용 범위도 알려 주세요.">Can I rent a car with these documents? What does the insurance cover?</Phrase>
      </aside>
    </div>
  </>
}
