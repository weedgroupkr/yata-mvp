'use client'

import Link from 'next/link'
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, Globe2, MessageCircle, Printer } from 'lucide-react'
import { abroadReview, destinations, findDestination, otherDestination, resources, type Language } from '@/lib/license-abroad'
import { useDestinationId } from './license-navigation'
import { useLicenseChecklist } from './use-license-checklist'
import s from './license-abroad.module.css'

const steps = {
  ko: [
    ['출국 전', '면허 상태 확인', '한국 면허증 원본의 유효기간과 적성검사·갱신 기간을 확인하세요. 여권과 영문 이름이 다르면 필요한 증빙을 물어보세요.'],
    ['출국 전', '최초 취득일과 번역 준비', '경력 증명이 필요하면 운전경력증명서에 표시할 기간과 발급 언어를 확인하세요. 번역사 지정, 영사 확인, 아포스티유 요건은 비용을 내기 전에 확인하세요.'],
    ['도착 후', '주소 등록과 방문 예약', '여권, 체류 자격, 현지 주소 증빙, 사진과 수수료를 확인하세요. 기존 면허로 운전할 수 있는 마지막 날과 교환 신청 기한을 따로 확인하세요.'],
    ['신청할 때', '심사와 원본 처리 확인', '필요한 시력검사와 시험을 마치세요. 한국 면허증 반납·반환 절차, 발급 대기 중 운전 허용 여부와 새 면허의 차종·자동변속기 제한도 확인하세요.'],
  ],
  en: [
    ['Before leaving', 'Check your Korean license', 'Check the expiry and renewal dates on the original card. If the English name differs from your passport, ask what proof of identity is accepted.'],
    ['Before leaving', 'Prove when you first qualified', 'If a driving record is required, confirm the date range and language. Check which translators, consular certificates or apostilles are accepted before paying.'],
    ['On arrival', 'Register your address and book', 'Check passport, immigration status, address evidence, photos and fees. Confirm both the last day you may drive on your Korean license and the deadline for exchange.'],
    ['When applying', 'Complete the local checks', 'Take any required vision or driving tests. Ask about surrender and return of the Korean card, driving while you wait, and vehicle or automatic-only restrictions.'],
  ],
}

function OfficialLink({ item, lang }: { item: typeof resources.history; lang: Language }) {
  return <a href={item.href} target="_blank" rel="noreferrer">
    {item.title[lang]}<ArrowUpRight size={16} aria-hidden="true"/>
  </a>
}

function Preparation({ lang, id }: { lang: Language; id: string }) {
  const ko = lang === 'ko'
  const items = steps[lang]
  const { checked, toggle, temporary } = useLicenseChecklist('yata:license:abroad:1:' + id, items.length)
  return <section className={s.prep}>
    <div className={s.row}>
      <h2>{ko ? '교환 준비 목록' : 'Exchange checklist'}</h2>
      <button type="button" onClick={() => window.print()}>
        <Printer size={17} aria-hidden="true"/>{ko ? '인쇄' : 'Print'}
      </button>
    </div>
    <div className={s.row}>
      <progress max={items.length} value={checked.length} aria-label={ko ? '준비 진행률' : 'Preparation progress'}/>
      <span role="status">{checked.length} / {items.length} {ko ? '완료' : 'done'}</span>
    </div>
    <p className={s.small}>{temporary
      ? (ko ? '이 화면을 떠나면 체크가 사라집니다.' : 'Checks last only until you leave this page.')
      : (ko ? '이 탭에서 선택한 지역별로 저장됩니다.' : 'Saved separately for each destination in this tab.')}</p>
    <ol>
      {items.map(([when, title, detail], i) => <li key={title}>
        <label>
          <input type="checkbox" checked={checked.includes(i)} onChange={() => toggle(i)}/>
          <span><small>{when}</small><strong>{title}</strong></span>
        </label>
        <p>{detail}</p>
      </li>)}
    </ol>
    <OfficialLink lang={lang} item={resources.history}/>
  </section>
}

export function AbroadGuide({ lang }: { lang: Language }) {
  const ko = lang === 'ko'
  const place = findDestination(useDestinationId())
  const options = [...destinations].sort((a, b) => a.name[lang] < b.name[lang] ? -1 : 1)
  return <article className={s.abroad}>
    {!ko && <Link href="/en/license" className={s.back}><ArrowLeft size={18} aria-hidden="true"/>All guides</Link>}
    <header>
      <strong><Globe2 size={19} aria-hidden="true"/>{ko ? '해외 이주 · 승용차 면허' : 'Moving overseas · Car licenses'}</strong>
      <h1>{ko ? '한국 면허를 해외 면허로 교환하기' : 'Exchange a Korean license abroad'}</h1>
      <p>{ko
        ? '한국에서 시험을 보고 1·2종 보통 면허를 취득한 성인을 위한 안내입니다. 이주할 지역을 골라 시험과 서류 요건을 확인하세요.'
        : 'For adults who passed their test in Korea and hold a full Class 1 or 2 ordinary license. Choose where you’re moving to check local tests and paperwork.'}</p>
    </header>
    <div className={s.columns}>
      <div>
        <section className={s.search}>
          <label htmlFor="destination">{ko ? '이주할 국가·지역' : 'Destination'}</label>
          <div className={s.select}>
            <select id="destination" value={place?.id ?? ''} onChange={e => { window.location.hash = e.target.value }}>
              <option value="">{ko ? '국가·지역 선택' : 'Choose a destination'}</option>
              {[...options, otherDestination].map(d => <option key={d.id} value={d.id}>{d.name[lang]}</option>)}
            </select>
            <ChevronDown size={20} aria-hidden="true"/>
          </div>
          <div aria-live="polite" aria-atomic="true" className={s.result}>
            {place ? <>
              <h2>{place.name[lang]}</h2>
              <p>{place.rule[lang]}</p>
              <h3>{ko ? '신청 준비' : 'How to apply'}</h3>
              <p>{place.action[lang]}</p>
              <div className={s.links}>
                {place.sources.map(item => <OfficialLink key={item.href} item={item} lang={lang}/>)}
              </div>
            </> : <p>{ko
              ? '같은 나라 안에서도 주마다 기준이 다릅니다. 목적지가 목록에 없으면 ‘그 밖의 국가·지역’을 선택하세요.'
              : 'Rules can vary by state or province. If your destination is missing, choose “Another destination”.'}</p>}
          </div>
        </section>
        <section className={s.trip}>
          <h2>{ko ? '여행 중 잠시 운전한다면' : 'Only visiting?'}</h2>
          <p>{ko
            ? '국제운전면허증이나 영문운전면허증을 발급받아도 현지 면허로 자동 교환되지는 않습니다. 방문지의 인정 여부와 운전 허용 기간을 확인하세요. 국제운전면허증을 쓸 때는 한국 면허증과 여권도 함께 지참하세요.'
            : 'An international driving permit (IDP) or English text on your Korean card does not grant a local license. Check acceptance and time limits at your destination. Carry your Korean license and passport with your IDP.'}</p>
          <div className={s.links}>
            <OfficialLink lang={lang} item={resources.idp}/>
            <OfficialLink lang={lang} item={resources.card}/>
          </div>
        </section>
      </div>
      <Preparation lang={lang} id={place?.id ?? 'general'} key={place?.id ?? 'general'}/>
    </div>
    <section className={s.question}>
      <h2><MessageCircle size={21} aria-hidden="true"/>{ko ? '현지 면허기관에 영어로 문의하기' : 'Questions for the licensing office'}</h2>
      <p lang="en">I hold a valid South Korean driver’s license for a passenger car. Can I exchange it here? Which tests and translations do I need? Must I surrender my Korean license? How long can I drive here, and when must I apply?</p>
      {place?.id !== 'other' && <OfficialLink lang={lang} item={resources.missions}/>}
    </section>
    <p className={s.note}>{ko
      ? abroadReview.ko + ' 확인 · 거주 자격, 나이, 면허 취득 경위에 따라 달라질 수 있습니다. 운전하거나 신청하기 전에 현지 면허기관의 최신 기준을 확인하세요.'
      : 'Reviewed ' + abroadReview.en + '. Your residence status, age and how you obtained your license may affect eligibility. Check with the local authority before driving or applying.'}</p>
    <Link href="/en/license/exchange" hrefLang="en" className={s.reverse} prefetch={false}>
      {ko ? '외국 면허를 한국 면허로 교환하는 방법 (영어)' : 'Exchanging a foreign license in Korea?'}
      <ArrowRight size={18} aria-hidden="true"/>
    </Link>
  </article>
}
