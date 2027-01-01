// Preserve booking query strings but never redirect to another origin.
export function safeNext(value: unknown): string | null {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') ||
      /[\\\u0000-\u0020\u007f]/.test(value)) return null
  try {
    const url = new URL(value, 'https://yata.invalid')
    if (url.origin !== 'https://yata.invalid' || url.pathname.startsWith('//')) return null
    return `${url.pathname}${url.search}${url.hash}`
  } catch { return null }
}

// Legacy links may include a pickup address. Never copy it into signup metadata
// or email redirects. The booking form asks for it again in another tab.
export function authNext(value: unknown): string | null {
  const safe = safeNext(value)
  if (!safe) return null
  const url = new URL(safe, 'https://yata.invalid')
  if (url.pathname === '/instructor/register' || url.pathname === '/profile') return url.pathname
  if (url.pathname.startsWith('/dashboard/instructor')) {
    return isTeachingPath(url.pathname) ? url.pathname : '/dashboard/instructor'
  }
  const params = new URLSearchParams()
  const allowed = url.pathname === '/book'
    ? ['instructor', 'purpose', 'date', 'time', 'draft']
    : url.pathname === '/updates' ? ['draft'] : ['purpose', 'draft']
  for (const key of allowed) {
    const item = url.searchParams.get(key)
    if (item && (key !== 'draft' || /^[0-9a-f]{32}$/.test(item))) params.set(key, item)
  }
  if (url.pathname === '/book' && params.has('draft')) {
    for (const key of ['time', 'purpose']) {
      if (url.searchParams.get(key) === '') params.set(key, '')
    }
  }
  if (url.pathname === '/book' && url.searchParams.has('pickup') && !params.has('draft')) {
    params.set('location', 'required')
  }
  if (url.pathname === '/book' && url.searchParams.get('location') === 'required') params.set('location', 'required')
  return url.pathname + (params.size ? '?' + params.toString() : '')
}

export function isUpdatesNext(next: string | null) {
  return next === '/updates' || !!next?.startsWith('/updates?')
}

export function isTeachingPath(path: string | null) {
  return path === '/dashboard/instructor' || path === '/dashboard/instructor/profile' ||
    /^\/dashboard\/instructor\/logbook\/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(path ?? '')
}

// Only resume a teaching screen for a registered instructor. The screen
// still checks ownership of the requested lesson before displaying it.
export function instructorDestination(next: string | null, registered: boolean) {
  if (!registered) return '/instructor/register'
  if (next === '/profile') return '/dashboard/instructor/profile'
  if (next && (isTeachingPath(next) || next.startsWith('/book?'))) return next
  return '/dashboard/instructor'
}

export function loginLink(next: string | null) {
  const target = authNext(next)
  return target ? '/login?next=' + encodeURIComponent(target) : '/login'
}

// Keep the purpose of each return path consistent across login, signup and confirmation.
export function authDestination(next: string | null) {
  const path = next?.split('?')[0]
  if (isTeachingPath(next)) {
    const screen = path === '/dashboard/instructor/profile' ? '교관 프로필 수정'
      : path === '/dashboard/instructor' ? '교관센터' : '수업 기록 작성'
    return {
      login: `${screen} 화면으로 돌아가려면 교관 계정으로 로그인해주세요.`,
      title: '교관 가입을 시작합니다',
      description: '가입 후 교관 정보를 등록해주세요. 이미 등록한 교관은 기존 계정으로 로그인해주세요.',
      confirmation: '이메일 인증 후 로그인하면 교관 등록으로 이동합니다.',
    }
  }
  switch (path) {
    case '/book':
      return {
        login: '선택한 교관과 예약 내용을 유지한 채 로그인합니다.',
        title: '예약을 계속하려면 가입해주세요',
        description: '이 탭에서 가입을 마친 후 예약을 이어갈 수 있습니다. 새 탭에서는 시작 장소를 다시 확인해주세요.',
        confirmation: '이메일 인증 후 로그인하면 선택한 예약 내용을 이어갈 수 있습니다.',
      }
    case '/updates':
      return {
        login: '지역 알림을 신청하거나 내 예약 소식을 확인하려면 로그인해주세요.',
        title: '지역 알림과 내 소식',
        description: '가입 후 지역과 희망 시간대를 설정할 수 있습니다.',
        confirmation: '이메일 인증 후 로그인해 내 소식을 확인해주세요.',
      }
    case '/instructor/register':
      return {
        login: '로그인 후 교관 사전등록을 이어갈 수 있습니다.',
        title: '교관 가입을 시작합니다',
        description: '가입한 뒤 소속과 수업 정보를 등록해주세요.',
        confirmation: '이메일 인증 후 로그인하면 교관 등록으로 이동합니다.',
      }
  }
  const page = path === '/logbook' ? '내 연수 기록'
    : path === '/bookings' ? '내 예약 내역'
      : path === '/profile' ? '내 프로필'
        : path === '/academy' ? '연결된 학원의 예약표와 배차'
          : null
  if (page) return {
    login: `${page}${path === '/academy' ? '를' : '을'} 확인하려면 로그인해주세요.`,
    title: page + ' 확인',
    description: '이미 계정이 있다면 수업에 사용한 계정으로 로그인해주세요.',
    confirmation: `이메일 인증 후 로그인해 ${page} 화면을 확인해주세요.`,
  }
  return {
    login: path?.startsWith('/admin/') ? '관리자 계정으로 로그인해주세요.' : '예약, 연수 기록, 교관 활동을 한 곳에서 관리하세요.',
    title: '야타 시작하기',
    description: '먼저 어떤 방식으로 야타를 이용할지 선택해주세요.',
    confirmation: '이메일 인증 후 로그인해주세요.',
  }
}

export function isSharedNext(next: string | null) {
  return isUpdatesNext(next) || next === '/academy' || next === '/bookings' || next === '/logbook'
}
