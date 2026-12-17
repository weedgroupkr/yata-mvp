'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { termsVersion, privacyVersion } from '@/lib/notices'
import { authNext, isUpdatesNext } from '@/lib/navigation'

type Role = 'learner' | 'instructor'


function SignupContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const next = authNext(searchParams.get('next'))

  const registering = next === '/instructor/register'
  const updates = isUpdatesNext(next)
  const [role, setRole] = useState<Role | null>(registering ? 'instructor' : next ? 'learner' : null)
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [readPrivacy, setReadPrivacy] = useState(false)

  async function handleSignup(event: React.FormEvent) {
    event.preventDefault()
    if (loading) return
    setMessage('')

    if (!role) {
      setMessage('소비자 또는 교관 중 하나를 선택해주세요.')
      return
    }
    if (!agreed || !readPrivacy) {
      setMessage('이용약관 동의와 개인정보처리방침 확인이 필요합니다.')
      return
    }

    if (!displayName.trim()) { setMessage('이름을 입력해주세요.'); return }
    setLoading(true)
    try {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: displayName.trim(), role, terms_accepted: termsVersion, privacy_read: privacyVersion, ...(role === 'learner' && next ? { post_auth_next: next } : {}) }, emailRedirectTo: `${window.location.origin}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ''}` },
    })

    if (error) {
      const code = error.code || ''
      setMessage(code === 'over_email_send_rate_limit' || /email rate limit/i.test(error.message)
        ? '현재 인증 메일 발송 한도에 도달했습니다. 반복해서 가입하지 말고 잠시 후 다시 시도해주세요. 계속되면 고객 문의로 알려주세요.'
        : code === 'over_request_rate_limit' || error.status === 429
          ? '요청이 많아 잠시 제한되었습니다. 잠시 후 다시 시도해주세요.'
          : code === 'weak_password' ? '더 안전한 비밀번호를 사용해주세요. 12자 이상으로 입력해주세요.'
            : '회원가입을 완료하지 못했습니다. 입력 내용을 확인하고 다시 시도해주세요. 이미 가입했다면 로그인 또는 비밀번호 재설정을 이용해주세요.')
      setLoading(false)
      return
    }

    if (data.session) {
      router.push(role === 'instructor' ? '/instructor/register' : (next ?? '/map'))
      router.refresh()
    } else {
      setMessage(
        role === 'instructor'
          ? '교관 계정 회원가입이 완료되었습니다. 이메일 인증 후 로그인하면 교관 등록으로 이동합니다.'
          : updates ? '회원가입이 완료되었습니다. 이메일 인증 후 로그인해 내 소식을 확인해주세요.' : next
            ? '소비자 계정 회원가입이 완료되었습니다. 이메일 인증 후 이 화면의 로그인 버튼으로 돌아오면 선택한 예약 내용을 이어갈 수 있습니다.'
            : '소비자 계정 회원가입이 완료되었습니다. 이메일 인증 후 로그인해주세요.',
      )
    }
    } catch { setMessage('연결을 확인한 뒤 다시 시도해주세요.') }
    finally { setLoading(false) }
  }

  const roleStyle = (selected: boolean): React.CSSProperties => ({
    width: '100%',
    textAlign: 'left',
    padding: 22,
    borderRadius: 18,
    border: selected ? '2px solid #ff4b12' : '1px solid #e5e5e5',
    background: selected ? '#fff4ef' : '#fff',
    cursor: 'pointer',
  })

  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : '/login'

  return (
    <main className="authShell">
      <section className="authCard wide">
        <div className="eyebrow">JOIN YA TA</div>
        <h1>{updates ? '지역 알림과 내 소식' : registering ? '교관 가입을 시작합니다' : next ? '예약을 계속하려면 가입해주세요' : '야 타 시작하기'}</h1>
        <p>
          {updates ? '가입 후 지역과 희망 시간대를 설정할 수 있습니다.' : registering ? '교관을 선택하고 가입한 뒤 소속과 수업 정보를 등록해주세요.' : next
            ? '이 탭에서 가입을 마친 후 예약을 이어갈 수 있습니다. 새 탭에서는 시작 장소를 다시 확인해주세요.'
            : '먼저 어떤 방식으로 야 타를 이용할지 선택해주세요.'}
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(230px,1fr))',
            gap: 14,
            marginTop: 24,
          }}
        >
          <button type="button" onClick={() => setRole('learner')} style={roleStyle(role === 'learner')}>
            <div style={{ fontSize: 30 }}>🚘</div>
            <h3>소비자로 이용할게요</h3>
            <p>교관을 비교하고 예약하며 수업 후 Logbook을 관리합니다.</p>
            {role === 'learner' && <b>✓ 소비자 선택됨</b>}
          </button>

          <button
            type="button"
            onClick={() => setRole('instructor')}
            style={roleStyle(role === 'instructor')}
          >
            <div style={{ fontSize: 30 }}>🧑‍🏫</div>
            <h3>교관으로 활동할게요</h3>
            <p>자격, 차량, 활동지역을 등록하고 예약과 수업을 관리합니다.</p>
            {role === 'instructor' && <b>✓ 교관 선택됨</b>}
          </button>
        </div>

        <form onSubmit={handleSignup} style={{ marginTop: 28, display: 'grid', gap: 14 }}>
          <label>
            이름
            <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} required />
          </label>
          <label>
            이메일
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label>
            비밀번호
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              placeholder="12자 이상"
              required
            />
          </label>
          <label style={{ display: 'flex', gap: 10 }}>
            <input
              type="checkbox"
              checked={agreed}
              onChange={(event) => setAgreed(event.target.checked)}
              required
              style={{ width: 18 }}
            />
            <span>
              <Link href="/terms" target="_blank">이용약관</Link>에 동의합니다. (필수)
            </span>
          </label>
          <label style={{ display:'flex', gap:10, alignItems:'flex-start' }}>
            <input type="checkbox" required checked={readPrivacy} onChange={e=>setReadPrivacy(e.target.checked)}
              style={{width:18,height:18,flexShrink:0}}/>
            <span>
              <Link href="/privacy" target="_blank">개인정보처리방침</Link>을 확인했습니다. (필수)
            </span>
          </label>
          <p className="helper">계정과 개인 연수 기록은 탈퇴까지 보관합니다. 예약·문의 정보는 처리 목적을 달성하면 파기합니다. 법령상 보존 대상은 정해진 기간만 별도로 보관합니다. 학원에 정보를 제공할 때는 예약 단계에서 따로 동의를 받습니다.</p>
          <button className="primaryBtn full" disabled={loading || !role || !agreed || !readPrivacy}>
            {loading
              ? '가입 중...'
              : role === 'instructor'
                ? '교관으로 가입하기'
                : role === 'learner'
                  ? '소비자로 가입하기'
                  : '이용 유형을 선택해주세요'}
          </button>
        </form>

        {message && <p role="status" style={{ marginTop: 16, fontWeight: 700 }}>{message} <Link href="/support">고객 문의</Link></p>}
        <p className="authFoot">
          이미 계정이 있나요? <Link href={loginHref}>로그인</Link>
        </p>
      </section>
    </main>
  )
}

export default function Signup() {
  return (
    <Suspense
      fallback={
        <main className="authShell">
          <section className="authCard">회원가입 화면을 준비하는 중...</section>
        </main>
      }
    >
      <SignupContent />
    </Suspense>
  )
}

