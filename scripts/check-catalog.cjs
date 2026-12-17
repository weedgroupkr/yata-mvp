// Public metadata only. Never log keys, URLs, response bodies or row counts.
const endpoints = [
  ['instructors', 'id,name,area,specialties,vehicle,vehicle_year,transmission,rating,reviews,lessons,intro,base_price_2h,insurance_verified,dual_brake,licenses,active'],
  ['instructor_service_regions', 'instructor_id,region_name'],
  ['rpc/bookable_lesson_times', 'instructor_id,lesson_date,start_time'],
]

function publicKey(key) {
  if (key?.startsWith('sb_publishable_')) return true
  try {
    const parts = key.split('.')
    return parts.length === 3 && JSON.parse(Buffer.from(parts[1], 'base64url').toString()).role === 'anon'
  } catch { return false }
}

function visibility(headers) {
  const range = headers.get('content-range') || ''
  if (range === '*/0') return 'EMPTY'
  if (/^0-0\/(?:[1-9]\d*|\*)$/.test(range)) return 'PRESENT'
  return 'UNKNOWN'
}

async function checkCatalog(url, key, log = console.log) {
  if (!url || !publicKey(key)) throw new Error('public configuration required')
  const base = new URL(url)
  if (base.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)) {
    throw new Error('public endpoint must use HTTPS')
  }
  // Inspect the raw HEAD status. postgrest-js can normalize an empty 404 to 204.
  const results = await Promise.all(endpoints.map(async ([name, fields]) => {
    const target = new URL('/rest/v1/' + name, base)
    target.searchParams.set('select', fields)
    target.searchParams.set('limit', '1')
    if (!name.startsWith('rpc/')) target.searchParams.set('active', 'eq.true')
    try {
      const response = await fetch(target, {
        method: 'HEAD', headers: { apikey: key, Prefer: 'count=exact' },
        redirect: 'error', signal: AbortSignal.timeout(12000),
      })
      log('[catalog]', name, response.status, response.ok ? 'OK ' + visibility(response.headers) : 'FAIL')
      return response.ok
    } catch (error) {
      log('[catalog]', name, 0, error.cause?.code === 'ENOTFOUND' ? 'FAIL DNS' : 'FAIL')
      return false
    }
  }))
  return results.every(Boolean)
}

// Only a Preview pointing at the verified YATA project should probe automatically.
// Keep error-recovery screens reviewable even if the upstream service is down.
async function previewCatalog(env, log = console.log) {
  if (env.VERCEL_ENV !== 'preview') return
  const { editorTarget } = require('../lib/academy-release.ts')
  if (!await editorTarget(env.NEXT_PUBLIC_SUPABASE_URL)) {
    log('[catalog] skipped, project does not match YATA')
    return
  }
  log('[catalog] YATA project verified')
  const ok = await checkCatalog(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, log)
  if (!ok) log('[catalog] review public endpoints before release')
}

if (require.main === module) {
  const preview = process.argv.includes('--preview')
  const env = process.env
  const run = preview ? previewCatalog(env) : checkCatalog(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  run.then(passed => { if (!preview && !passed) process.exitCode = 1 })
    .catch(() => {
      console.error('[catalog] unable to verify public configuration or connectivity')
      if (!preview) process.exitCode = 1
    })
}

module.exports = { checkCatalog, previewCatalog }
