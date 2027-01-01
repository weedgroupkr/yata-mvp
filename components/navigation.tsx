'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { authNext } from '@/lib/navigation'
import { sitePath } from '@/lib/site-path'
import type { ComponentProps, ReactNode } from 'react'
import { Bell, BookOpen, CalendarDays, Gauge, GraduationCap, Home, Search, UserRound } from 'lucide-react'
import { Suspense, createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { clearLocations } from '@/lib/location-draft'
import { supabase } from '@/lib/supabase'

export function SiteFrame({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const path = usePathname()
  const english = path === '/en/license' || path.startsWith('/en/license/')
  const language = english ? 'en' : 'ko'
  useEffect(() => { document.documentElement.lang = language }, [language])
  return <>
    <a className="skipLink" lang={language} href="#main-content">{english ? 'Skip to content' : '본문으로 바로가기'}</a>
    {!english && <Header/>}
    <div id="main-content" lang={language} tabIndex={-1}>{children}</div>
    {!english && <>{footer}<BottomNav/></>}
  </>
}

function NavLink(props: ComponentProps<typeof Link>) {
  const pathname = usePathname()
  const href = typeof props.href === 'string' ? props.href.split('?')[0] : props.href.pathname
  const active = typeof props.href === 'string' && props.href.includes('?') ? false : href === '/' ? pathname === '/' : href === '/map' ? ['/map', '/instructors', '/book'].some(path => pathname === path || pathname.startsWith(path + '/')) : href === '/dashboard/instructor' ? pathname === href || pathname.startsWith(href + '/logbook') : !!href && (pathname === href || pathname.startsWith(href + '/'))
  return <Link prefetch={href === '/map' && pathname === '/' ? null : false}
    {...props} aria-current={active ? 'page' : undefined} />
}

type Role = 'learner' | 'instructor' | 'admin' | null

type AccountState = { role: Role; loggedIn: boolean; isAdmin: boolean }
const guest: AccountState = { role: null, loggedIn: false, isAdmin: false }
const serverSnapshot = () => guest

function createAccountStore() {
  let value = guest
  const listeners = new Set<() => void>()
  return {
    read: () => value,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    publish(next: AccountState) {
      if (value.loggedIn === next.loggedIn && value.isAdmin === next.isAdmin && value.role === next.role) return
      value = next
      listeners.forEach(listener => listener())
    },
  }
}

const Account = createContext<ReturnType<typeof createAccountStore> | null>(null)
type BookingReturn = () => string
const BookingNavigation = createContext<React.RefObject<BookingReturn | null> | null>(null)

// Save a pickup only when the visitor actually opens login or signup in this tab.
export function useBookingReturn(prepare: BookingReturn | null) {
  const current = useContext(BookingNavigation)
  useEffect(() => {
    if (!current || !prepare) return
    current.current = prepare
    return () => { if (current.current === prepare) current.current = null }
  }, [current, prepare])
}

export function useAccount() {
  const store = useContext(Account)
  if (!store) throw new Error('AccountProvider missing')
  // A returning session can arrive while Next is still hydrating one of the menus.
  // Each menu starts with the same snapshot as its own server-rendered HTML.
  return useSyncExternalStore(store.subscribe, store.read, serverSnapshot)
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createAccountStore)
  const booking = useRef<BookingReturn | null>(null)
  useEffect(() => {
    let mounted = true
    let generation = 0
    let task: ReturnType<typeof setTimeout> | undefined
    function reset() { store.publish(guest) }
    async function syncUser(userId: string, request: number) {
      if (!mounted || request !== generation) return
      try {
        const [{ data }, { data: admin }] = await Promise.all([
          supabase.from('profiles').select('role').eq('id', userId).maybeSingle(),
          supabase.rpc('is_admin'),
        ])
        if (mounted && request === generation) {
          store.publish({ loggedIn: true, role: (data?.role as Role) ?? null, isAdmin: admin === true })
        }
      } catch {
        if (mounted && request === generation) store.publish({ ...guest, loggedIn: true })
      }
    }
    let currentId: string | undefined
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return
      const userId = session?.user.id
      if (event === 'SIGNED_OUT') clearLocations()
      if (userId === currentId && event === 'TOKEN_REFRESHED') return
      const request = ++generation
      clearTimeout(task)
      if (currentId && currentId !== userId) {
        clearLocations()
        // Remount private pages even if the account was changed in another tab.
        reset()
        if (window.location.pathname !== sitePath('/reset-password')) {
          window.location.replace(sitePath('/'))
          return
        }
      }
      currentId = userId
      if (!userId) { reset(); return }
      // Keep network operations outside the auth callback.
      task = setTimeout(() => void syncUser(userId, request), 0)
    })
    const onRoleChange = () => {
      if (currentId) void syncUser(currentId, ++generation)
    }
    window.addEventListener('yata:rolechange', onRoleChange)
    return () => {
      mounted = false
      window.removeEventListener('yata:rolechange', onRoleChange)
      clearTimeout(task)
      listener.subscription.unsubscribe()
    }
  }, [store])
  return <Account.Provider value={store}><BookingNavigation.Provider value={booking}>{children}</BookingNavigation.Provider></Account.Provider>
}

function GuestLinks({ next, mobile = false }: { next?: string | null; mobile?: boolean }) {
  const booking = useContext(BookingNavigation)
  const router = useRouter()
  function resume(path: '/login' | '/signup'): ComponentProps<typeof Link>['onNavigate'] {
    if (!next?.startsWith('/book?')) return
    return event => {
      const target = authNext(booking?.current?.())
      if (!target) return
      event.preventDefault()
      router.push(path + '?next=' + encodeURIComponent(target))
    }
  }
  const suffix = next ? '?next=' + encodeURIComponent(next) : ''
  if (mobile) return <NavLink href={'/login' + suffix} onNavigate={resume('/login')}><UserRound size={19}/><span>MY</span></NavLink>
  return <>
    <Link prefetch={false} className="ghostBtn mobileLogin" href={'/login' + suffix} onNavigate={resume('/login')}>로그인</Link>
    <Link prefetch={false} className="primarySmall" href={'/signup' + suffix} onNavigate={resume('/signup')}>시작하기</Link>
  </>
}

function ContextualLinks({ mobile = false }: { mobile?: boolean }) {
  const path = usePathname()
  const params = useSearchParams()
  const next = path === '/updates' || (path === '/book' && params.get('instructor')) ? authNext(path + '?' + params.toString())
    : path === '/instructor' || path === '/instructor/register' ? '/instructor/register'
      : path === '/login' || path === '/signup' || path === '/auth/callback' ? authNext(params.get('next')) : null
  return <GuestLinks next={next} mobile={mobile}/>
}

export function Header() {
  const { role, loggedIn, isAdmin } = useAccount()
  const [logoutError, setLogoutError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)

  async function logout() {
    if (loggingOut) return
    setLoggingOut(true); setLogoutError('')
    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      // AccountProvider already replaces the page on sign-out, except when
      // keeping the password recovery result on screen.
      if (window.location.pathname === sitePath('/reset-password')) window.location.replace(sitePath('/'))
    } catch { setLogoutError('로그아웃하지 못했습니다. 연결을 확인하고 다시 시도해주세요.') }
    finally { setLoggingOut(false) }
  }

  return (
    <header className="header">
      <div className="container headerInner">
        <Link prefetch={false} className="brand" href="/" aria-label="야타 홈">
          <Image src={sitePath('/yata.svg')} width={34} height={34} alt="" unoptimized/>야타
        </Link>

        <nav className="desktopNav" aria-label="주 메뉴">
          {isAdmin && <NavLink href="/admin/bookings">관리자</NavLink>}
          <NavLink href="/map">교관 찾기</NavLink>
          {role !== 'instructor' && <NavLink href="/license">면허 가이드</NavLink>}
          {!loggedIn && <NavLink href="/partners">학원 제휴</NavLink>}
          {loggedIn && <NavLink href="/bookings">{role === 'instructor' ? '수강 예약' : '내 예약'}</NavLink>}
          {loggedIn && <NavLink href="/logbook">{role === 'instructor' ? '수강 기록' : 'Logbook'}</NavLink>}
          {role === 'instructor' && <NavLink href="/dashboard/instructor">교관센터</NavLink>}
          {!loggedIn && <NavLink href="/instructor">교관으로 활동하기</NavLink>}
        </nav>

        <div className="navActions">
          {!loggedIn ? (
            <Suspense fallback={<GuestLinks/>}><ContextualLinks/></Suspense>
          ) : (
            <>
              <NavLink href="/updates" aria-label="내 소식" className="inboxLink"><Bell size={20} aria-hidden="true"/></NavLink>
              <Link prefetch={false} className="ghostBtn" href={role === 'instructor' ? '/dashboard/instructor/profile' : '/profile'}>
                내 프로필
              </Link>
              <button className="ghostBtn logoutBtn" type="button" disabled={loggingOut} onClick={logout}>{loggingOut ? '로그아웃 중...' : '로그아웃'}</button>
            </>
          )}
        </div>
      </div>
      {logoutError && <p role="alert" className="container bookingError">{logoutError}</p>}
    </header>
  )
}

export function BottomNav() {
  const { role, loggedIn, isAdmin } = useAccount()

  return (
    <nav className="bottomNav" aria-label="모바일 메뉴">
      <NavLink href="/"><Home size={19}/><span>홈</span></NavLink>
      <NavLink href="/map"><Search size={19}/><span>교관찾기</span></NavLink>
      {isAdmin && <NavLink href="/admin/bookings"><Gauge size={19}/><span>관리자</span></NavLink>}
      {!loggedIn && <NavLink href="/instructor" aria-label="교관으로 활동하기"><GraduationCap size={19}/><span>교관 안내</span></NavLink>}
      {role === 'instructor' ? (
        <NavLink href="/dashboard/instructor"><GraduationCap size={19}/><span>교관센터</span></NavLink>
      ) : (!isAdmin || role === 'learner') && (
        <NavLink href={loggedIn ? "/bookings" : "/login?next=%2Fbookings"}><CalendarDays size={19}/><span>예약</span></NavLink>
      )}
      <NavLink href={loggedIn ? "/logbook" : "/login?next=%2Flogbook"}>
        <BookOpen size={19}/><span>{role === 'instructor' ? '수강기록' : '기록'}</span>
      </NavLink>
      {loggedIn ? (
        <NavLink href={role === 'instructor' ? '/dashboard/instructor/profile' : '/profile'}>
          <UserRound size={19}/><span>MY</span>
        </NavLink>
      ) : <Suspense fallback={<GuestLinks mobile/>}><ContextualLinks mobile/></Suspense>}
    </nav>
  )
}
