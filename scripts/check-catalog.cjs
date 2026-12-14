// Read-only connectivity check. Log status only, never keys, URLs or response bodies.
const { createClient } = require('@supabase/supabase-js')

async function checkCatalog() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('missing configuration')
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const reads = [
    client.from('instructors').select('id,name,area,specialties,vehicle,rating,reviews,lessons,base_price_2h,insurance_verified,dual_brake,licenses', { head: true }).eq('active', true),
    client.from('instructor_service_regions').select('instructor_id,region_name', { head: true }).eq('active', true),
    client.from('instructor_availability').select('instructor_id,lesson_date,start_time', { head: true }).eq('is_available', true),
  ]
  const names = ['instructors', 'regions', 'availability']
  const results = await Promise.all(reads.map(query => query.limit(1).abortSignal(AbortSignal.timeout(12000))))
  results.forEach(({ status, error }, index) => {
    const network = /ENOTFOUND/.test(error?.details || '') ? ' DNS' : ''
    console.log('[catalog]', names[index], status, error ? 'FAIL' + network : 'OK')
  })
  if (results.some(r => r.error || r.status < 200 || r.status >= 300)) process.exitCode = 1
}

if (process.argv.includes('--preview') && process.env.VERCEL_ENV !== 'preview') {
  console.log('[catalog] skipping outside Vercel Preview')
} else {
  checkCatalog().catch(() => { console.error('[catalog] unable to verify configuration or connectivity'); process.exitCode = 1 })
}
