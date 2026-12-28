import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { links } from '@/lib/english-license'
import { steps } from '@/lib/license'
import { Checklist } from '../checklist'
import { Intro, NextGuide, Office, Phrase, Source } from '../guide'
import { Issuer } from './issuer'
import s from '../guide.module.css'

export const metadata: Metadata = {
  title: 'Exchange a foreign driver’s license in Korea | YATA',
  description: 'Look up the written-test rule by issuing country and region. Check residence, authentication, passport, photos, fees and the exchange process in Korea.',
}

const documents = [
  { title: 'Original, valid foreign license', detail: 'Bring both sides. If the issue date or expiry is missing, obtain an official record showing the dates. A driving history certificate may also be needed.' },
  { title: 'Passport and proof of stay', detail: 'Bring your original passport and entry and exit stamps. If they do not show when you obtained the license and the length of your stay, ask about additional evidence such as school or employment records.' },
  { title: 'Original residence card', detail: 'Bring your Korean residence card (formerly called an ARC) or applicable overseas Korean residence card. Special status holders should confirm alternatives.' },
  { title: 'Three recent color photos', detail: 'Passport photos, 3.5 × 4.5 cm, taken within the last six months.' },
  { title: 'License authentication', detail: 'Ask which authority can verify your license. Obtain an accepted embassy certificate or apostille in Korean or English issued within the past year. Keep attachments intact. If a copy is attached, include both sides.' },
  { title: 'Korean Certificate of Entry and Exit', detail: 'Request records from birth through today (출입국에 관한 사실증명). If your name or date of birth differs across records, bring official evidence explaining the difference.' },
]

export default function Page() {
  const fee = (id: string) => steps.find(step => step.id === id)!.fee
  const standard = fee('health') + fee('issue')
  return <>
    <Intro label="Foreign license exchange" title="Exchange your license in Korea">
      You generally need a valid full license and Korean residence registration. Be ready to show that you obtained the license during a stay of more than 90 days in the issuing country. The 90-day rule concerns time spent in that country.
    </Intro>
    <Link className={s.back} href="/en/license/abroad" prefetch={false}>
      Moving overseas? Exchange a Korean license abroad <ArrowRight size={17} aria-hidden="true"/>
    </Link>
    <div className={s.columns}>
      <div>
        <Issuer/>
        <Checklist name="exchange" title="What to bring" items={documents}/>
        <div className={s.sources}>
          <Source href={links.movements}>Request entry and exit records (Korean)</Source>
          <Source href={links.exchange}>KoROAD documents in English</Source>
        </div>
        <section className={s.block}>
          <h2>At the test center</h2>
          <p>Apply in person. Staff check your documents, arrange a physical check and tell you if a written test is needed. A successful exchange usually gives you a Class 2 ordinary license. Some agreements allow a corresponding class.</p>
          <details>
            <summary>Can I keep my original license?</summary>
            <p>The center may keep it depending on where it was issued. Ask before handing it over. If you need it back to travel, ask the center what proof of departure to bring, such as a flight ticket.</p>
            <Source href={links.retention}>Original license retention list (Korean)</Source>
          </details>
          <details>
            <summary>What if I hold a learner’s or temporary license?</summary>
            <p>Temporary, learner, probationary and provisional licenses generally cannot be exchanged. An international driving permit is also insufficient. Ask about the first-license route.</p>
            <NextGuide href="new">Get a first license</NextGuide>
          </details>
          <details>
            <summary>Can I drive while I wait?</summary>
            <p>An exchange application does not give you permission to drive. Check your current driving documents before getting behind the wheel.</p>
            <NextGuide href="visit">Check the visitor rules</NextGuide>
          </details>
        </section>
      </div>
      <aside>
        <section className={s.summary}>
          <h2>Estimated center fees</h2>
          <strong>₩{standard.toLocaleString('en-US')} or ₩{(standard+fee('written')).toLocaleString('en-US')}</strong>
          <p>An on-site physical check costs ₩7,000 and the standard card costs ₩10,000. Add ₩10,000 if you need the written test. A mobile IC card costs ₩5,000 extra.</p>
          <p>Allow for photos, authentication, travel records and any hospital fees. These amounts and state exceptions follow KoROAD’s newer Korean guidance.</p>
          <Source href={links.requirements}>Fees and state rules (Korean)</Source>
        </section>
        <Office exchange/>
        <Phrase ko="외국 면허를 한국 면허로 교환하고 싶어요. 학과시험을 봐야 하나요?">I’d like to exchange my license. Do I need the written test?</Phrase>
      </aside>
    </div>
  </>
}
