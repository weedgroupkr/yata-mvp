'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { termsVersion, privacyVersion } from '@/lib/notices'
import { authDestination, authNext, isTeachingPath } from '@/lib/navigation'
import { emailReturn, sitePath } from '@/lib/site-path'

type Role = 'learner' | 'instructor'


function SignupContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const requested = authNext(searchParams.get('next'))
  const registering = requested === '/instructor/register' || isTeachingPath(requested)
  const [learnerNext] = useState(registering ? null : requested)
  const role: Role | null = registering ? 'instructor'
    : requested || searchParams.get('role') === 'learner' ? 'learner' : null
  const next = requested
  const destination = authDestination(next)
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [readPrivacy, setReadPrivacy] = useState(false)

  function chooseRole(choice: Role) {
    if (loading || choice === role) return
    setMessage('')
    const target = choice === 'instructor' ? '/instructor/register' : learnerNext
    // Keep the header, refresh and sign-in links aligned without clearing form inputs.
    window.history.replaceState(null, '', sitePath(target ? '/signup?next=' + encodeURIComponent(target) : '/signup?role=learner'))
  }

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
      options: {
        data: { display_name: displayName.trim(), role, terms_accepted: termsVersion, privacy_read: privacyVersion, ...(role === 'learner' && next ? { post_auth_next: next } : {}) },
        emailRedirectTo: emailReturn('/auth/callback') + (registering ? '?next=%2Finstructor%2Fregister' : next ? '?next=' + encodeURIComponent(next) : ''),
      },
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
      const account = role === 'instructor' ? '교관' : '소비자'
      setMessage(`${account} 계정 회원가입이 완료되었습니다. ${destination.confirmation}`)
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
        <h1>{!next && role === 'learner' ? '소비자 가입을 시작합니다' : destination.title}</h1>
        <p>{!next && role === 'learner' ? '가입 후 원하는 지역에서 교관과 수업을 찾아보세요.' : destination.description}</p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(230px,1fr))',
            gap: 14,
            marginTop: 24,
          }}
        >
          <button type="button" aria-pressed={role === 'learner'} disabled={loading}
            onClick={() => chooseRole('learner')} style={roleStyle(role === 'learner')}>
            <div style={{ fontSize: 30 }}>🚘</div>
            <h3>소비자로 이용할게요</h3>
            <p>교관을 비교하고 예약하며 수업 후 Logbook을 관리합니다.</p>
            {role === 'learner' && <b>✓ 소비자 선택됨</b>}
          </button>

          <button
            type="button"
            aria-pressed={role === 'instructor'}
            disabled={loading}
            onClick={() => chooseRole('instructor')}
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

