'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { editorTarget, readVerifiedRelease, sourcePage } from '@/lib/academy-release'
import s from './center-status.module.css'

type Status = 'checking' | 'ready' | 'unknown' | 'wrongProject' | 'pending'
type Target = NonNullable<Awaited<ReturnType<typeof editorTarget>>>

// Mounted only after the existing platform admin overview has succeeded.
export function CenterStatus() {
  const [status, setStatus] = useState<Status>('checking')
  const [target, setTarget] = useState<Target | null>(null)
  const [pendingFile, setPendingFile] = useState(false)
  const [file, setFile] = useState('')
  const [message, setMessage] = useState('')
  const generation = useRef(0)
  const download = useRef<AbortController | null>(null)
  const opened = useRef(false)
  const check = useCallback(async () => {
    const id = ++generation.current
    download.current?.abort()
    opened.current = false
    setStatus('checking')
    setTarget(null)
    setFile('')
    setPendingFile(false)
    setMessage('')
    try {
      const {data, error} = await supabase.rpc('dispatch_schools')
      if (generation.current !== id) return
      if (!error && data?.admin === true && Array.isArray(data.schools)) {
        setStatus('ready')
        return
      }
      if (error?.code !== 'PGRST202') throw Error('CANNOT_CONFIRM')
      const [auth, destination] = await Promise.all([
        supabase.rpc('is_admin'), editorTarget(process.env.NEXT_PUBLIC_SUPABASE_URL),
      ])
      if (generation.current !== id) return
      if (auth.error || auth.data !== true) throw Error('CANNOT_CONFIRM')
      setTarget(destination)
      setStatus(destination ? 'pending' : 'wrongProject')
    } catch {
      if (generation.current === id) setStatus('unknown')
    }
  }, [])

  useEffect(() => {
    void check()
    function onReturn() {
      if (opened.current && document.visibilityState === 'visible') void check()
    }
    window.addEventListener('focus', onReturn)
    document.addEventListener('visibilitychange', onReturn)
    return () => {
      generation.current++
      download.current?.abort()
      window.removeEventListener('focus', onReturn)
      document.removeEventListener('visibilitychange', onReturn)
    }
  }, [check])

  async function prepare() {
    if (pendingFile || !target || status !== 'pending') return
    const id = generation.current
    const controller = new AbortController()
    download.current = controller
    const timer = window.setTimeout(() => controller.abort(), 12000)
    setPendingFile(true)
    setMessage('')
    try {
      const text = await readVerifiedRelease(controller.signal)
      if (generation.current === id) setFile(text)
    } catch {
      if (generation.current === id) setMessage('파일을 검증하지 못했습니다. 연결을 확인하고 다시 시도해주세요.')
    } finally {
      window.clearTimeout(timer)
      if (generation.current === id) setPendingFile(false)
    }
  }

  async function copy() {
    if (!target || !file || status !== 'pending') return
    const id = generation.current
    try {
      await navigator.clipboard.writeText(file)
      if (generation.current === id) setMessage('복사했습니다. YATA 편집기의 새 쿼리에 붙여넣고 대상 프로젝트를 확인해주세요.')
    } catch {
      if (generation.current === id) setMessage('복사가 차단됐습니다. 아래 SQL 전문을 펼쳐 직접 복사해주세요.')
    }
  }

  return <section className={'panel '+s.card} aria-labelledby="center-status">
    <div className={s.row}>
      <h2 id="center-status">학원 센터 연결 확인</h2>
      <button type="button" className="ghostBtn" disabled={status==='checking'} onClick={() => void check()}>연결 다시 확인</button>
    </div>
    <div role="status" aria-live="polite">
      {status==='checking' && '학원 목록을 불러올 수 있는지 확인 중입니다.'}
      {status==='ready' && <span className={s.ready}>학원 목록 연결 정상 · <Link href="/academy">예약표 열기 →</Link></span>}
      {status==='unknown' && '연결 상태를 확인하지 못했습니다. 운영자 로그인과 네트워크를 확인해주세요.'}
      {status==='wrongProject' && 'YATA 운영 프로젝트를 확인할 수 없어 적용 안내를 숨겼습니다.'}
      {status==='pending' && '학원 목록 기능을 찾지 못했습니다. 방금 적용했다면 잠시 뒤 다시 확인해주세요.'}
    </div>
    {status==='pending' && target && <details className={s.steps}>
      <summary>운영자용 최초 연결 절차</summary>
      <p>Supabase에서 YATA 운영 DB를 관리하는 담당자만 진행해주세요. 이 페이지에서는 SQL을 실행하지 않습니다.</p>
      <p>대상 프로젝트 <code>{target.ref}</code></p>
      <ol>
        <li>적용 파일을 확인하고 복사합니다. 직원 권한과 차량, 배차를 위한 테이블과 접근 규칙을 추가합니다.</li>
        <li>아래 편집기에서 프로젝트 ID를 대조하고 새 쿼리에 붙여넣으세요. 처음 적용할 때만 Run을 누르세요.</li>
        <li>성공 후 이 화면에 돌아오면 학원 목록 연결을 다시 확인합니다. 오류가 나면 반복 실행하지 마세요.</li>
      </ol>
      <div className={s.row}>
        <a href={sourcePage} target="_blank" rel="noopener noreferrer">검증 대상 원본 보기 ↗</a>
        {!file ? <button className="ghostBtn" type="button" disabled={pendingFile} onClick={()=>void prepare()}>
          {pendingFile ? '파일 확인 중' : '적용 파일 확인'}</button> :
          <button className="primarySmall" type="button" onClick={()=>void copy()}>검증된 SQL 복사</button>}
        <a href={target.href} target="_blank" rel="noopener noreferrer" onClick={()=>{opened.current=true}}>YATA SQL 편집기 열기 ↗</a>
      </div>
      {message && <p role="status">{message}</p>}
      {file && <details><summary>SQL 전문 확인</summary>
        <textarea readOnly spellCheck={false} rows={10} value={file} aria-label="검증된 SQL 전문" onFocus={e=>e.currentTarget.select()}/>
      </details>}
    </details>}
  </section>
}
