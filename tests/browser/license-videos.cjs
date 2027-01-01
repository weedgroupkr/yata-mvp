const assert = require('node:assert/strict')

module.exports = async function verifyVideoMenu(page, origin) {
  const main = page.getByRole('main')
  const link = name => main.getByRole('link', { name, exact: typeof name === 'string' })
  const button = name => main.getByRole('button', { name, exact: true })
  const home = main.getByRole('navigation', { name: '운전면허 동영상 학습' })
  const question = n => main.locator('video[aria-label="공단 ' + n + '번 문제 영상"]')
  const frames = []
  const intercept = async route => {
    frames.push(route.request().url())
    await route.fulfill({ contentType: 'text/html', body: '<title>Course player fixture</title>' })
  }
  const pattern = 'https://www.youtube-nocookie.com/embed/**'
  const api = 'https://www.youtube.com/iframe_api'
  let scripts = 0
  const installPlayer = async route => {
    scripts++
    await route.fulfill({ contentType: 'application/javascript', body: `
      window.YT = { Player: class {
        constructor(frame, { events }) {
          this.events = events
          window.previousCourse = window.currentCourse
          window.currentCourse = this
        }
        getCurrentTime() { return this.time || 0 }
        getPlaybackRate() { return this.speed || 1 }
        setPlaybackRate(speed) { this.speed = speed }
        loadVideoById(videoId, startSeconds) {
          this.loads = [...(this.loads || []), { videoId, startSeconds }]
          this.speed = 1
          this.time = startSeconds
        }
        destroy() { this.destroyed = true }
      } }
      window.onYouTubeIframeAPIReady()
    ` })
  }
  await page.route(pattern, intercept)
  await page.route(api, installPlayer)
  try {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(origin + '/')
    await home.getByRole('link', { name: '운전면허 동영상 학습' }).click()
    await question(966).waitFor()
    await button('영상 재생').waitFor()
    assert.equal(await main.getByRole('region', { name: '필기 영상 목록' }).getByRole('button').count(), 35)
    assert.equal(await question(966).getAttribute('src'), null)
    assert.ok(await button('이전 영상').isDisabled())
    await button('다음 영상').click()
    await question(967).waitFor()
    await button('982번 영상').click()
    await question(982).waitFor()
    await main.getByText('문제 풀고 해설 보기').click()
    await main.getByRole('group', { name: '답 고르기' }).getByRole('button').first().click()
    await main.getByRole('heading', { name: '공단 해설' }).waitFor()
    await button('1000번 영상').click()
    await question(1000).waitFor()
    assert.ok(await button('다음 영상').isDisabled())
    await page.reload()
    await question(1000).waitFor()
    await link(/도로주행 108개/).click()
    const search = main.getByRole('searchbox', { name: '시험장 검색' })
    await search.waitFor()
    assert.equal(await main.locator('a[href^="#road-"]').count(), 27)
    await search.fill('없는지역')
    await button('전체 시험장 보기').click()
    await search.fill('부산 북부')
    await link(/부산북부/).click()
    const center = main.getByLabel('도로주행 시험장 변경')
    await center.waitFor()
    assert.equal(await center.inputValue(), 'busan-bukbu')
    assert.equal(await main.locator('iframe,video').count(), 0)
    assert.equal(frames.length, 0)
    assert.equal(scripts, 0)
    await button('A코스').click()
    const external = link(/YouTube에서 열기/)
    assert.equal(await external.getAttribute('href'), 'https://www.youtube.com/watch?v=bGMZORw4WJo')
    await page.waitForFunction(() => window.currentCourse)
    const player = main.locator('iframe')
    const status = main.getByRole('region', { name: '도로주행 코스별 영상' }).getByRole('status')
    await page.setViewportSize({ width: 320, height: 568 })
    await player.scrollIntoViewIfNeeded()
    const src = new URL(await player.getAttribute('src'))
    assert.equal(src.searchParams.get('origin'), new URL(origin).origin)
    assert.equal(src.searchParams.get('enablejsapi'), '1')
    await page.evaluate(() => window.currentCourse.events.onAutoplayBlocked())
    await status.getByText(/자동 재생이 차단/).waitFor()
    await page.evaluate(() => {
      const target = window.currentCourse
      target.time = 43.78
      target.speed = 1.5
      target.events.onStateChange({ data: 1 })
    })
    await player.scrollIntoViewIfNeeded()
    await page.evaluate(() => {
      const target = window.currentCourse
      target.events.onError({ target, data: 5 })
      target.events.onStateChange({ data: -1 })
    })
    await status.getByText(/자동으로/).waitFor()
    await page.waitForFunction(() => window.currentCourse.loads?.length === 1)
    assert.deepEqual(await page.evaluate(() => window.currentCourse.loads), [{ videoId: 'bGMZORw4WJo', startSeconds: 43 }])
    await page.evaluate(() => window.currentCourse.events.onStateChange({ data: 1 }))
    assert.equal(await page.evaluate(() => window.currentCourse.speed), 1.5)
    await page.evaluate(() => {
      const target = window.currentCourse
      target.time = 0
      target.events.onError({ target, data: 5 })
      target.events.onStateChange({ data: -1 })
    })
    await button('0:43부터 다시 시도').waitFor()
    assert.equal(await page.evaluate(() => window.currentCourse.loads.length), 1)
    assert.equal(await link(/YouTube에서 이어 보기/).getAttribute('href'), 'https://www.youtube.com/watch?v=bGMZORw4WJo&t=43s')
    await page.waitForFunction(() => {
      const fallback = document.querySelector('main a[href*="&t=43s"]')
      return fallback && fallback.getBoundingClientRect().bottom <= innerHeight - 64
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await button('0:43부터 다시 시도').click()
    await page.waitForFunction(() => window.previousCourse?.destroyed)
    assert.equal(new URL(await player.getAttribute('src')).searchParams.get('start'), '43')
    await page.evaluate(() => window.previousCourse.events.onError({ target: window.previousCourse, data: 5 }))
    await button('다시 불러오기').waitFor()
    await page.evaluate(() => window.currentCourse.events.onStateChange({ data: 0 }))
    await button('처음부터 다시 보기').click()
    assert.equal(new URL(await player.getAttribute('src')).searchParams.has('start'), false)
    assert.equal(await player.count(), 1)
    await center.selectOption('daejeon')
    await main.getByRole('heading', { name: '대전 시험장 안내' }).waitFor()
    assert.equal(await main.locator('iframe').count(), 0)
    await button('B코스').click()
    await main.locator('iframe[src*="/embed/Qv6E3SygE8o?"]').waitFor()
    assert.equal(await player.count(), 1)
    assert.equal(scripts, 1)
    await page.evaluate(() => window.currentCourse.events.onError({ target: {}, data: 153 }))
    await status.getByText(/영상을 재생할 수 없습니다/).waitFor()
    await page.frameLocator('iframe').locator('body').waitFor({ state: 'attached' })
    assert.equal(await external.getAttribute('href'), 'https://www.youtube.com/watch?v=Qv6E3SygE8o')
    await link(/필기 영상 35개/).click()
    await question(1000).waitFor()
    await link(/도로주행 108개/).click()
    await center.waitFor()
    assert.equal(await center.inputValue(), 'daejeon')
    assert.equal(await main.locator('iframe').count(), 0)
    await center.selectOption('ansan')
    await main.getByRole('heading', { name: '안산 시험장 안내' }).waitFor()
    const ending = main.getByRole('note').filter({ hasText: '9분 39초' })
    assert.equal(await ending.count(), 0)
    await button('A코스').click()
    await ending.waitFor()
    assert.equal(await external.getAttribute('href'), 'https://www.youtube.com/watch?v=xTbQEfqOhpU')
    assert.equal(new URL(await player.getAttribute('src')).searchParams.has('end'), false)
    await button('B코스').click()
    await main.locator('iframe[src*="/embed/8VK7ZmnWmwo?"]').waitFor()
    assert.equal(await ending.count(), 0)
    await page.waitForFunction(() => window.currentCourse && !window.currentCourse.destroyed)
    await page.evaluate(() => {
      const target = window.currentCourse
      target.time = 18
      target.events.onStateChange({ data: 1 })
      target.events.onStateChange({ data: 2 })
      target.time = 0
      target.events.onError({ target, data: 5 })
    })
    await button('0:18부터 다시 시도').waitFor()
    assert.equal(await page.evaluate(() => window.currentCourse.loads), undefined)
    // A course change must cancel a recovery before it can start the old video.
    await button('A코스').evaluate(other => {
      const target = window.currentCourse
      target.time = 28
      target.events.onStateChange({ data: 1 })
      target.events.onError({ target, data: 5 })
      other.click()
    })
    await page.waitForFunction(() => window.previousCourse?.time === 28 && window.previousCourse.destroyed)
    await ending.waitFor()
    assert.equal(await page.evaluate(() => window.previousCourse.loads), undefined)
    assert.equal(await player.count(), 1)
    await page.goto(origin + '/')
    await home.getByRole('link', { name: /도로주행 영상/ }).click()
    await search.waitFor()
    await page.goto(origin + '/')
    await home.getByRole('link', { name: /필기 영상/ }).click()
    await question(966).waitFor()
    console.log('PASS home video shortcuts, written quiz, center lookup, isolated course players and navigation')
  } finally {
    await page.unroute(api, installPlayer)
    await page.unroute(pattern, intercept)
  }
}
