'use client'

import { useRef, useState } from 'react'
import { ExternalLink, Play, RotateCcw } from 'lucide-react'
import { moviePath, type Item } from '@/lib/license-bank'
import { sitePath } from '@/lib/site-path'
import { Reference } from '../reference'
import g from '../license.module.css'
import s from './bank.module.css'

export function Movie({ item, graded, exam, canReplace, replace, onComplete }: {
  item: Item
  graded: boolean
  onComplete?: () => void
} & ({ exam?: false; canReplace?: never; replace?: never } | {
  exam: boolean
  canReplace: boolean
  replace: () => void
})) {
  const player = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<'idle' | 'active' | 'ended' | 'error'>('idle')
  const video = item.video
  if (!video) return null
  const url = 'https://www.koroad.or.kr/file/FileDown.do?atchFileId=' + video.file + '&fileSn=' + video.part
  const src = sitePath(moviePath(item.id))
  const failed = state === 'error'
  function play() {
    const el = player.current
    if (!el) return
    // preload is a hint. Keep the URL off the media element until the first tap.
    if (!el.getAttribute('src')) el.src = src
    else if (failed) el.load()
    setState('active')
    // Keep play() in the tap handler so mobile browsers see a user gesture.
    el.play().catch(error => {
      if (error.name !== 'AbortError') setState('error')
    })
    el.focus({ preventScroll: true })
  }
  return <div className={s.movie}>
    <div className={s.screen}>
      <video ref={player} controls={state === 'active'} playsInline preload="none"
        aria-label={exam ? '모의고사 문제 영상' : `공단 ${item.id}번 문제 영상`}
        onError={() => setState('error')} onEnded={() => { setState('ended'); onComplete?.() }}
        onPlaying={() => setState('active')}/>
      {state !== 'active' && <button type="button" className={s.play} onClick={play}>
        {state === 'idle' ? <Play fill="currentColor" size={22} aria-hidden="true"/> : <RotateCcw size={22} aria-hidden="true"/>}
        {failed ? '재생 다시 시도' : state === 'ended' ? '영상 다시 보기' : '영상 재생'}
      </button>}
    </div>
    {failed && <p role="alert">영상을 재생할 수 없어요. 연결을 확인하고 다시 시도하거나 공단 원본을 내려받아 주세요.</p>}
    {exam ? <p>영상 재생 중에도 시험 시간은 흐릅니다.</p> : <p>한국도로교통공단 제공 · MP4 변환<br/>재생 시 데이터가 사용됩니다.</p>}
    {(!exam || failed) && <a href={url} target="_blank" rel="noreferrer">공단 원본 다운로드 · {video.format} <ExternalLink size={16} aria-label="새 창"/></a>}
    {item.id === 986 && !exam && <p>공단에서 내려받은 파일명에 998이 표시될 수 있습니다. 이 영상은 986번 주거지역 문제에 사용합니다.</p>}
    {failed && video.format === 'WMV' && exam && <>
      <button className={g.secondary} type="button" disabled={!canReplace} onClick={replace}>MP4 문제로 교체</button>
      <p>{canReplace ? '재생이 어려우면 같은 배점의 다른 동영상 문제로 바꿀 수 있어요.' : '교체하려면 선택한 답을 한 번 더 눌러 취소하세요.'}</p>
    </>}
    {graded && <Reference href={'https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardMovie.do?bbscttSn=' + video.post + '&menuCd=MN-PO-1153'}>공단 게시물 · 정답 포함</Reference>}
  </div>
}
