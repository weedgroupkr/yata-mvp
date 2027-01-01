const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
function load(path, extra = {}) {
  const module = { exports: {} }
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, { exports: module.exports, module, URL, URLSearchParams, Intl, Date, ...extra })
  return module.exports
}
const { safeNext, authNext } = load('lib/navigation.ts')
const { isFutureSlot, koreaToday, hasLessonEnded, bookableSlots, initialSelection, canRequest, missingRequirements } = load('lib/booking-time.ts')
const { matchesServiceRegion } = load('lib/regions.ts')

test('both dashboards recognize one-to-one and list-shaped lesson records and reviews', () => {
  const { hasRelatedRecord } = load('lib/booking-relations.ts')
  for (const record of [null, undefined, [], {}, { id: '' }]) assert.equal(hasRelatedRecord(record), false)
  for (const record of [{ id: 'saved' }, [{ id: 'saved' }]]) assert.equal(hasRelatedRecord(record), true)
})

test('authentication describes the intended screen and only resumes a new booking for /book', () => {
  const { authDestination } = load('lib/navigation.ts')
  for (const [next, label] of [['/logbook','연수 기록'], ['/bookings','예약 내역'], ['/profile','프로필'], ['/updates','지역 알림']]) {
    const copy = authDestination(next)
    assert.ok(copy.login.includes(label))
    assert.ok(copy.title.includes(label))
    assert.doesNotMatch(JSON.stringify(copy), /선택한 교관|예약을 계속|선택한 예약/)
  }
  assert.match(authDestination('/book?instructor=i').title, /예약을 계속/)
  assert.doesNotMatch(authDestination('/book-other').title, /예약을 계속/)
})

test('teaching links resume only known screens and drop unrelated parameters', () => {
  const { instructorDestination, isTeachingPath, loginLink, authDestination } = load('lib/navigation.ts')
  const home = '/dashboard/instructor'
  const lesson = home + '/logbook/aaaaaaaa-1111-4444-8888-0123456789ab'
  for (const page of [home, home + '/profile', lesson]) {
    assert.equal(isTeachingPath(page), true)
    assert.equal(instructorDestination(page, true), page)
    assert.equal(instructorDestination(page, false), '/instructor/register')
    assert.equal(loginLink(page + '?purpose=PRIVATE&pickup=PRIVATE#PRIVATE'), '/login?next=' + encodeURIComponent(page))
    assert.match(authDestination(page).title, /교관 가입/)
  }
  for (const invalid of [home + '/profile/other', home + '/logbook/PRIVATE', home + '/logbook/x%2Fy']) {
    assert.equal(isTeachingPath(invalid), false)
    assert.equal(authNext(invalid), home)
  }
  assert.equal(instructorDestination('/profile', true), home + '/profile')
  assert.equal(instructorDestination('/instructor/register', true), home)
  assert.equal(loginLink('//example.invalid/'), '/login')
  const partial = '/book?instructor=i&date=2030-06-17&draft=' + 'a'.repeat(32) + '&time=&purpose='
  assert.equal(authNext(partial), partial)
  assert.equal(loginLink('/book?instructor=i&pickup=PRIVATE&code=PRIVATE'), '/login?next=' + encodeURIComponent('/book?instructor=i&location=required'))
})

test('directory handoff keeps a district but drops a street, landmark, contact or name', () => {
  const { directoryRegion } = load('lib/regions.ts')
  assert.equal(directoryRegion('  성남시   분당구 '), '성남시 분당구')
  assert.equal(directoryRegion('경기도 성남시 분당구 백현동 1'), '경기 성남시 분당구')
  assert.equal(directoryRegion('강남구'), '강남구')
  for(const value of ['서울', '교관 이름', '판교역', '강남대로 396', '010-0000-0000', '']) {
    assert.equal(directoryRegion(value), '')
  }
})
test('interest retains only province, district and standard lesson types', () => {
  const { interestRegion, validDistrict } = load('lib/regions.ts')
  const { interestTopic } = load('lib/data.ts')
  assert.equal(interestRegion('  경기도 성남시   분당구 백현동 1'), '경기 성남시 분당구')
  assert.equal(interestRegion('서울특별시 강남구 강남대로 396'), '서울 강남구')
  assert.equal(interestRegion('부산광역시 중구 중앙동'), '부산 중구')
  assert.equal(interestRegion('경기 광주시'), '경기 광주시')
  for (const value of ['강남구', '경기 성남', '판교역', '강남대로 396', '서울', '']) {
    assert.equal(interestRegion(value), '')
  }
  assert.equal(validDistrict('성남시 분당구 백현동'), false)
  assert.equal(interestTopic('주차'), '주차')
  assert.equal(interestTopic('주차 후 연락'), '')
})
test('updates return path allows only an opaque draft for every role', () => {
  const { authNext, isSharedNext } = load('lib/navigation.ts')
  const next = '/updates?draft=' + 'a'.repeat(32)
  assert.equal(authNext(next + '&purpose=PRIVATE&pickup=PRIVATE&q=PRIVATE#PRIVATE'), next)
  assert.equal(authNext('/updates?draft=invalid'), '/updates')
  assert.equal(isSharedNext(next), true)
  assert.equal(isSharedNext('/updates-other'), false)
})
test('booking return paths survive login without opening another origin', () => {
  assert.equal(safeNext('/book?instructor=abc&pickup=%EC%84%9C%EC%9A%B8'), '/book?instructor=abc&pickup=%EC%84%9C%EC%9A%B8')
  for (const value of [null, {}, 123, '//evil.test', '/\\evil.test', '/\n/evil.test', 'https://evil.test', 'javascript:alert(1)']) assert.equal(safeNext(value), null)
})
test('Korean midnight and elapsed lesson times are respected', () => {
  const now = Date.parse('2026-09-22T01:00:00Z') // 10:00 Seoul
  assert.equal(isFutureSlot({ lesson_date: '2026-09-22', start_time: '09:00' }, now), false)
  assert.equal(isFutureSlot({ lesson_date: '2026-09-22', start_time: '10:00' }, now), false)
  assert.equal(isFutureSlot({ lesson_date: '2026-09-22', start_time: '10:01' }, now), true)
  assert.equal(isFutureSlot({ lesson_date: '2026-09-23', start_time: '00:00:00' }, now), true)
  assert.equal(isFutureSlot({ lesson_date: '2026-09-23', start_time: '24:30' }, now), false)
  assert.equal(isFutureSlot({ lesson_date: '2030-02-30', start_time: '10:00' }, now), false)
  assert.equal(koreaToday(new Date('2026-09-21T15:00:00Z')), '2026-09-22')
})
test('service regions match every administrative component', () => {
  assert.equal(matchesServiceRegion('서울특별시 강남구 역삼동 1', '서울 강남구'), true)
  assert.equal(matchesServiceRegion('서울특별시 노원구', '서울 강남구'), false)
  assert.equal(matchesServiceRegion('부산광역시 강서구', '서울 강서구'), false)
  assert.equal(matchesServiceRegion('경기도 성남시 분당구', '경기도 성남시'), true)
  assert.equal(matchesServiceRegion('서울특별시 강남구', ''), false)
})
test('short region names match full administrative names returned by map search', () => {
  for (const [address, region] of [
    ['서울 강남구', '서울 강남'],
    ['서울특별시 강남구 테헤란로 1', '서울 강남'],
    ['서울특별시 강남구 역삼동 1', '서울 강남 역삼'],
    ['서울 강남', '서울특별시 강남구'],
    ['경기 성남시 분당구 백현동', '경기도 성남 분당'],
    ['경기도 성남시 분당구', '성남시 분당'],
    ['부산광역시 해운대구', '부산 해운대'],
    ['강원특별자치도 춘천시', '강원도 춘천'],
    ['전북특별자치도 전주시 완산구', '전라북도 전주'],
    ['충청북도 청주시', '충북 청주'],
    ['제주특별자치도 제주시', '제주도 제주시'],
    ['경기 광주시', '광주시'],
  ]) assert.equal(matchesServiceRegion(address, region), true, `${address} / ${region}`)
})
test('short names do not broaden coverage to other districts or partial words', () => {
  for (const [address, region] of [
    ['서울 노원구', '서울 강남'],
    ['서울 서초구 강남대로 1', '서울 강남'],
    ['부산 강서구', '서울 강서'],
    ['경기 광주시', '광주광역시'],
    ['서울 강남구', '서울 강'],
    ['서울 강남구', '서울 남구'],
    ['서울 강남구', '서울 강남동'],
    ['경기 성남시 수정구', '경기 성남 분당'],
    ['경기 성남시 분당구', '경기 성남 분당동'],
    ['서울 강남구', '   '],
    ['', '서울 강남'],
  ]) assert.equal(matchesServiceRegion(address, region), false, `${address} / ${region}`)
})
test('completion waits for the full lesson duration in Seoul time', () => {
  const lesson = { lesson_date: '2026-09-27', start_time: '10:00', duration_minutes: 120 }
  const end = Date.parse('2026-09-27T03:00:00Z') // 12:00 Seoul
  assert.equal(hasLessonEnded(lesson, end - 3 * 60 * 60_000), false) // before start
  assert.equal(hasLessonEnded(lesson, end - 60 * 60_000), false) // in progress
  assert.equal(hasLessonEnded(lesson, end - 1), false)
  assert.equal(hasLessonEnded(lesson, end), true)
  assert.equal(hasLessonEnded({ ...lesson, start_time: '10:00:00' }, end + 1), true)
  assert.equal(hasLessonEnded({ ...lesson, lesson_date: '2026-09-28', start_time: '00:00' }, Date.parse('2026-09-27T17:00:00Z')), true)
  for (const invalid of [
    { duration_minutes: 0 }, { duration_minutes: -120 }, { duration_minutes: null },
    { duration_minutes: 1.5 }, { start_time: '24:00' }, { start_time: '' },
    { lesson_date: '2026-02-30' }, { lesson_date: '' },
  ]) assert.equal(hasLessonEnded({ ...lesson, ...invalid }, end), false)
})

test('never substitute another appointment for a missing date or time', () => {
  const lesson_date = '2030-06-16'
  const slots = bookableSlots(['10:00:00', '12:30', '22:00', '22:01', '10:00:12'].map(start_time => ({ lesson_date, start_time })), 0)
  assert.equal(slots.length, 2)
  assert.equal(initialSelection(slots, '', '').start_time, '10:00')
  assert.equal(initialSelection(slots, lesson_date, '12:30:00').start_time, '12:30')
  assert.equal(initialSelection(slots, lesson_date, '11:00').start_time, '')
  assert.equal(initialSelection(slots, '2030-06-18', '10:00').lesson_date, '')
  assert.equal(initialSelection(slots, '', '12:30').start_time, '')
})
test('price and instructor eligibility must all be valid', () => {
  const teacher = { insurance_verified: true, dual_brake: true, licenses: ['2종 보통'], base_price_2h: 90000 }
  assert.equal(canRequest(teacher), true)
  for (const change of [{insurance_verified:false},{dual_brake:false},{licenses:[]},{base_price_2h:0},{base_price_2h:null}]) {
    assert.equal(canRequest({ ...teacher, ...change }), false)
  }
})
test('auth handoffs strip pickup and search text while retaining slot and scoped draft', () => {
  const draft = 'c'.repeat(32)
  const next = '/book?instructor=i&date=2030-06-16&time=10%3A00&draft=' + draft
  assert.equal(authNext(next + '&pickup=PRIVATE&q=PRIVATE#PRIVATE'), next)
  assert.equal(authNext('/book?instructor=i&pickup=PRIVATE'), '/book?instructor=i&location=required')
  assert.equal(authNext('/profile'), '/profile')
  assert.equal(authNext('/a/..//example.invalid'), null)
})

test('catalog follows stable ranges beyond 1000 slots and stops on errors and abort', async () => {
  const { readPages } = load('lib/catalog.ts', { require: () => ({}) })
  const ctl = new AbortController()
  const ranges = []
  const rows = await readPages(async (from, to) => {
    ranges.push([from, to])
    const data = Array.from({ length: Math.min(1001 - from, to - from + 1) }, (_, i) => from + i)
    return { data, error: null }
  }, ctl.signal)
  assert.equal(rows.length, 1001)
  assert.equal(rows[1000], 1000)
  assert.equal(new Set(rows).size, 1001)
  assert.deepEqual(ranges, [[0, 499], [500, 999], [1000, 1499]])
  await assert.rejects(() => readPages(async () => ({ data: null, error: new Error('offline') }), ctl.signal), /offline/)
  await assert.rejects(() => readPages(async () => ({ data: null, error: null }), ctl.signal), /CATALOG_UNAVAILABLE/)
  const late = new AbortController()
  await assert.rejects(() => readPages(async () => {
    late.abort()
    return { data: [], error: null }
  }, late.signal), { name: 'AbortError' })
  ctl.abort()
  await assert.rejects(() => readPages(() => assert.fail('unexpected query'), ctl.signal), { name: 'AbortError' })
})

test('location handoff is scoped, expires and clears after booking or logout', () => {
  const storage = new Map()
  let now = 0
  const { saveLocation, readLocation, clearLocations } = load('lib/location-draft.ts', {
    crypto: require('node:crypto').webcrypto,
    Date: { now: () => now },
    sessionStorage: {
      setItem(k, v) { storage.set(k, v) },
      getItem(k) { return storage.get(k) },
      removeItem(k) { storage.delete(k) },
    },
  })
  const first = saveLocation('teacher-a', 'private meeting point')
  assert.match(first, /^[0-9a-f]{32}$/)
  assert.equal(readLocation('teacher-b', first), null)
  assert.equal(readLocation('teacher-a', first).pickup, 'private meeting point')
  now += 30 * 60000
  assert.equal(readLocation('teacher-a', first), null)
  assert.equal(storage.size, 0)
  const next = saveLocation('teacher-a', 'second location')
  clearLocations()
  assert.equal(readLocation('teacher-a', next), null)
  assert.equal(storage.size, 0)
})

test('instructor guidance names each eligibility check without changing the public gate', () => {
  const data = { insurance_verified: false, dual_brake: false, licenses: [], base_price_2h: null }
  assert.deepEqual(Array.from(missingRequirements(data)), ['보험 확인', '보조브레이크 등록', '교육 가능 종별 등록', '기본 2시간 가격 설정'])
  assert.equal(canRequest(data), false)
  const ready = { insurance_verified: true, dual_brake: true, licenses: ['2종 보통'], base_price_2h: 90000 }
  assert.equal(missingRequirements(ready).length, 0)
  assert.equal(canRequest(ready), true)
})

test('reset forgets only the active map draft, including after remount', () => {
  const items = new Map()
  const storage = {
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: key => items.delete(key),
  }
  const api = () => load('lib/location-draft.ts', { sessionStorage: storage, crypto: require('node:crypto').webcrypto })
  const first = api()
  const id = first.saveLocation('map', '', '판교역')
  const keep = first.saveLocation('lesson', '만남 장소', '다른 지역')
  first.forgetLocation(id)
  assert.equal(first.readLocation('map', id), null)
  assert.equal(api().readLocation('map', id), null)
  assert.equal(api().readLocation('lesson', keep).pickup, '만남 장소')
})

test('schedule and academy inquiry emails contain only empty topic prompts', () => {
  const { supportMailto } = load('lib/support.ts', { encodeURIComponent })
  for (const [topic, expected] of [['schedule', '희망 요일'], ['partner', '학원명']]) {
    const link = new URL(supportMailto(topic, 'DO_NOT_INCLUDE'))
    assert.equal(link.protocol, 'mailto:')
    assert.equal(link.pathname, 'admin@weedgroupkr.com')
    assert.ok(link.searchParams.get('body').includes(expected))
    assert.ok(!link.href.includes('DO_NOT_INCLUDE'))
  }
})
