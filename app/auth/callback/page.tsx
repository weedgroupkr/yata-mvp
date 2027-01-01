'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { authNext, instructorDestination, isSharedNext, isTeachingPath, loginLink } from '@/lib/navigation'


export default function AuthCallbackPage() {
  const router = useRouter()
  const [error, setError] = useState('')
  const [retryHref, setRetryHref] = useState('/login')

  useEffect(() => {
    let active = true
    const sp = new URLSearchParams(window.location.search)
    const queryNext = authNext(sp.get('next'))
    setRetryHref(loginLink(queryNext))
    async function finish() {
      const code = sp.get('code')
      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
        if (exchangeError) {
          if (active) setError('이메일 인증 정보를 확인하지 못했습니다. 인증 링크를 다시 확인해주세요.')
          return
        }
      }
      const { data, error } = await supabase.auth.getSession()
      if (!active) return
      if (error || !data.session) {
        setError('이메일 인증 정보를 확인하지 못했습니다. 인증을 완료한 뒤 로그인해주세요.')
        return
      }
      const metaNext = authNext(data.session.user.user_metadata?.post_auth_next ?? null)
      const [{ data: profile, error: profileError }, { data: isAdmin, error: adminError }] = await Promise.all([
        supabase.from('profiles').select('role').eq('id', data.session.user.id).maybeSingle(),
        supabase.rpc('is_admin'),
      ])
      if (profileError || adminError || !profile) throw profileError || adminError || new Error('PROFILE_REQUIRED')
      let destination = queryNext ?? metaNext ?? '/map'
      if (isAdmin) destination = queryNext ?? '/admin/bookings'
      else if (profile.role === 'instructor' && !isSharedNext(destination)) {
        const { data: instructor, error: instructorError } = await supabase.from('instructors').select('id').eq('user_id', data.session.user.id).maybeSingle()
        if (instructorError) throw instructorError
        destination = instructorDestination(destination, !!instructor)
      } else if (profile.role !== 'instructor' && isTeachingPath(destination)) destination = '/instructor'
      if (!active) return
      router.replace(destination)
    }
    void finish().catch(() => { if (active) setError('인증 상태를 확인하지 못했습니다. 연결을 확인한 뒤 다시 로그인해주세요.') })
    return () => { active = false }
  }, [router])

  if (error) return <main className="authShell"><section className="authCard"><h1>인증 확인이 필요합니다</h1><p role="alert">{error}</p><Link href={retryHref} className="primaryBtn full">로그인으로 이동</Link></section></main>
  return <main className="authShell"><section className="authCard"><h1>이메일 인증 확인 중</h1><p>계정 정보를 확인하고 있습니다.</p></section></main>
}
