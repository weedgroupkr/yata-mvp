'use client'

import { useState } from 'react'
import { links } from '@/lib/english-license'
import { issuers, regions, writtenRule, type WrittenRule } from '@/lib/license-exchange'
import { NextGuide, Source } from '../guide'
import s from '../guide.module.css'

const outcomes: Record<WrittenRule, [string,string]> = {
  pending: ['Check the issuing location', 'Some licenses are recognized only for specific states or provinces. If you are unsure, check the official list or call a test center.'],
  usual: ['Plan for a written test', 'This selection is outside the listed exchange waivers. Expect a physical check and a 40-question written test unless a separate exemption applies.'],
  waiver: ['Usually no written test', 'This issuing location is on the exchange list. You normally need a physical check after the center approves your documents.'],
  usTest: ['Plan for a written test', 'KoROAD specifically requires the written test for this state under the usual rules. A separate status exemption may still apply.'],
  newZealand: ['Check how long you’ve held your license', 'KoROAD requires a written test for a full New Zealand license held for less than two years or a restricted license, unless exempt. For a restricted license, confirm eligibility first. Bring your driving record.'],
}

export function Issuer() {
  const [country, setCountry] = useState('')
  const [region, setRegion] = useState('')
  const options = regions(country)
  const rule = writtenRule(country, region)
  const [title, text] = outcomes[rule]
  return <section className={s.selector}>
    <h2>Will I need the written test?</h2>
    <p>Choose the place that issued your current license. It can differ from your nationality.</p>
    <div className={s.fields}>
      <label>Issuing country or territory
        <select value={country} onChange={e => { setCountry(e.target.value); setRegion('') }}>
          <option value="">Select a location</option>
          {issuers.map(name => <option key={name}>{name}</option>)}
          <option value="other">Other location not listed</option>
          <option value="unknown">I’m not sure</option>
        </select>
      </label>
      {options.length > 0 && <label>State, province or region
        <select value={region} onChange={e => setRegion(e.target.value)}>
          <option value="">Select a region</option>
          {options.map(name => <option key={name}>{name}</option>)}
          <option value="other">Other region</option>
        </select>
      </label>}
    </div>
    <div className={s.outcome} role="status" aria-atomic="true">
      <strong>{title}</strong>
      <p>{text}</p>
      {country === 'Colombia' && <p>Bring both a license apostille and a General Driver Report.</p>}
      {country === 'China (mainland)' && <p>Bring both parts of the license and have both notarized.</p>}
      {['Canada','United Arab Emirates','Singapore'].includes(country) && <p>Ask the center which driving history record to bring.</p>}
      {['Belgium','Poland','Spain','Italy','Ireland'].includes(country) && <p>Ask the center whether your agreement allows an equivalent class.</p>}
      {rule !== 'waiver' && rule !== 'pending' && <NextGuide href="written">Prepare in English</NextGuide>}
    </div>
    <p className={s.small}>This check covers the usual written-test rule only. KoROAD decides eligibility after reviewing your documents. Rules can change after a notice.</p>
    <details>
      <summary>Exceptions for residence status and family</summary>
      <p>Ask about a written-test waiver for A-1, A-2, A-3, D-7, D-8, D-9, E-1, E-3, E-4, E-7 or F-4 status. It can also apply to a qualifying spouse or unmarried child under 19. Confirm the documents for your case, particularly for U.S. military or diplomatic status.</p>
    </details>
    <div className={s.sources}>
      <Source href={links.recognition}>KoROAD list (Korean)</Source>
      <Source href={links.police}>Police notice 2026-6 (Korean)</Source>
      <Source href={links.exceptions}>Exceptions (Korean)</Source>
    </div>
  </section>
}
