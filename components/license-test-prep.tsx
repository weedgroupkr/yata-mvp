'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { sitePath } from '@/lib/site-path'
import { ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, ChevronDown, Download, MapPin, Printer, Route } from 'lucide-react'
import { links as english, reviewed } from '@/lib/english-license'
import { steps, checkedOn } from '@/lib/license'
import { materials } from '@/lib/license-test-guide'
import { prepLinks, readPrepLocation, retakeDate, stages, testCenters, type Stage } from '@/lib/license-prep'
import { useGuideHash } from './license-navigation'
import { TestScenarios } from './license-test-scenarios'
import s from './license-test-prep.module.css'

type Language = 'ko' | 'en'

function Source({ href, title }: { href: string; title: string }) {
  return href.startsWith('/') ? <Link href={href} prefetch={false}>
    {title}<ArrowRight size={16} aria-hidden="true"/>
  </Link> : <a target="_blank" rel="noreferrer" href={href}>
    {title}<ArrowUpRight size={16} aria-hidden="true"/>
  </a>
}

function Center({ lang, stage, center }: ReturnType<typeof readPrepLocation> & { lang: Language }) {
  const ko = lang === 'ko'
  const centers = ko ? testCenters : [...testCenters].sort((a, b) => a.en < b.en ? -1 : 1)
  return <section className={s.center}>
    <h2><MapPin size={21} aria-hidden="true"/><label htmlFor="exam-center">{ko ? '내 시험장' : 'Your test center'}</label></h2>
    <div className={s.select}>
      <select id="exam-center" value={center?.id ?? ''} onChange={event => {
        const id = event.target.value
        window.location.hash = stage + (id ? '-' + id : '')
      }}>
        <option value="">{ko ? '전국 시험장 ' + centers.length + '곳 중 선택' : 'Choose one of ' + centers.length + ' centers'}</option>
        {centers.map(c => <option key={c.id} value={c.id}>
          {ko ? c.address.split(' ')[0] + ' · ' + c.ko : c.en + ' · ' + c.ko}
        </option>)}
      </select>
      <ChevronDown size={19} aria-hidden="true"/>
    </div>
    <div aria-live="polite">
      {center ? <>
        <strong className={s.centerName}>{center[lang]} {ko ? '운전면허시험장' : 'test center'}</strong>
        <p lang="ko">{center.address}</p>
        {center.offsiteExam
          ? <p className={s.alert}>{ko ? '시험장 안에 신체검사실이 없습니다. 기존 검진 결과를 사용할 수 없다면 병원에서 먼저 검사받으세요.'
            : 'No on-site clinic. If an existing checkup is not accepted, complete the physical check at a hospital before visiting.'}</p>
          : <p>{ko ? '신체검사실 운영 시간과 점심 휴게 시간을 방문 전에 확인하세요.'
            : 'Check clinic hours and lunch closures before you go.'}</p>}
        <div className={s.resources}>
          <Source title={center[lang] + (ko ? ' 시험장 공지' : ' notices (Korean)')} href={center.notices}/>
          <Source title={center[lang] + (ko ? ' 도로주행 코스 영상' : ' route videos (Korean)')} href={center.videos}/>
        </div>
        <h3 className={s.routeTitle}>{ko ? '공단 코스별 영상 · YouTube' : 'KoROAD videos · YouTube (Korean)'}</h3>
        <div className={s.routes}>
          {center.routes.map(({ letter, url }) => <Source key={letter} href={url}
            title={ko ? letter + '코스' : 'Route ' + letter}/>)}
        </div>
        {ko && <Source href={'/license/videos#road-' + center.id} title="야타에서 코스별 영상 보기"/>}
        <p className={s.small}>{ko
          ? '영상은 촬영 당시의 경로입니다. 변경 사항과 예비 코스는 시험장 공지에서 확인하세요. 실제 운전 중에는 현장 표지와 신호를 따르세요.'
          : 'Routes may have changed since filming. Check recent notices for updates and reserve routes. Follow current signs and signals when driving.'}</p>
      </> : <p>{ko ? '시험장을 고르면 주소, 신체검사 안내, 해당 시험장의 공지와 코스 영상이 나옵니다.'
        : 'Select a center for its Korean address, clinic information, local notices and route videos.'}</p>}
    </div>
    <div className={s.resources}>
      <Source title={ko ? '공단 전국 시험장 안내' : 'All centers in English'} href={ko ? prepLinks.offices : english.offices}/>
      {!center && <Source title={ko ? '전국 도로주행 영상' : 'All route videos (Korean)'} href={prepLinks.videos}/>}
    </div>
  </section>
}

function Retake({ stage, lang }: { stage: 'written' | 'course' | 'road'; lang: Language }) {
  const [value, setValue] = useState('')
  const ko = lang === 'ko'
  const first = retakeDate(value, stage)
  const cost = steps.find(step => step.id === stage)!.fee.toLocaleString('en-US')
  const formatted = first && new Intl.DateTimeFormat(ko ? 'ko-KR' : 'en-US', {
    dateStyle: 'full', timeZone: 'UTC',
  }).format(new Date(first + 'T00:00:00Z'))
  return <section className={s.retake}>
    <h2><CalendarDays size={21} aria-hidden="true"/>{ko ? '재응시일 계산' : 'Retake date'}</h2>
    <p>{stage === 'written' ? (ko ? '필기는 불합격 다음 날부터' : 'Written test from the following day')
      : (ko ? '기능과 도로주행은 불합격일 3일 뒤부터' : 'Driving tests from three days after failure')}
      {' · '}{ko ? cost + '원' : '₩' + cost}</p>
    <label htmlFor="failed-on">{ko ? '불합격한 날짜' : 'Date of failed attempt'}</label>
    <input type="date" id="failed-on" min="2000-01-01" max="2099-12-31" value={value} onChange={e => setValue(e.target.value)}/>
    <div role="status">
      {value && (formatted ? <strong>{ko ? '가장 이른 날' : 'Earliest date'} · {formatted}</strong>
        : <p>{ko ? '날짜를 확인하세요.' : 'Check the date.'}</p>)}
    </div>
    <p className={s.small}>{ko ? '대기 기간만 반영한 날짜입니다. 응시 자격, 면허 유효기간, 휴무와 잔여석을 따로 확인하세요.'
      : 'This only accounts for the waiting period. Check eligibility, permit expiry, closures and available slots.'}</p>
    {stage === 'road' && <p>{ko ? '불합격했다면 시험 종료 후 시험관에게 채점표 사본과 감점 이유를 요청하세요.'
      : 'If you fail, ask the examiner for your score sheet and an explanation of deductions after the test.'}</p>}
  </section>
}
export function TestPrep({ lang }: { lang: Language }) {
  const ko = lang === 'ko'
  const { stage, center } = readPrepLocation(useGuideHash())
  const guide = materials[lang][stage]
  const driving = stage === 'course' || stage === 'road'
  const nav = useRef<HTMLElement>(null)
  const step = stages.findIndex(item => item.id === stage)
  const next = stages[step + 1]
  const target = (key: Stage) => '#' + key + (center ? '-' + center.id : '')

  return <article className={s.prep}>
    <header>
      {!ko && <Link className={s.back} href="/en/license/new"><ArrowLeft size={16} aria-hidden="true"/>First license guide</Link>}
      <strong><Route size={19} aria-hidden="true"/>{ko ? '1·2종 보통 · 시험장 직접 응시' : 'Class 1 & 2 ordinary · Test center route'}</strong>
      <div className={s.head}>
        <h1>{ko ? '운전면허 시험 실전 준비' : 'Driving test preparation'}</h1>
        <div className={s.tools}>
          <a href={sitePath('/study/YATA-driving-test-' + lang + '.pdf')} download>
            <Download size={17} aria-hidden="true"/>{ko ? '실전 노트 PDF · 8쪽' : '8-page PDF workbook'}
          </a>
          <button type="button" onClick={() => window.print()}><Printer size={17} aria-hidden="true"/>{ko ? '인쇄' : 'Print'}</button>
        </div>
      </div>
      <p>{ko ? '지금 준비하는 단계를 선택하세요. 시험장을 고르면 공지와 주행 영상을 바로 볼 수 있어요.'
        : 'Pick a stage, then choose a test center to find its notices and route videos.'}</p>
    </header>
    <nav ref={nav} className={s.tabs} aria-label={ko ? '시험 준비 단계' : 'Test stage'}>
      {stages.map((item,i) => <a key={item.id} href={target(item.id)} aria-current={item.id === stage ? 'step' : undefined}>
        <span aria-hidden="true">{i+1}</span>{item[lang]}
      </a>)}
    </nav>
    <div className={s.columns} data-intro={stage === 'visit'}>
      <div className={s.lesson}>
        <section className={s.panel}>
          <h2>{guide.title}</h2>
          <p>{guide.summary}</p>
          {driving && <button type="button" className={s.shortcut} onClick={() => {
            const practice = document.getElementById('practice-heading')
            practice?.focus({ preventScroll: true })
            practice?.scrollIntoView({ block: 'start', behavior: 'instant' })
          }}>{ko ? '감점·실격 연습으로 이동' : 'Go to practice scenarios'}<ArrowRight size={16} aria-hidden="true"/></button>}
          <ol>
            {guide.steps.map(([title, text],i) => <li key={title}>
              <b aria-hidden="true">{i+1}</b>
              <div><h3>{title}</h3><p>{text}</p></div>
            </li>)}
          </ol>
          <div className={s.resources}>
            {guide.sources.map(([title, href]) => <Source key={href} title={title} href={href}/>)}
          </div>
        </section>
        <div className={s.printOnly}>
          {center && <>
            <h3>{center[lang]} {ko ? '운전면허시험장' : 'test center'}</h3>
            <p lang="ko">{center.address}</p>
            {center.offsiteExam && <p>{ko ? '시험장 내 신체검사실 없음 · 방문 전 병원 검사 필요 여부 확인' : 'No on-site clinic. Check whether you need a hospital visit.'}</p>}
          </>}
          {driving && <p>{ko ? '신분증과 응시원서 지참 · 도로주행은 연습면허 부착 · 시험 30분 전까지 민원실 도착'
            : 'Arrive 30 minutes early with ID and your application. Attach the permit for the road test.'}</p>}
          <p>{ko ? '야타 · ' + checkedOn + ' 확인 · 출처 한국도로교통공단 및 도로교통법령'
            : 'YATA · Reviewed ' + reviewed + ' · KoROAD and the Korean Road Traffic Act and regulations'}</p>
        </div>
        {driving && <TestScenarios key={stage} lang={lang} test={stage}/>}
      </div>
      <aside className={s.side}>
        <Center center={center} stage={stage} lang={lang}/>
        {driving && <section className={s.booking}>
          <h2>{ko ? '기능·도로주행 접수' : 'Book a driving test'}</h2>
          <p>{ko ? '시험 시작 30분 전까지 신분증과 응시원서를 들고 민원실에 도착하세요. 도로주행은 연습면허가 붙은 원서를 준비하세요.'
            : 'Arrive at the counter at least 30 minutes early with ID and the application form. Attach the learner’s permit for the road test.'}</p>
          <div className={s.resources}>
            <Source href={prepLinks.dates} title={ko ? '시험 일정·변경 기한' : 'Dates and deadlines (Korean)'}/>
            <Source href={prepLinks.registration} title={ko ? '공단 시험 접수 · 본인인증' : 'Apply with ID verification (Korean)'}/>
          </div>
        </section>}
        {(driving || stage === 'written') && <Retake stage={stage} lang={lang} key={stage}/>}
      </aside>
    </div>
    <div className={s.end}>
      <p className={s.small}>{ko ? checkedOn + ' 확인 · 연습 자료는 출발 전에 보세요. 운전 중에는 휴대전화를 사용하지 마세요.'
        : 'Reviewed ' + reviewed + '. Study before setting off. Never use a phone while driving.'}</p>
      {next ? <a href={target(next.id)} onClick={() => nav.current?.scrollIntoView({ block: 'center', behavior: 'instant' })}>
        {ko ? '다음 단계' : 'Next'} · {next[lang]}<ArrowRight size={17} aria-hidden="true"/>
      </a> : <Link href={ko ? '/license' : '/en/license/new'}>{ko ? '최종 면허증 발급 준비물' : 'Final license checklist'}<ArrowRight size={17} aria-hidden="true"/></Link>}
    </div>
  </article>
}
