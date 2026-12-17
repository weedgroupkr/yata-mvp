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
  const params = new URLSearchParams()
  const allowed = url.pathname === '/book'
    ? ['instructor', 'purpose', 'date', 'time', 'draft']
    : url.pathname === '/updates' ? ['draft'] : ['purpose', 'draft']
  for (const key of allowed) {
    const item = url.searchParams.get(key)
    if (item && (key !== 'draft' || /^[0-9a-f]{32}$/.test(item))) params.set(key, item)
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

export function isSharedNext(next: string | null) {
  return isUpdatesNext(next) || next === '/academy' || next === '/bookings' || next === '/logbook'
}
