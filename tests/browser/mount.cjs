// Run against a mounted Next production build or the public mount.
// No real accounts, external players or form submissions are required.
const assert = require('node:assert/strict')
const { chromium, webkit } = require('playwright')
const host = process.env.YATA_MOUNT_LIVE === '1' ? 'https://www.weedgroupkr.com' : 'http://127.0.0.1:3041'
const base = host + '/yata'

async function verify(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' })
  const failures = []
  page.setDefaultTimeout(18000)
  page.on('pageerror', e => failures.push(e.message))
  page.on('response', response => {
    const url = new URL(response.url())
    if (url.origin === host && response.status() >= 400) failures.push([response.status(), url.pathname])
  })
  await page.route(url => url.origin !== host, route => route.abort())
  page.on('request', request => {
    const url = new URL(request.url())
    // Cloudflare injects its own site-wide script on the public host.
    // Its HTTP errors still count in the response check above.
    if (process.env.YATA_MOUNT_LIVE === '1' && url.pathname.startsWith('/cdn-cgi/challenge-platform/')) return
    if (url.origin === host && !/^\/yata(?:\/|$)/.test(url.pathname)) failures.push(url.pathname)
  })
  const main = page.locator('main')
  const visit = async path => {
    // Finish pending Next.js prefetches before replacing the whole document.
    await page.waitForLoadState('networkidle')
    const response = await page.goto(base + path)
    assert.equal(response.status(), 200, path)
    assert.equal(page.url(), base + path)
    await main.first().waitFor()
    const links = await page.locator('[href^="/"],[src^="/"]').evaluateAll(nodes =>
      nodes.map(el => el.getAttribute('href') || el.getAttribute('src')))
    for (const link of links) assert.match(link, /^\/yata(?:[/?#]|$)/)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path)
  }
  await visit('')
  await page.waitForFunction(() => document.querySelector('main img')?.naturalWidth > 0)
  await visit('/en/license/written')
  await main.getByRole('link', { name: /Practice in Korean/ }).click()
  await page.waitForURL(base + '/license/bank')
  await main.getByRole('button', { name: '모의고사 시작' }).waitFor()
  await main.getByRole('searchbox').fill('683')
  await main.getByRole('button', { name: /^683번/ }).click()
  await page.waitForFunction(() => document.querySelector('main img')?.naturalWidth > 0)
  for (const lang of ['ko', 'en']) {
    await visit((lang === 'en' ? '/en' : '') + '/license/test-prep#road-gangnam')
    const pdf = '/yata/study/YATA-driving-test-' + lang + '.pdf'
    assert.equal(await main.locator('a[download]').getAttribute('href'), pdf)
    const res = await page.request.get(host + pdf)
    assert.equal(res.status(), 200)
    assert.equal((await res.body()).subarray(0,5).toString(), '%PDF-')
  }
  await visit('/signup')
  await main.getByRole('button', { name: /교관으로 활동할게요/ }).click()
  await page.waitForURL(base + '/signup?next=%2Finstructor%2Fregister')
  await main.getByRole('button', { name: /소비자로 이용할게요/ }).click()
  await page.waitForURL(base + '/signup?role=learner')
  await visit('/login?next=%2Fbookings')
  await main.locator('a[href="/yata/reset-password"]').click()
  await page.waitForURL(base + '/reset-password')
  await page.setViewportSize({ width: 1280, height: 850 })
  await visit('/license/videos#road-gangnam')
  await main.getByRole('button', { name: 'A코스' }).waitFor()
  await page.waitForLoadState('networkidle')
  await page.reload()
  await main.getByRole('button', { name: 'A코스' }).waitFor()
  await page.waitForLoadState('networkidle')
  await require('./license-videos.cjs')(page, base)
  assert.deepEqual(failures, [])
  console.log('PASS mounted assets, links, bank, PDFs, accounts, course navigation and reload', base)
}

;(async () => {
  const browser = process.env.YATA_WEBKIT === '1'
    ? await webkit.launch()
    : await chromium.launch({ executablePath: process.env.YATA_CHROMIUM_PATH })
  try { await verify(browser) } finally { await browser.close() }
})().catch(e => { console.error(e); process.exitCode = 1 })
