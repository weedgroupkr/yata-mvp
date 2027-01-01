'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { sitePath } from '@/lib/site-path'

type ProfileData = {
  id: string
  role: 'learner' | 'instructor' | 'admin'
  display_name: string
  phone: string | null
  avatar_url: string | null
  home_area: string | null
}

export default function Profile() {
  const router = useRouter()
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [phone, setPhone] = useState('')
  const [homeArea, setHomeArea] = useState('')

  const loadProfile = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError && userError.name !== 'AuthSessionMissingError' && userError.status !== 401) throw userError
    if (!user) {
      router.replace('/login?next=%2Fprofile')
      return
    }

    const { data, error: profileError } = await supabase
      .from('profiles')
      .select('id, role, display_name, phone, avatar_url, home_area')
      .eq('id', user.id)
      .maybeSingle()

    if (profileError) {
      setError('프로필을 불러오지 못했습니다. 다시 시도해주세요.')
      setLoading(false)
      return
    }

    if (!data) {
      setError('현재 로그인 계정의 프로필을 찾을 수 없습니다.')
      setLoading(false)
      return
    }

    const p = data as ProfileData
    setProfile(p)
    setDisplayName(p.display_name || '')
    setPhone(p.phone || '')
    setHomeArea(p.home_area || '')
    } catch { setError('프로필을 불러오지 못했습니다. 연결을 확인한 뒤 다시 시도해주세요.') }
    finally { setLoading(false) }
  }, [router])

  useEffect(() => { void loadProfile() }, [loadProfile])

  const handleSave = async () => {
    if (!profile || saving) return
    if (!displayName.trim()) {
      setMessage('이름을 입력해주세요.')
      return
    }

    setSaving(true)
    setMessage('')

    try {
    const { data: updated, error: updateError } = await supabase
      .from('profiles')
      .update({
        display_name: displayName.trim(),
        phone: phone.trim() || null,
        home_area: homeArea.trim() || null,
      })
      .eq('id', profile.id)
      .select('id, role, display_name, phone, avatar_url, home_area').single()

    if (updateError || !updated) throw updateError
    setProfile(updated as ProfileData)
    setEditing(false)
    setMessage('프로필이 저장되었습니다.')
    } catch { setMessage('저장 결과를 확인하지 못했습니다. 입력 내용은 유지됩니다. 다시 시도해주세요.') }
    finally { setSaving(false) }
  }

  const handleCancel = () => {
    if (!profile || saving) return
    setDisplayName(profile.display_name || '')
    setPhone(profile.phone || '')
    setHomeArea(profile.home_area || '')
    setEditing(false)
    setMessage('')
  }

  const handleLogout = async () => {
    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      window.location.href = sitePath('/login')
    } catch { setMessage('로그아웃하지 못했습니다. 연결을 확인한 뒤 다시 시도해주세요.') }
  }

  if (loading) return <main className="container section"><p>프로필을 불러오는 중...</p></main>
  if (error) return <main className="container section"><p role="alert">{error}</p><button onClick={() => void loadProfile()}>다시 시도</button><Link href="/login?next=%2Fprofile">로그인</Link></main>
  if (!profile) return null

  const roleLabel = profile.role === 'instructor' ? '운전 교관' : profile.role === 'admin' ? '관리자' : '운전연수 학습자'
  const initial = profile.display_name?.charAt(0) || '?'

  return (
    <main className="container section">
      <div className="pageHead" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div><span>MY YA TA</span><h1>내 프로필</h1></div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {!editing ? (
            <button className="ghostBtn" onClick={() => { setEditing(true); setMessage('') }}>수정</button>
          ) : (
            <>
              <button className="ghostBtn" onClick={handleCancel} disabled={saving}>취소</button>
              <button type="submit" form="profile-editor" className="primaryBtn" disabled={saving}>{saving ? '저장 중...' : '저장'}</button>
            </>
          )}
          <button className="ghostBtn" onClick={handleLogout} disabled={saving}>로그아웃</button>
        </div>
      </div>

      <div className="profileGrid">
        <section className="panel" style={{ minWidth: 0 }}>
          <div className="profileHero">
            <div className="avatarBig">{initial}</div>
            <div style={{ flex: 1, minWidth: 0, width: '100%', overflowWrap: 'anywhere' }}>
              {!editing ? (
                <>
                  <h2>{profile.display_name}</h2>
                  <p>{roleLabel} · {profile.home_area || '지역 미설정'}</p>
                  {profile.phone && <p style={{ marginTop: 6 }}>{profile.phone}</p>}
                </>
              ) : (
                <form id="profile-editor" onSubmit={event => { event.preventDefault(); void handleSave() }}
                  style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 14, width: '100%', maxWidth: 480 }}>
                  <label><div style={{ fontWeight: 700, marginBottom: 6 }}>이름</div><input type="text" autoComplete="name" disabled={saving} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="이름" style={inputStyle} /></label>
                  <label><div style={{ fontWeight: 700, marginBottom: 6 }}>전화번호</div><input type="tel" autoComplete="tel" disabled={saving} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="010-1234-5678" style={inputStyle} /></label>
                  <label><div style={{ fontWeight: 700, marginBottom: 6 }}>지역</div><input type="text" disabled={saving} value={homeArea} onChange={(e) => setHomeArea(e.target.value)} placeholder="예: 서울 강남구" style={inputStyle} /></label>
                </form>
              )}
            </div>
          </div>

          <p><Link href="/logbook">내 연수 시간과 숙련도 확인 →</Link></p>
          {message && <p role="status" style={{ marginTop: 18, fontWeight: 700 }}>{message}</p>}
        </section>

        <section className="panel">
          <h3>다음 예약</h3>
          <p>예약 요청과 확정된 일정을 내 예약에서 확인하세요.</p><Link className="primaryBtn" href="/bookings">내 예약 확인</Link>
          <h3 style={{ marginTop: 28 }}>도움이 필요하신가요?</h3>
          <p><Link href="/updates">내 소식 · 지역 알림과 개인정보 요청 →</Link></p>
          <p><Link href="/support">고객 문의와 이용 안내 →</Link></p>
          <p><Link href="/support#account">회원 탈퇴·개인정보 문의 →</Link></p>
        </section>
      </div>
    </main>
  )
}

const inputStyle = { width: '100%', padding: '12px 14px', borderRadius: 10, border: '1px solid #ddd', fontSize: 16 }
