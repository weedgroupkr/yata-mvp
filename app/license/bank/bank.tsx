'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Bookmark, Check, Clock3, ExternalLink, X } from 'lucide-react'
import { categories, sources, writtenExam } from '@/lib/license'
import { bankPath, bankStorage, choose, emptyProgress, finish, kind, matches, readProgress, rule, summary, validateBank,
  type Figure, type Item, type Progress, type Round } from '@/lib/license-bank'
import { useLearning } from '../progress'
import { Reference } from '../reference'
import { Library, initialBrowse } from './library'
import g from '../license.module.css'
import s from './bank.module.css'

function Picture({ image, alt }: { image: Figure; alt: string }) {
  const [broken, setBroken] = useState(false)
  if (broken) return <p role="alert">그림을 불러오지 못했습니다. <Reference href={sources.koreanPdf}>원본 PDF 확인</Reference></p>
  return <a className={s.figure} href={bankPath + image.file} target="_blank" rel="noreferrer" aria-label={alt + ' 크게 보기 (새 창)'}>
    <img src={bankPath + image.file} width={image.width} height={image.height} alt={alt} onError={() => setBroken(true)}/>
  </a>
}

function Explanation({ item, picked }: { item: Item; picked: number[] }) {
  const correct = matches(item, picked)
  return <div className={s.explain} data-correct={correct}>
    <strong>{correct ? '정답입니다' : picked.length ? '오답입니다' : '답을 고르지 않았어요'} · 정답 {item.answers.join(', ')}번</strong>
    {!!picked.length && !correct && <p>내 답 {picked.join(', ')}번</p>}
    <h3>공단 해설</h3>
    {item.explanation && <p>{item.explanation}</p>}
    {item.notes?.map((img,i) => <Picture key={img.file} image={img} alt={item.id + '번 해설 그림 ' + (i+1)}/>)}
    <Reference href={sources.koreanPdf}>원본 PDF · {item.page}쪽</Reference>
  </div>
}

function timeLeft(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map(x => String(x).padStart(2, '0')).join(':')
}

export function Bank() {
  const [attempt, setAttempt] = useState(0)
  const [items, setItems] = useState<Item[]>([])
  const [failed, setFailed] = useState(false)
  const [temporary, setTemporary] = useState(false)
  const [progress, setProgress] = useState<Progress>(emptyProgress)
  const [browse, setBrowse] = useState(initialBrowse)
  const [review, setReview] = useState<number | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [now, setNow] = useState(0)
  const { category } = useLearning()
  const heading = useRef<HTMLHeadingElement>(null)
  const feedback = useRef<HTMLDivElement>(null)
  const round = progress.round
  const deadline = !round?.done ? round?.deadline : null

  useEffect(() => {
    const abort = new AbortController()
    async function load() {
      try {
        const response = await fetch(bankPath + 'questions.json', { signal: abort.signal })
        if (!response.ok) throw Error('Bank unavailable')
        const data = validateBank(await response.json())
        if (abort.signal.aborted) return
        let saved = emptyProgress
        try { saved = readProgress(localStorage.getItem(bankStorage), data) }
        catch { setTemporary(true) }
        const time = Date.now()
        setNow(time)
        setProgress(saved.round?.deadline && saved.round.deadline <= time ? finish(saved, data) : saved)
        setItems(data)
      } catch { if (!abort.signal.aborted) setFailed(true) }
    }
    void load()
    return () => abort.abort()
  }, [attempt])

  useEffect(() => {
    if (!items.length) return
    try { localStorage.setItem(bankStorage, JSON.stringify(progress)) }
    catch { setTemporary(true) }
  }, [progress, items])

  useEffect(() => {
    if (!deadline) return
    function tick() {
      const current = Date.now()
      setNow(current)
      if (deadline && current >= deadline) {
        setConfirm(false)
        setProgress(prev => prev.round?.deadline === deadline ? finish(prev, items) : prev)
      }
    }
    const interval = window.setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', tick) }
  }, [deadline, items])

  const index = review ?? round?.index ?? 0
  const id = round?.ids[index]
  const graded = round?.done || (id && round?.checked.includes(id))

  useEffect(() => {
    if (id) {
      const target = graded && !round?.done ? feedback.current : heading.current
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'start', behavior: 'instant' })
    }
  }, [id, graded, round?.done, review])

  if (failed) return <div className={s.empty} role="alert">
    <h1>문제은행</h1><p>문제를 불러오지 못했어요. 연결 상태를 확인하거나 원본 PDF를 이용하세요.</p>
    <button type="button" className={g.secondary} onClick={() => { setFailed(false); setAttempt(a => a+1) }}>다시 불러오기</button>
  </div>
  if (!items.length) return <p className={s.empty} role="status">한국어 문제은행을 불러오는 중입니다.</p>

  function start(ids: number[], timed = false) {
    if (!ids.length) return
    const time = Date.now()
    setNow(time)
    setConfirm(false)
    setReview(null)
    setProgress(p => ({ ...p, round: {
      ids, index: 0, checked: [], selections: {}, done: false, target: categories[category].passing,
      deadline: timed ? time + writtenExam.minutes * 60000 : null,
    } }))
  }

  function change(update: (previous: Progress, active: Round) => Progress) {
    const time = Date.now()
    setProgress(p => {
      const active = p.round
      if (!active) return p
      if (!active.done && active.deadline && time >= active.deadline) return finish(p, items)
      return update(p, active)
    })
  }

  function close() {
    setConfirm(false)
    setReview(null)
    setProgress(p => ({ ...p, round: null }))
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function go(where: number) {
    setConfirm(false)
    if (round?.done) setReview(where)
    else change((p,r) => ({ ...p, round: { ...r, index: where } }))
  }

  function results(r: Round) {
    const { correct, score, wrong, questions } = summary(items,r)
    const missed = wrong.map(q => q.id)
    const counts = Array.from(new Set(wrong.map(q => kind(q.id))))
      .map(type => type + ' ' + wrong.filter(q => kind(q.id) === type).length + '개')
    return <section className={s.result}>
      <span className={g.eyebrow}>{r.deadline ? '야타 모의고사 결과' : '학습 결과'}</span>
      <h1 ref={heading} tabIndex={-1}>{r.deadline ? score + '점 / 100점' : questions.length + '문제 중 ' + correct + '문제 정답'}</h1>
      {r.deadline && <p>{correct}문제 정답 · {r.target === categories.first.passing ? '1종' : '2종'} 보통 연습 기준 {r.target}점{score >= r.target ? '을 충족했어요.' : '까지 ' + (r.target - score) + '점 남았어요.'} 실제 시험 결과와 다를 수 있습니다.</p>}
      <p>{wrong.length ? '복습할 문제 · ' + counts.join(', ') : '모두 맞혔어요. 다른 문제에도 도전해 보세요.'}</p>
      <div className={s.buttons}>
        {!!wrong.length && <button className={g.primary} onClick={() => start(missed)}>오답 {wrong.length}개 다시 풀기</button>}
        <button className={g.secondary} onClick={close}>문제은행으로</button>
      </div>
      <h2>문제별 정답과 해설</h2>
      <p>번호를 누르면 내 답과 공단 해설을 확인할 수 있습니다.</p>
      <div className={s.numbers}>
        {r.ids.map((qid,i) => <button key={qid} onClick={() => go(i)} data-mark={missed.includes(qid) ? 'wrong' : 'right'}
          aria-label={(i+1) + '번째 ' + (missed.includes(qid) ? '오답' : '정답') + ' 해설'}>
          {i+1}{missed.includes(qid) ? <X size={14}/> : <Check size={14}/>}
        </button>)}
      </div>
    </section>
  }

  function renderQuestion(r: Round) {
    const q = items[r.ids[index]-1]
    const picked = r.selections[q.id] ?? []
    const timed = !!r.deadline
    const remaining = Math.max(0, Math.ceil(((r.deadline || 0) - now) / 1000))
    const required = q.answers.length
    const saved = progress.saved.includes(q.id)
    const complete = r.ids.filter(n => r.selections[n]?.length === items[n-1].answers.length).length
    const last = index === r.ids.length - 1
    const submit = () => change(p => finish(p, items))
    const save = () => change((p) => ({...p, saved: saved ? p.saved.filter(n => n !== q.id) : [...p.saved, q.id]}))
    const grade = () => change((p,r) => ({ ...p, last: {...p.last, [q.id]: matches(q,picked)},
      round: { ...r, checked: [...r.checked,q.id] } }))
    const pick = (number: number) => change((p,r) => ({ ...p, round: { ...r,
      selections: { ...r.selections, [q.id]: choose(picked, number, required) } } }))

    return <section className={s.study} aria-label="공단 문제 풀이">
      <div className={s.row}>
        <b>{r.done ? '해설 보기' : timed ? '모의고사' : '유형 연습'} · {index+1} / {r.ids.length}</b>
        {timed && !r.done ? <span className={s.timer} role="timer" data-urgent={remaining < 300}>
          <Clock3 size={17} aria-hidden="true"/>{timeLeft(remaining)}
        </span> : <button type="button" className={s.batch} onClick={r.done ? () => setReview(null) : close}>
          {r.done ? '결과로 돌아가기' : '목록으로'}</button>}
      </div>
      <progress aria-label="답변 완료" value={timed ? complete : r.checked.length} max={r.ids.length}/>
      <div key={q.id} className={s.card}>
        <div className={s.row}>
          <span className={g.eyebrow}>{kind(q.id)} · 공단 {q.id}번{timed && ' · ' + rule(q)?.points + '점'}</span>
          <button type="button" className={s.save} aria-pressed={saved} onClick={save}>
            <Bookmark size={17} fill={saved ? 'currentColor' : 'none'} aria-hidden="true"/>{saved ? '저장됨' : '저장'}
          </button>
        </div>
        <h1 ref={heading} tabIndex={-1}>{q.prompt}</h1>
        {q.figure && <Picture image={q.figure} alt={kind(q.id) + ' ' + q.id + '번 문제 그림'}/>}
        {q.context && <ul className={s.context}>{q.context.map((line,i) => <li key={i}>{line}</li>)}</ul>}
        {q.video && <div className={s.movie}>
          <a href={'https://www.koroad.or.kr/file/FileDown.do?atchFileId=' + q.video.file + '&fileSn=' + q.video.part}
            target="_blank" rel="noreferrer">공단 {q.id}번 영상 다운로드 · {q.video.format} <ExternalLink size={16} aria-label="새 창"/></a>
          <p>내려받은 영상을 보고 답을 고르세요. {q.video.format === 'WMV' && 'WMV 재생이 가능한 앱이나 PC가 필요할 수 있습니다. '}{timed && !r.done && '시험 시간은 계속 흐릅니다.'}</p>
          <Reference href={'https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardMovie.do?bbscttSn=' + q.video.post + '&menuCd=MN-PO-1153'}>공단 게시물 · 정답 포함</Reference>
        </div>}
        <p className={s.hint} aria-live="polite">{required}개 선택 · {picked.length}/{required}
          {!graded && required === 2 && ' · 선택을 취소하려면 한 번 더 누르세요.'}</p>
        <div className={s.options} role="group" aria-label="답 고르기">
          {q.choices.map((choice,i) => {
            const active = picked.includes(i+1)
            const mark = graded && q.answers.includes(i+1) ? 'right' : graded && active ? 'wrong' : undefined
            return <button type="button" key={i} aria-pressed={active} data-mark={mark}
              disabled={!!graded || (required > 1 && picked.length === required && !active)} onClick={() => pick(i+1)}>
              <b>{i+1}</b><span>{choice}</span>
              {mark && <strong>{mark === 'right' ? '정답' : '내 답'}</strong>}
            </button>
          })}
        </div>
        {graded && <div ref={feedback} role="status" tabIndex={-1}><Explanation item={q} picked={picked}/></div>}
        <div className={s.controls}>
          {(timed || r.done) && <button className={g.secondary} disabled={!index} onClick={() => go(index-1)}>이전</button>}
          {!timed && !graded ? <button className={g.primary} disabled={picked.length !== required} onClick={grade}>정답 확인</button>
            : last ? <button className={g.primary} onClick={r.done ? () => setReview(null) : timed ? () => setConfirm(true) : submit}>
              {r.done ? '결과로 돌아가기' : timed ? '제출 준비' : '결과 보기'}</button>
              : <button className={g.primary} onClick={() => go(index+1)}>다음 문제 <ArrowRight size={16} aria-hidden="true"/></button>}
        </div>
      </div>
      {timed && !r.done && <>
        <details className={s.info}>
          <summary>문항 이동 · 답변 완료 {complete} / {r.ids.length}</summary>
          <div className={s.numbers}>{r.ids.map((n,i) => {
            const filled = r.selections[n]?.length === items[n-1].answers.length
            return <button key={n} aria-current={i === index ? 'step' : undefined} data-mark={filled ? 'filled' : undefined}
              aria-label={(i+1) + '번째 ' + (filled ? '답변 완료' : '미완료')} onClick={() => go(i)}>
              {i+1}{filled && <Check size={13}/>}
            </button>
          })}</div>
        </details>
        {confirm ? <div className={s.confirm}>
          <p role="alert">미완료 {r.ids.length - complete}문제는 오답으로 채점됩니다. 제출할까요?</p>
          <div className={s.buttons}>
            <button className={g.secondary} onClick={() => setConfirm(false)}>계속 풀기</button>
            <button className={g.primary} onClick={submit}>제출하고 채점</button>
          </div>
        </div> : <button className={s.batch} onClick={() => setConfirm(true)}>모의고사 제출</button>}
      </>}
    </section>
  }

  return <>
    {temporary && <p role="status" className={s.notice}>저장소를 사용할 수 없어 현재 화면에서만 학습 기록이 유지됩니다.</p>}
    {!round ? <Library items={items} progress={progress} start={start} browse={browse} setBrowse={setBrowse}
      clear={() => setProgress(emptyProgress)}/> :
      round.done && review === null ? results(round) : renderQuestion(round)}
  </>
}
