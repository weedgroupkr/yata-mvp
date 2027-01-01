// Next Link, router and usePathname already handle basePath. Only use this
// for browser APIs and public files, never filesystem paths or a user's URL.
export function sitePath(path: string) {
  const prefix = process.env.NEXT_PUBLIC_YATA_BASE_PATH || ''
  return prefix && path === '/' ? prefix : prefix + path
}

// Keep the exact email endpoints already registered with Supabase. The
// origin redirects those two bookmarks to the mounted pages, with the
// browser preserving any auth fragment. Never read or copy tokens here.
export function emailReturn(path: '/auth/callback' | '/reset-password') {
  const origin = window.location.origin
  if (origin === 'https://www.weedgroupkr.com' || origin === 'https://www.weedkompass.kr' || origin === 'https://yata-mvp-gules.vercel.app') {
    return 'https://yata-mvp-gules.vercel.app' + path
  }
  return origin + sitePath(path)
}
