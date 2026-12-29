'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Bookmark, BookOpen, CirclePlay, Clock3, LibraryBig, Search } from 'lucide-react'
import { bankEffective, categories, sources, writtenExam } from '@/lib/license'
import { bankSize, bankStorage, careWeights, examPlan, kind, makeExam, photoCounts, promptText, sample, search, types, visualCount,
  type Item, type PhotoCount, type Progress } from '@/lib/license-bank'
import { ClassPicker, useLearning } from '../progress'
import { Reference } from '../reference'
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

type Mix = { photos: PhotoCount; setPhotos: (n: PhotoCount) => void }

function ExamGuide({ photos, setPhotos }: Mix) {
  return <details className={s.info}>
    <summary>모의고사 구성과 채점 방법</summary>
    <div className={s.guide}>
      <div>
        <h3>1·2종 보통 학과시험</h3>
        <p>객관식 {writtenExam.count}문항을 {writtenExam.minutes}분 동안 풉니다. {writtenExam.maxScore}점 만점에
          1종 보통은 {categories.first.passing}점 이상, 2종 보통은 {categories.second.passing}점 이상이면 합격입니다.</p>
        <p>두 과목을 함께 출제할 때 도로교통 법령 등은 95%, 차량 관리·점검은 5%입니다.</p>
        <div className={s.links}>
          <Reference href={sources.written}>공단 시험 안내</Reference>
          <Reference href={sources.subjects}>법제처 과목별 비율</Reference>
        </div>
        <h3>야타 연습 기준</h3>
        <fieldset className={s.mix}>
          <legend>사진·일러스트 구성 변경 · 각 3점</legend>
          <div>{photoCounts.map(n => <label key={n}>
            <input type="radio" name="exam-photos" checked={photos === n} onChange={() => setPhotos(n)}/>
            <span>사진 {n} · 일러스트 {visualCount - n}</span>
          </label>)}</div>
        </fieldset>
        <p>공단은 통합 문제은행에서 {writtenExam.count}문항을 임의로 출제한다고 안내합니다. 공개 안내에서는 면허별 제외 번호나 유형별 고정 문항 수와 배점을 확인할 수 없습니다.</p>
        <p>야타는 대형·특수 관련 문제도 포함한 {bankSize.toLocaleString('ko-KR')}문항을 분류해 도로교통 법령 등 {writtenExam.count - careWeights.length}문항과 차량 관리·점검 {careWeights.length}문항을 뽑습니다. 실제 시험과 출제 범위 및 배점이 다를 수 있습니다.</p>
        <Reference href={sources.korean}>공단 문제은행 공지</Reference>
      </div>
      <div>
        <table className={s.weights}>
          <caption>야타 유형별 배점</caption>
          <thead><tr><th scope="col">유형 · 정답 수</th><th scope="col">문항 수</th><th scope="col">문항당</th><th scope="col">합계</th></tr></thead>
          <tbody>{examPlan(photos).map(({ format: b, count }) => <tr key={b.type + b.answers}>
            <th scope="row">{b.type} · {b.answers}답</th>
            <td>{count}</td><td>{b.points}점</td><td>{count * b.points}점</td>
          </tr>)}</tbody>
          <tfoot><tr><th scope="row">전체</th><td>{writtenExam.count}</td><td>–</td><td>{writtenExam.maxScore}점</td></tr></tfoot>
        </table>
        <p>사진형과 일러스트형은 합쳐서 {visualCount}문항입니다. 안전표지형은 931번만 2답이며 다른 표지와 같이 2점입니다.</p>
        <p>2답 문항은 두 개를 모두 맞혀야 점수를 받습니다. 미완료는 0점이며 이전 학습 기록은 유지됩니다.</p>
        <p>영상 재생 중에도 시간이 흐릅니다. 같은 브라우저에서 이어 풀 수 있고 최근 5회 점수를 확인할 수 있습니다.</p>
      </div>
    </div>
  </details>
}

export function Library({ items, progress, start, clear, browse, setBrowse, photos, setPhotos }: {
  items: Item[]
  progress: Progress
  start: (ids: number[], timed?: boolean, origin?: string) => void
  clear: () => void
  browse: Browse
  setBrowse: (next: Browse) => void
} & Mix) {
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
        <p>1·2종 보통과 대형·특수 통합 문제로 연습합니다. 면허를 선택하면 보통면허 합격 기준이 바뀝니다.</p>
        <Link href="/license/videos#written" prefetch={false} className={g.inline}>
          <CirclePlay size={18} aria-hidden="true"/>필기 영상 모아보기
        </Link>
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
        <h2><Clock3 size={22} aria-hidden="true"/>실전 모의고사</h2>
        <p>객관식 {writtenExam.count}문항 · {writtenExam.minutes}분 · {writtenExam.maxScore}점 만점<br/>
          <strong>{categories[category].title} 합격 기준은 {categories[category].passing}점 이상</strong>입니다.</p>
        <p className={s.timing}>사진 {photos} · 일러스트 {visualCount - photos} · 야타 연습 배점<br/>
          시작하면 시간이 계속 흐릅니다. 종료 즉시 점수와 합격 여부를 확인할 수 있습니다.</p>
        {scores.length > 0 && <div className={s.history}>
          <span>최근 점수</span>{[...scores].reverse().map((r,i) =>
            <span key={i}>{r.target === categories.first.passing ? '1종' : '2종'} {r.score}점</span>)}
        </div>}
        <button className={g.primary} type="button" onClick={() => start(makeExam(items, photos), true)}>
          모의고사 시작 <ArrowRight size={17} aria-hidden="true"/>
        </button>
      </section>
    </div>
    <ExamGuide photos={photos} setPhotos={setPhotos}/>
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
