const { test } = require('node:test')
const assert = require('node:assert/strict')
const { checkCatalog, previewCatalog } = require('../scripts/check-catalog.cjs')
const fixtureKey = 'sb_publishable_fixture-key'

test('catalog checks only public HEAD endpoints and fails when the schedule RPC is missing', async t => {
  const requests = []
  const logs = []
  let scheduleStatus = 200
  t.mock.method(global, 'fetch', async (url, options) => {
    const { pathname, searchParams } = new URL(url)
    requests.push([options.method, pathname, searchParams.get('limit')])
    return new Response(null, { status: pathname.includes('/rpc/') ? scheduleStatus : 200 })
  })
  const check = () => checkCatalog('https://example.supabase.co', fixtureKey, (...args) => logs.push(args.join(' ')))
  assert.equal(await check(), true)
  assert.deepEqual(requests.sort(), [
    ['HEAD', '/rest/v1/instructor_service_regions', '1'],
    ['HEAD', '/rest/v1/instructors', '1'],
    ['HEAD', '/rest/v1/rpc/bookable_lesson_times', '1'],
  ])
  scheduleStatus = 404
  assert.equal(await check(), false)
  assert.match(logs.join(' '), /bookable_lesson_times 404 FAIL/)
  assert.doesNotMatch(logs.join(' '), /example|fixture-key/)
})

test('catalog separates empty lists, visible rows and missing metadata without logging counts', async t => {
  const logs = []
  const checks = []
  t.mock.method(global, 'fetch', async (url, opts) => {
    checks.push([opts.method, opts.headers.Prefer, opts.redirect])
    const headers = url.pathname.endsWith('/instructors') ? { 'content-range': '*/0' }
      : url.pathname.includes('/rpc/') ? {} : { 'content-range': '0-0/9876' }
    return new Response(null, { status: 200, headers })
  })
  const legacy = 'header.' + Buffer.from('{"role":"anon"}').toString('base64url') + '.signature'
  assert.equal(await checkCatalog('https://example.supabase.co', legacy, (...args) => logs.push(args.join(' '))), true)
  assert.deepEqual(checks, Array(3).fill(['HEAD','count=exact','error']))
  const output = logs.join(' ')
  assert.match(output, /instructors 200 OK EMPTY/)
  assert.match(output, /instructor_service_regions 200 OK PRESENT/)
  assert.match(output, /bookable_lesson_times 200 OK UNKNOWN/)
  assert.doesNotMatch(output, /9876|header|signature|example/)
})

test('automatic checks skip local builds, production and unrelated projects and never send private keys', async t => {
  const fetch = t.mock.method(global, 'fetch', () => { throw Error('unexpected request') })
  const url = 'https://example.supabase.co'
  const logs = []
  for (const VERCEL_ENV of [undefined, 'production', 'preview']) {
    await previewCatalog({VERCEL_ENV, NEXT_PUBLIC_SUPABASE_URL:url, NEXT_PUBLIC_SUPABASE_ANON_KEY:fixtureKey}, msg => logs.push(msg))
  }
  assert.equal(logs.length, 1)
  assert.match(logs[0], /does not match/)
  const service = 'header.' + Buffer.from('{"role":"service_role"}').toString('base64url') + '.signature'
  for (const key of ['sb_secret_fixture', service, 'bad-key', undefined]) {
    await assert.rejects(checkCatalog(url, key), /public configuration/)
  }
  await assert.rejects(checkCatalog('http://example.supabase.co', fixtureKey), /HTTPS/)
  assert.equal(fetch.mock.callCount(), 0)
})
