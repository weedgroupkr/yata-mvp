// Read-only handoff. This client never receives credentials for the SQL editor.
export const sourcePage = 'https://github.com/weedgroupkr/yata-mvp/blob/7904e519ce5e33d9d08535c6ba59d2ae54f3b2b3/supabase/releases/academy_dispatch.sql'
export const sourceText = 'https://raw.githubusercontent.com/weedgroupkr/yata-mvp/7904e519ce5e33d9d08535c6ba59d2ae54f3b2b3/supabase/releases/academy_dispatch.sql'
const expectedFile = '6915d823a75599699399e137013f9a58d5bffa273ec71beb65d8f5c3b179f69b'
const expectedProject = '2b1ba5838190da2d581fc3311cc743cbe5cecd97a0c28ba1d90468b142fbc722'

async function digest(value: string) {
  const bytes = new TextEncoder().encode(value)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2,'0')).join('')
}

// Never derive a destination from URL parameters, staff inputs or a project name.
export async function editorTarget(url: string | undefined) {
  const ref = /^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/.exec(url?.trim() || '')?.[1]
  if (!ref || await digest(ref) !== expectedProject) return null
  return {ref, href: 'https://supabase.com/dashboard/project/' + ref + '/sql/new'}
}

export async function readVerifiedRelease(signal: AbortSignal) {
  const response = await fetch(sourceText, {
    signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
  })
  if (!response.ok) throw Error('RELEASE_UNAVAILABLE')
  const text = await response.text()
  if (await digest(text) !== expectedFile) throw Error('RELEASE_MISMATCH')
  return text
}
