'use client'

import { useState } from 'react'
import { ArrowRight, Bookmark, BookOpen, Clock3, LibraryBig, Search } from 'lucide-react'
import { bankEffective, categories } from '@/lib/license'
import { bankStorage, blueprint, kind, makeExam, promptText, sample, search, types, type Item, type Progress } from '@/lib/license-bank'
import { ClassPicker, useLearning } from '../progress'
import g from '../license.module.css'
import s from './bank.module.css'

const lists = ['전체', '미학습', '오답', '저장'] as const
export type Browse = { filter: typeof lists[number]; type: string; text: string; page: number }
export const initialBrowse: Browse = { filter: '전체', type: '모든 유형', text: '', page: 0 }
const browseKey = bankStorage + ':browse'

// A different tab may be searching for a different question.
export function useBrowse() {
  const [browse, set] = useState<Browse>(() => {
    try {
      const data: Browse = JSON.parse(sessionStorage.getItem(browseKey) || 'null')
      if (lists.includes(data?.filter) && ['모든 유형', ...types].includes(data.type) &&
        typeof data.text === 'string' && Number.isSafeInteger(data.page) && data.page >= 0) return data
    } catch { /* Browsing still works without session storage. */ }
    return initialBrowse
  })
  function change(next: Browse) {
    set(next)
    try {
      if (next === initialBrowse) sessionStorage.removeItem(browseKey)
      else sessionStorage.setItem(browseKey, JSON.stringify(next))
    } catch { /* Keep this view in memory. */ }
  }
  return [browse, change] as const
}

export function Library({ items, progress, start, clear, browse, setBrowse }: {
  items: Item[]
  progress: Progress
  start: (ids: number[], timed?: boolean, origin?: string) => void
  clear: () => void
  browse: Browse
  setBrowse: (next: Browse) => void
}) {
  const { category } = useLearning()
  const { filter, type, text, page } = browse
  const [clearing, setClearing] = useState(false)
  const { last, saved, scores } = progress
  const attempted = Object.keys(last).length
  const correct = Object.values(last).filter(Boolean).length
  const pct = Math.round(correct / items.length * 1000) / 10
  const unseen = items.filter(q => last[q.id] === undefined)
  const wrong = items.filter(q => last[q.id] === false)
  const next = unseen.length ? unseen : wrong
  const groups = types.map(type => {
    const questions = items.filter(q => kind(q.id) === type)
    const missed = questions.filter(q => last[q.id] === false)
    const fresh = questions.filter(q => last[q.id] === undefined)
    return { type, missed, fresh, size: questions.length, right: questions.length - fresh.length - missed.length }
  })
  const priority = groups.reduce((a,b) => a.missed.length >= b.missed.length ? a : b)
  const pool = search(items.filter(q => type === '모든 유형' || type === kind(q.id)), text)
  const bookmarks = new Set(saved)
  const results = {
    전체: pool,
    미학습: pool.filter(q => last[q.id] === undefined),
    오답: pool.filter(q => last[q.id] === false),
    저장: pool.filter(q => bookmarks.has(q.id)),
  }
  const filtered = results[filter]
  const currentPage = Math.min(page, Math.max(0,Math.ceil(filtered.length / 10) - 1))
  const slice = filtered.slice(currentPage * 10, currentPage * 10 + 10)
  const reset = () => setBrowse(initialBrowse)
  const setPage = (page: number) => {
    setBrowse({ ...browse, page })
    const title = document.getElementById('bank-title')
    title?.focus({preventScroll:true})
    title?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }
  const ids = (rows: Item[]) => rows.map(q => q.id)

  return <>
    <header className={s.intro}>
      <div>
        <span className={g.eyebrow}><LibraryBig size={16} aria-hidden="true"/>한국도로교통공단 · {bankEffective} 시행</span>
        <h1 id="bank-home" tabIndex={-1}>운전면허 문제은행</h1>
        <p>1·2종 보통, 대형·특수 공통 자료입니다. 10문제씩 익히고 오답을 다시 풀어 보세요.</p>
      </div>
      <ClassPicker/>
    </header>
    <div className={s.panels}>
      <section className={s.progress}>
        <h2>나의 학습 현황</h2>
        <div className={s.stats}>
          <span className={s.ring} style={{backgroundImage: 'conic-gradient(#ffb078 ' + pct + '%, #ffffff30 0)'}}>
            <span>{pct}%</span>
          </span>
          <div>
            <p>전체 {items.length.toLocaleString('ko-KR')}문제 중</p>
            <strong>{correct.toLocaleString('ko-KR')}문제 정답</strong>
            <p>미학습 {unseen.length.toLocaleString('ko-KR')} · 오답 {wrong.length}</p>
          </div>
        </div>
        <div className={s.buttons}>
          <button type="button" className={g.primary} onClick={() => start(ids(next.length ? next.slice(0,10) : sample(items,10)))}>
            <BookOpen size={17} aria-hidden="true"/>{unseen.length ? '새 문제' : wrong.length ? '오답' : '무작위'} {next.length ? Math.min(next.length,10) : 10}개 풀기
          </button>
          <button type="button" className={s.ghost} disabled={!wrong.length} onClick={() => start(ids(wrong.slice(0,10)))}>
            오답 복습 ({wrong.length})
          </button>
        </div>
      </section>
      <section className={s.mock}>
        <h2><Clock3 size={22} aria-hidden="true"/>40분 모의고사</h2>
        <p>5개 유형 40문제 · {categories[category].title} 기준은 {categories[category].passing}점입니다.</p>
        <p className={s.timing}>화면을 닫아도 시간이 흐르며 40분 뒤 자동 제출됩니다.</p>
        {scores.length > 0 && <div className={s.history}>
          <span>최근 점수</span>{[...scores].reverse().map((r,i) =>
            <span key={i}>{r.target === categories.first.passing ? '1종' : '2종'} {r.score}점</span>)}
        </div>}
        <button className={g.primary} type="button" onClick={() => start(makeExam(items), true)}>
          모의고사 시작 <ArrowRight size={17} aria-hidden="true"/>
        </button>
      </section>
    </div>
    {wrong.length > 0 && <section className={s.suggestion}>
      <div>
        <h2>{priority.type}부터 복습해 보세요</h2>
        <p>이 유형에 오답이 가장 많이 남았습니다. 틀린 {priority.missed.length}문제 중 최대 10개를 먼저 풀어 보세요.</p>
      </div>
      <button type="button" className={g.secondary} onClick={() => start(ids(sample(priority.missed,10)))}>
        {priority.type} 복습 <ArrowRight size={16} aria-hidden="true"/>
      </button>
    </section>}
    <details className={s.info}>
      <summary>유형별 진도와 남은 문제</summary>
      {groups.map(t => <div className={s.breakdown} key={t.type}>
        <div>
          <b>{t.type} · {t.right} / {t.size} 정답</b>
          <progress value={t.right} max={t.size} aria-label={t.type + ' 정답 수'}/>
        </div>
        <button type="button" className={g.secondary} onClick={() => start(ids(t.missed.length + t.fresh.length
          ? [...t.missed,...t.fresh].slice(0,10) : sample(items.filter(q => kind(q.id)===t.type),10)))}>
          {t.type} 풀기
        </button>
      </div>)}
    </details>
    <details className={s.info}>
      <summary>모의고사 구성과 채점 방법</summary>
      <p>야타 모의고사는 100점 만점입니다. 복수정답은 두 보기를 모두 맞혀야 점수를 받습니다. 미완료 문항은 0점이며 기존 학습 기록은 유지됩니다. 영상 재생 중에도 시간이 흐릅니다.</p>
      <ul>{blueprint.map(b => <li key={b.type + b.answers}>{b.type}{b.type === '문장형' && ' ' + b.answers + '답'} · {b.count}문제 × {b.points}점</li>)}</ul>
      <p>같은 브라우저에서 다시 열면 이어서 풀 수 있습니다. 여러 탭은 한 회차를 공유합니다. 최근 5회 점수가 최신순으로 표시됩니다. 실제 시험 결과와 다를 수 있습니다.</p>
    </details>
    <section className={s.library} aria-labelledby="bank-title">
      <div className={s.row}>
        <h2 id="bank-title" tabIndex={-1}>문제 찾아보기</h2>
        <span aria-live="polite">{filtered.length.toLocaleString('ko-KR')}문제</span>
      </div>
      <div className={s.filters}>
        <div className={s.search}>
          <Search size={19} aria-hidden="true"/>
          <input type="search" aria-label="문제 번호 또는 키워드" placeholder="번호 또는 키워드로 검색" value={text}
            onChange={e => setBrowse({ ...browse, text: e.target.value, page: 0 })}/>
        </div>
        <select value={type} aria-label="문제 유형" onChange={e => setBrowse({ ...browse, type: e.target.value, page: 0 })}>
          {['모든 유형', ...types].map(t => <option key={t}>{t}</option>)}
        </select>
      </div>
      <div className={s.tabs} role="group" aria-label="학습 상태">
        {lists.map(t => <button key={t} type="button" aria-pressed={filter === t}
          onClick={() => setBrowse({ ...browse, filter: t, page: 0 })}>{t} <span>{results[t].length}</span></button>)}
      </div>
      {!!slice.length && (text || type !== '모든 유형' || filter !== '전체') &&
        <button type="button" className={s.batch} onClick={reset}>검색·필터 초기화</button>}
      {!slice.length ? <div className={s.empty}>
        <p>{text || type !== '모든 유형' ? '일치하는 문제가 없습니다.' :
          filter === '저장' ? '문제를 풀 때 책갈피를 누르면 여기에 모입니다.' :
          filter === '미학습' ? '모든 문제를 풀었어요.' : '복습할 오답이 없습니다.'}</p>
        <button type="button" className={g.secondary} onClick={reset}>전체 문제 보기</button>
      </div> : <>
        <div className={s.row}>
          <button type="button" className={g.inline + ' ' + s.batch} onClick={() => start(ids(slice), false, 'bank-title')}>
            이 목록 {slice.length}문제 풀기 <ArrowRight size={16} aria-hidden="true"/>
          </button>
          <button type="button" className={s.batch} onClick={() => start(ids(sample(filtered,10)), false, 'bank-title')}>무작위 풀기</button>
        </div>
        <ol className={s.catalog}>
          {slice.map(q => <li key={q.id}>
            <button id={'bank-item-' + q.id} type="button" onClick={() => start([q.id], false, 'bank-item-' + q.id)}>
              <b>{q.id}번</b>
              <span><small>{kind(q.id)} · {q.answers.length}개 선택 {saved.includes(q.id) && <Bookmark size={13} aria-label="저장됨"/>}</small>
                <span>{promptText(q)}</span></span>
              <em data-state={String(last[q.id])}>{last[q.id] === undefined ? '풀기' : last[q.id] ? '정답' : '오답'}</em>
            </button>
          </li>)}
        </ol>
        <div className={s.pager}>
          <button className={g.secondary} type="button" disabled={!currentPage} onClick={() => setPage(currentPage - 1)}>이전</button>
          <span>{currentPage + 1} / {Math.ceil(filtered.length / 10)}</span>
          <button className={g.secondary} type="button" disabled={(currentPage + 1) * 10 >= filtered.length} onClick={() => setPage(currentPage + 1)}>다음</button>
        </div>
      </>}
    </section>
    {(attempted > 0 || saved.length > 0 || scores.length > 0) && (clearing ? <div className={s.confirm}>
      <p>이 브라우저의 공단 문제은행 진도, 오답, 저장 문제와 모의고사 점수를 모두 지울까요? 지운 기록은 복구할 수 없습니다.</p>
      <div className={s.buttons}>
        <button type="button" className={g.secondary} onClick={() => setClearing(false)}>취소</button>
        <button type="button" className={g.primary} onClick={() => { clear(); reset(); setClearing(false) }}>기록 지우기</button>
      </div>
    </div> : <button type="button" className={s.batch} onClick={() => setClearing(true)}>문제은행 기록 초기화</button>)}
  </>
}
