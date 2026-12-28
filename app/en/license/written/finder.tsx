'use client'

import { useState } from 'react'
import { englishBank, englishPage, links } from '@/lib/english-license'
import { Source } from '../guide'
import s from '../guide.module.css'

export function Finder() {
  const [number, setNumber] = useState('')
  const page = englishPage(number)
  const invalid = !!number && !page
  return <section className={s.selector}>
    <h2>Find a question in the English PDF</h2>
    <p>Use the question number printed in the official English edition. The answer appears below the choices.</p>
    <div className={s.fields}>
      <label>Question number
        <input inputMode="numeric" value={number} onChange={e => setNumber(e.target.value)}
          aria-invalid={invalid} aria-describedby="page-lookup" placeholder={'1–' + englishBank.count}/>
      </label>
      <p id="page-lookup" role="status" className={s.lookup}>
        {page ? 'Page ' + page + ' of ' + englishBank.pages : invalid ? 'Enter a whole number from 1 to 1,136.' : 'Enter a number to find its page.'}
      </p>
    </div>
    <Source href={links.pdf + (page ? '#page=' + page : '')} primary>Open the English PDF</Source>
    <p className={s.small}>About 16 MB. Your browser may download the file or open at page 1. Use the page number above in your PDF reader.</p>
    <Source href={links.english}>Original KoROAD notice (Korean)</Source>
  </section>
}
