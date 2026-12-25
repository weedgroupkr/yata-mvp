'use client'

import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import type { Item } from '@/lib/license-bank'
import { Reference } from '../reference'
import g from '../license.module.css'
import s from './bank.module.css'

export function Movie({ item, graded, exam, canReplace, replace }: {
  item: Item
  graded: boolean
  exam: boolean
  canReplace: boolean
  replace: () => void
}) {
  const [failed, setFailed] = useState(false)
  const video = item.video
  if (!video) return null
  const url = 'https://www.koroad.or.kr/file/FileDown.do?atchFileId=' + video.file + '&fileSn=' + video.part
  const mp4 = video.format === 'MP4'
  return <div className={s.movie}>
    <p>{mp4 ? '재생을 누르면 공단 영상을 불러옵니다. 데이터가 사용됩니다.' : '영상을 내려받아 WMV 재생 앱이나 PC로 확인하세요.'}
      {exam && ' 시험 시간은 계속 흐릅니다.'}</p>
    {mp4 && (failed
      ? <p role="alert">바로 재생할 수 없어요. 아래에서 영상을 내려받아 확인하세요.</p>
      : <video controls playsInline preload="none" src={url} onError={() => setFailed(true)}
          aria-label={`공단 ${item.id}번 문제 영상`}/>)}
    <a href={url} target="_blank" rel="noreferrer">공단 {item.id}번 영상 다운로드 · {video.format} <ExternalLink size={16} aria-label="새 창"/></a>
    {item.id === 986 && <p>공단에서 내려받은 파일명에 998이 표시될 수 있습니다. 이 영상은 986번 주거지역 문제에 사용합니다.</p>}
    {!mp4 && exam && <>
      <button className={g.secondary} type="button" disabled={!canReplace} onClick={replace}>MP4 문제로 교체</button>
      <p>{canReplace ? '재생이 어려우면 같은 배점의 다른 동영상 문제로 바꿀 수 있어요.' : '교체하려면 선택한 답을 한 번 더 눌러 취소하세요.'}</p>
    </>}
    {graded && <Reference href={'https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardMovie.do?bbscttSn=' + video.post + '&menuCd=MN-PO-1153'}>공단 게시물 · 정답 포함</Reference>}
  </div>
}
