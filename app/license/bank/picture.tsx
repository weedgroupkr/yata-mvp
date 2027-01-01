'use client'

import { useEffect, useRef, useState } from 'react'
import { Minus, Plus, X, ZoomIn } from 'lucide-react'
import { sources } from '@/lib/license'
import { bankPath, type Figure } from '@/lib/license-bank'
import { sitePath } from '@/lib/site-path'
import { Reference } from '../reference'
import s from './bank.module.css'

export function Picture({ image, alt, remaining, inline }: { image: Figure; alt: string; remaining?: string; inline?: boolean }) {
  const [broken, setBroken] = useState(false)
  const [zoom, setZoom] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const open = zoom > 0
  const src = sitePath(bankPath + image.file)
  useEffect(() => {
    if (!open) return
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [open])

  if (broken) return <div role="alert">
    <p>그림을 불러오지 못했어요. 연결 상태를 확인해 주세요.</p>
    <button type="button" className={s.batch} onClick={() => setBroken(false)}>그림 다시 불러오기</button>
    {!remaining && <>{' · '}<Reference href={sources.koreanPdf}>원본 PDF 확인</Reference></>}
  </div>
  return <>
    <button type="button" className={inline ? s.inlineFigure : s.figure} aria-label={alt + ' 크게 보기'} aria-haspopup="dialog" onClick={() => setZoom(1)}>
      <img src={src} width={image.width} height={image.height} alt={alt} onError={() => { setZoom(0); setBroken(true) }}/>
      {inline ? <ZoomIn size={15} aria-hidden="true"/> : <span><ZoomIn size={17} aria-hidden="true"/>크게 보기</span>}
    </button>
    {open && <dialog ref={dialog} className={s.viewer} aria-label={alt + ' 확대'} onCancel={() => setZoom(0)}>
      <div className={s.row}>
        <strong>{alt}</strong>
        {remaining && <span role="timer">{remaining} 남음</span>}
        <button type="button" aria-label="그림 닫기" onClick={() => setZoom(0)}><X size={20}/></button>
      </div>
      <div className={s.canvas} tabIndex={0} aria-label="확대한 그림 이동" role="region">
        <img src={src} alt={alt} style={{ width: zoom * 100 + '%' }}/>
      </div>
      <div className={s.row}>
        <button type="button" aria-label="그림 축소" disabled={zoom === 1} onClick={() => setZoom(zoom-1)}><Minus size={20}/></button>
        <span aria-live="polite">{zoom * 100}%</span>
        <button type="button" aria-label="그림 확대" disabled={zoom === 3} onClick={() => setZoom(zoom+1)}><Plus size={20}/></button>
        <Reference href={src}>새 창</Reference>
      </div>
    </dialog>}
  </>
}
