'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { fetchSlots } from '@/lib/catalog'
import { formatCheckedAt } from '@/lib/bookings'
type Instructor = { id:string; name:string; area:string; vehicle:string; licenses:string[]; specialties:string[]; dual_brake:boolean; insurance_verified:boolean; active:boolean; created_at:string }

export default function AdminInstructorsPage() {
  const router = useRouter()
  const [items, setItems] = useState<Instructor[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [counts, setCounts] = useState<Map<string, number> | null>(null)
  const [checked, setChecked] = useState<number | null>(null)
  const [checking, setChecking] = useState(false)
  const [scheduleError, setScheduleError] = useState(false)
  const request = useRef<AbortController | null>(null)

  async function checkAvailability() {
    if (checking || busy || loading || !items.some(i => i.active)) return
    const ctl = new AbortController()
    request.current = ctl
    setChecking(true)
    setScheduleError(false)
    setCounts(null)
    try {
      const slots = await fetchSlots(ctl.signal)
      if (ctl.signal.aborted) return
      const next = new Map<string, number>()
      for (const slot of slots) next.set(slot.instructor_id, (next.get(slot.instructor_id) ?? 0) + 1)
      setCounts(next)
      setChecked(Date.now())
    } catch {
      if (!ctl.signal.aborted) setScheduleError(true)
    } finally {
      if (request.current === ctl) { request.current = null; setChecking(false) }
    }
  }

  const load = useCallback(async () => {
    request.current?.abort()
    request.current = null
    setChecking(false); setScheduleError(false); setCounts(null); setChecked(null)
    setLoading(true); setError(''); setItems([])
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (!user) { router.replace('/login?next=%2Fadmin%2Finstructors'); return }
      if (userError) throw userError
      const { data: isAdmin, error: adminError } = await supabase.rpc('is_admin')
      if (adminError) throw adminError
      if (isAdmin !== true) { setError('관리자 권한이 필요합니다.'); return }
      const { data, error: listError } = await supabase.rpc('admin_list_instructors')
      if (listError) throw listError
      setItems((data ?? []) as Instructor[])
    } catch { setError('교관 심사 목록을 불러오지 못했습니다. 다시 시도해주세요.') }
    finally { setLoading(false) }
  }, [router])
  useEffect(() => {
    void load()
    return () => { request.current?.abort(); request.current = null }
  }, [load])
  async function review(i: Instructor, insurance: boolean | null, publish: boolean) {
    if (busy) return
    setBusy(i.id); setError('')
    try {
      const { error } = await supabase.rpc('admin_review_instructor', { target_instructor_id:i.id, verified_insurance:insurance, publish })
      if (error) {
        if (error.message.includes('ACADEMY_UNAVAILABLE')) {
          setError('운영 중인 제휴 학원에 소속된 교관만 공개할 수 있습니다. 학원 연결과 제휴 기간을 확인해주세요.')
          return
        }
        if (error.message.includes('INSTRUCTOR_NOT_BOOKABLE')) {
          setError('교관의 보험, 자격, 연수 분야, 보조브레이크와 기본요금을 다시 확인해주세요.')
          return
        }
        throw error
      }
      await load()
    } catch { setError('상태 변경 결과를 확인하지 못했습니다. 목록을 다시 확인해주세요.') }
    finally { setBusy(null) }
  }
  const published = items.filter(i => i.active)
  const withoutTimes = counts ? published.filter(i => !counts.has(i.id)) : []
  return <main className="container section pageTop">
    <div className="pageTitle"><span>YA TA ADMIN</span><h1>교관 승인 관리</h1>
      <Link className="ghostBtn" href="/admin/bookings">예약 운영 관리</Link>
      <Link className="ghostBtn" href="/admin/academies">제휴 학원·소속 교관 관리</Link><p>비공개로 전환해도 보험 확인 기록은 유지됩니다. 학원 소속과 기본요금을 확인한 뒤 공개 여부를 결정하세요.</p>
      <button disabled={loading || !!busy} onClick={() => void load()}>{loading ? '확인 중...' : '목록 새로고침'}</button>
    </div>
    {error && <p role="alert" className="bookingError">{error}</p>}
    {loading ? <p role="status">교관 심사 목록을 불러오는 중...</p> : <div style={{display:'grid',gap:16,marginTop:24}}>
      {!error && items.length === 0 && <div className="panel">등록된 교관이 없습니다.</div>}
      {!error && published.length === 0 && <section className="scheduleNotice" aria-label="첫 교관 공개 안내">
        <strong>현재 수강생에게 공개된 교관이 없습니다.</strong>
        <p>학원 소속과 2시간 요금을 등록하고, 교관의 자격·보험·차량을 확인한 뒤 공개하세요. 교관이 활동지역과 시간을 등록하면 학원별로 첫 수업을 점검할 수 있습니다.</p>
        <div>
          <Link href="/admin/academies#academy-coaches" className="ghostBtn">학원 소속·요금 확인</Link>
          <Link href="/academy" className="ghostBtn">학원 차량 확인</Link>
        </div>
      </section>}
      {published.length > 0 && <section className="panel" aria-label="공개 일정 점검">
        <div className="panelHead">
          <h2>공개 교관 {published.length}명</h2>
          <button className="ghostBtn" type="button" disabled={checking || !!busy} onClick={() => void checkAvailability()}>
            {checking ? '조회 중...' : '공개 일정 확인'}
          </button>
        </div>
        <p>유효한 계약과 운행 차량이 있는 미래 일정을 집계합니다. 예약 확정에는 별도 배차가 필요합니다.</p>
        {counts && <p role="status">예약 가능 {published.length - withoutTimes.length}명 · 공개 일정 없음 {withoutTimes.length}명 · {formatCheckedAt(checked)} 기준</p>}
        {scheduleError && <p role="alert">공개 일정을 확인하지 못했습니다. 다시 조회해주세요.</p>}
      </section>}
      {items.map(i => {
        const ready = i.insurance_verified && i.dual_brake && i.licenses.length > 0
        return <section className="panel" key={i.id}>
          <div className="panelHead"><div><h3>{i.name}</h3><p>{i.area} · {i.vehicle}</p></div><strong>{i.active ? '공개 중' : ready ? '학원·요금 확인 필요' : '검토 필요'}</strong></div>
          {counts && i.active && <p className="scheduleCount">
            {counts.has(i.id) ? '향후 공개 일정 ' + counts.get(i.id) + '개' : '향후 공개 일정 없음 · 교관의 가능 시간, 학원 계약 기간, 차량 배정과 이동 시간을 확인해주세요.'}
          </p>}
          <p>자격 등록: {i.licenses.length ? i.licenses.join(', ') : '없음'}<br/>전문 분야: {i.specialties.length ? i.specialties.join(', ') : '없음'}<br/>보조브레이크 등록: {i.dual_brake ? '예' : '아니오'}<br/>보험 운영 확인: {i.insurance_verified ? '완료' : '미확인'}</p>
          <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
            <button disabled={!!busy || i.insurance_verified || i.active} onClick={() => void review(i, true, false)}>보험 확인 완료</button>
            <button disabled={!!busy || !ready || i.active} className="primaryBtn" onClick={() => void review(i, true, true)}>확인 후 공개</button>
            <button disabled={!!busy || !i.active} onClick={() => void review(i, null, false)}>비공개로 전환</button>
            <button disabled={!!busy || !i.insurance_verified} onClick={() => {
              if (window.confirm(i.name + ' 교관의 보험 확인을 취소하고 비공개로 전환할까요?')) void review(i, false, false)
            }}>보험 확인 취소</button>
          </div>
        </section>
      })}
    </div>}
  </main>
}
