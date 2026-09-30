// Failure and boundary scenarios use isolated fake accounts and API responses.
// No authentication email, password change, booking or administrator action is live.
const assert = require('node:assert/strict')

module.exports = async function extended({ browser, origin, apiOrigin, kakaoFixture, instructor, testNow }) {
  const errors = [], contexts = [], external = []
  async function session(role = 'learner') {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    contexts.push(context)
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    await page.clock.setFixedTime(testNow)
    page.on('pageerror', e => errors.push(e.message))
    page.on('dialog', d => d.accept())
    const state = { role, indoorPrograms: [], indoorBookings: [], academy: null, academyId: null, fail: '', calls: [], profile: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', role: role === 'instructor' ? 'instructor' : 'learner', display_name: '검증 사용자', phone: null, home_area: '서울 강남' }, instructor: { ...instructor, area: '서울 강남' }, hasInstructor: true, slots: [], signupLimit: true, recoveryLimit: true, mapFailure: false }
    const user = { id: state.profile.id, email: `${role}@example.invalid`, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: testNow.toISOString() }
    const exp = Math.floor(Date.parse('2031-01-01T00:00:00Z') / 1000)
    const token = ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify({ sub: user.id, exp })).toString('base64url'), 'fixture'].join('.')
    await context.route('**/*', async route => {
      if (route.request().url().startsWith(origin + '/')) return route.continue()
      external.push(route.request().url()); await route.abort()
    })
    await context.route('https://dapi.kakao.com/v2/maps/sdk.js?*', route => state.mapFailure ? route.abort() : route.fulfill({ contentType: 'application/javascript', body: kakaoFixture }))
    await context.route(apiOrigin + '/**', async route => {
      const req = route.request(), url = new URL(req.url()), path = url.pathname, method = req.method()
      const name = path.split('/').pop(), payload = method === 'GET' || method === 'DELETE' ? null : req.postDataJSON()
      state.calls.push({ name, method, payload })
      let status = 200, body = null
      if (state.fail === name) { status = 503; body = { message: name === 'instructor_availability' ? 'SLOT_CONFLICT' : 'fixture failure' } }
      else if (name === 'signup') {
        if (state.signupLimit) { status = 429; body = { code: 'over_email_send_rate_limit', message: 'email rate limit exceeded' } }
        else body = { ...user, identities: [{ id: user.id }] }
      } else if (name === 'recover') {
        if (state.recoveryLimit) { status = 429; body = { code: 'over_email_send_rate_limit', message: 'email rate limit exceeded' } }
        else body = {}
      } else if (name === 'token' && url.searchParams.get('grant_type') === 'pkce') { status = 400; body = { code: 'bad_code_verifier', message: 'invalid fixture code' } }
      else if (name === 'token') body = { access_token: token, refresh_token: 'fixture-refresh', expires_in: exp - Math.floor(testNow.getTime()/1000), expires_at: exp, token_type: 'bearer', user }
      else if (name === 'user') body = user
      else if (name === 'logout') body = {}
      else if (name === 'profiles') { if (method === 'PATCH') Object.assign(state.profile, payload); body = state.profile }
      else if (name === 'get_booking_academy') body = state.academyId && state.academy ? state.academy.status === 'active' ? { name: state.academy.name, address: state.academy.address, public_phone: state.academy.public_phone, refund_policy: state.academy.refund_policy, booking_allowed: true } : { booking_allowed: false } : null
      else if (name === 'admin_academy_overview') { if (state.role !== 'admin') { status = 403; body = { message: 'ADMIN_REQUIRED' } } else body = { academies: state.academy ? [state.academy] : [], instructors: [{ id: instructor.id, name: instructor.name, area: instructor.area, academy_id: state.academyId }] } }
      else if (name === 'admin_save_academy') { state.academy = { ...payload.academy_data, id: payload.target_academy_id || '66666666-6666-4666-8666-666666666666' }; body = state.academy.id }
      else if (name === 'admin_assign_academy') { state.academyId = payload.target_academy_id; body = null }
      else if (name === 'admin_academy_monthly') body = state.academy ? [{ id: state.academy.id, name: state.academy.name, total: 0, requested: 0, confirmed: 0, completed: 0, cancelled: 0, completed_amount: 0 }] : []
      else if (name === 'admin_indoor_programs') { if(state.role!=='admin'){status=403;body={message:'ADMIN_REQUIRED'}}else body=state.indoorPrograms }
      else if (name === 'admin_save_indoor_program') { const p={...payload.program_data,id:payload.target_program_id||'77777777-7777-4777-8777-777777777777'};state.indoorPrograms=[p];body=p.id }
      else if (name === 'indoor_catalog') body=state.indoorPrograms.filter(p=>p.active).map(p=>({...p,academy_name:state.academy.name,address:state.academy.address,public_phone:state.academy.public_phone,refund_policy:state.academy.refund_policy,review_count:0,rating:null}))
      else if (name === 'request_indoor_booking') { const p=state.indoorPrograms[0];state.indoorBookings=[{id:'88888888-8888-4888-8888-888888888888',lesson_date:payload.p_date,start_time:payload.p_time,duration_minutes:p.duration_minutes,amount:p.price,program_title:p.title,academy_name:state.academy.name,address:state.academy.address,public_phone:state.academy.public_phone,refund_policy:state.academy.refund_policy,contact_phone:payload.p_phone,status:'requested',cancellation_requested:false,resolution_note:'',review_rating:null}];body=state.indoorBookings[0].id }
      else if (name === 'my_indoor_bookings' || name === 'admin_indoor_bookings') body=state.indoorBookings
      else if (name === 'cancel_indoor_booking') {const b=state.indoorBookings[0];if(b.status==='confirmed')b.cancellation_requested=true;else b.status='cancelled';body=null}
      else if (name === 'admin_update_indoor_booking') {Object.assign(state.indoorBookings[0],{status:payload.p_status,resolution_note:payload.p_note,cancellation_requested:false});body=null}
      else if (name === 'review_indoor_booking') {Object.assign(state.indoorBookings[0],{review_rating:payload.p_rating,review_comment:payload.p_comment});body=null}
      else if (name === 'is_admin') body = state.role === 'admin'
      else if (name === 'instructors') body = url.searchParams.has('id') || url.searchParams.has('user_id') ? (state.hasInstructor ? state.instructor : null) : [state.instructor]
      else if (name === 'instructor_service_regions') body = [{ instructor_id: instructor.id, region_name: '서울 강남' }]
      else if (name === 'instructor_availability') {
        if (method === 'POST') state.slots = payload.map((slot, index) => ({ ...slot, id: `fixture-slot-${index}` }))
        if (method === 'DELETE') state.slots = []
        body = state.slots
      } else if (name === 'register_instructor') { state.hasInstructor = true; state.profile.role = 'instructor'; body = instructor.id }
      else if (name === 'admin_list_instructors') body = state.role === 'admin' ? [state.instructor] : []
      else if (name === 'admin_review_instructor') { state.instructor.insurance_verified = payload.verified_insurance; state.instructor.active = payload.publish; body = null }
      else if (['bookings', 'lesson_logs', 'admin_list_bookings', 'get_booking_history'].includes(name)) body = []
      else if (name === 'yata_get_my_credential') body = null
      else { errors.push(`Unhandled API ${method} ${path}`); status = 500; body = { message: 'unknown fixture' } }
      await route.fulfill({ status, headers: { 'X-Supabase-Api-Version': '2024-01-01' }, contentType: 'application/json', body: JSON.stringify(body) })
    })
    return { page, state }
  }
  async function login(page) {
    await page.goto(origin + '/login')
    await page.getByLabel('이메일', { exact: true }).fill('fixture@example.invalid')
    await page.getByLabel('비밀번호', { exact: true }).fill('fixture-password-long')
    await page.getByRole('button', { name: '로그인', exact: true }).click()
  }
  try {
    const { page: guest, state: guestState } = await session()
    for (const path of ['/bookings', '/logbook', '/dashboard/instructor', '/admin/bookings', '/admin/instructors', '/admin/academies', '/admin/indoor', '/indoor/bookings']) {
      await guest.goto(origin + path)
      await guest.waitForURL('**/login*')
    }
    for (const path of ['/support', '/terms', '/privacy', '/instructor', '/signup', '/login', '/reset-password']) {
      const response = await guest.goto(origin + path)
      assert.equal(response.status(), 200, path)
      await guest.locator('h1').first().waitFor()
      assert.equal(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, path)
    }
    await guest.goto(origin + '/book')
    await guest.getByText('예약을 시작할 수 없습니다.', { exact: true }).waitFor()
    guestState.hasInstructor = false
    await guest.goto(origin + '/instructors/00000000-0000-4000-8000-000000000000')
    await guest.getByText('해당 교관을 찾을 수 없습니다.', { exact: true }).waitFor()
    guestState.hasInstructor = true
    console.log('PASS public pages, mobile width, missing instructor/booking parameters and anonymous route guards')

    await guest.goto(origin + '/map')
    assert.equal(await guest.locator('.mobileLogin').isVisible(), true)
    assert.equal(await guest.getByRole('navigation', { name: '모바일 메뉴' }).getByRole('link', { name: '교관찾기' }).getAttribute('aria-current'), 'page')
    await guest.getByRole('button', { name: '강남구', exact: true }).click()
    await guest.locator('.yataMapSelected').getByText('서울 강남구', { exact: true }).waitFor()
    assert.equal(await guest.getByLabel('연수 지역 검색').inputValue(), '강남구')
    await guest.getByRole('link', { name: '교관 목록 보기 ↓' }).click()
    assert.equal(new URL(guest.url()).hash, '#instructor-results')
    await guest.screenshot({ path: 'test-results/09-map-ux-mobile.png', fullPage: true })
    console.log('PASS mobile login visibility, active navigation, regional shortcut and results jump')

    const next = '/book?instructor=' + instructor.id + '&pickup=' + encodeURIComponent('서울')
    await guest.goto(origin + '/signup?next=' + encodeURIComponent(next))
    assert.equal(await guest.getByRole('button', { name: '소비자로 가입하기' }).isDisabled(), true)
    await guest.getByLabel('이름', { exact: true }).fill('검증 사용자')
    await guest.getByLabel('이메일', { exact: true }).fill('fixture@example.invalid')
    await guest.getByLabel('비밀번호', { exact: true }).fill('fixture-password-long')
    await guest.getByRole('checkbox').check()
    await guest.getByRole('button', { name: '소비자로 가입하기' }).click()
    await guest.getByRole('status').filter({ hasText: '발송 한도' }).waitFor()
    guestState.signupLimit = false
    await guest.getByRole('button', { name: '소비자로 가입하기' }).click()
    await guest.getByRole('status').filter({ hasText: '회원가입이 완료' }).waitFor()
    const signup = guestState.calls.filter(c => c.name === 'signup').at(-1)
    assert.equal(signup.payload.data.post_auth_next, next)
    assert.equal(await guest.locator('main').getByRole('link', { name: '로그인', exact: true }).getAttribute('href'), '/login?next=' + encodeURIComponent(next))
    await guest.goto(origin + '/auth/callback?code=invalid-code')
    await guest.getByRole('heading', { name: '인증 확인이 필요합니다' }).waitFor()
    console.log('PASS signup consent, email limit and retry, reservation continuation, invalid callback')

    await guest.goto(origin + '/reset-password#error=access_denied&error_code=otp_expired')
    await guest.getByText('복구 링크가 만료되었거나 유효하지 않습니다.', { exact: false }).waitFor()
    assert.equal(new URL(guest.url()).hash, '')
    await guest.getByLabel('가입 이메일').fill('fixture@example.invalid')
    await guest.getByRole('button', { name: '복구 메일 보내기', exact: true }).click()
    await guest.getByText('메일 발송 요청이 많아', { exact: false }).waitFor()
    guestState.recoveryLimit = false
    await guest.getByRole('button', { name: '복구 메일 보내기', exact: true }).click()
    await guest.getByText('가입된 이메일이면 복구 메일이 발송됩니다.', { exact: false }).waitFor()
    assert.equal(await guest.getByRole('button', { name: /초 후 재전송 가능/ }).isDisabled(), true)
    console.log('PASS recovery expired link, safe errors, successful request and resend cooldown')

    guestState.fail = 'token'
    await login(guest)
    await guest.getByText('로그인하지 못했습니다.', { exact: false }).waitFor()
    guestState.fail = ''
    await guest.getByRole('button', { name: '로그인', exact: true }).click()
    await guest.waitForURL('**/map')
    await guest.goto(origin + '/profile')
    await guest.getByRole('button', { name: '수정', exact: true }).click()
    await guest.getByLabel('이름', { exact: true }).fill('수정한 사용자')
    guestState.fail = 'profiles'
    await guest.getByRole('button', { name: '저장', exact: true }).click()
    await guest.getByText('입력 내용은 유지됩니다.', { exact: false }).waitFor()
    assert.equal(await guest.getByLabel('이름', { exact: true }).inputValue(), '수정한 사용자')
    guestState.fail = ''
    await guest.getByRole('button', { name: '저장', exact: true }).click()
    await guest.getByText('프로필이 저장되었습니다.', { exact: true }).waitFor()
    await guest.reload()
    await guest.getByRole('heading', { name: '수정한 사용자' }).waitFor()
    await guest.goto(origin + '/admin/instructors')
    await guest.getByRole('alert').getByText('관리자 권한이 필요합니다.').waitFor()
    assert.equal(await guest.getByText('등록된 교관이 없습니다.', { exact: true }).count(), 0)
    await guest.goto(origin + '/auth/callback?next=' + encodeURIComponent('/profile'))
    await guest.waitForURL('**/profile')
    console.log('PASS login retry, persistent profile edit with save failure, non-admin denial and callback return')

    await guest.goto(origin + '/reset-password')
    await guest.getByLabel('새 비밀번호', { exact: true }).fill('new-fixture-password')
    await guest.getByLabel('새 비밀번호 확인').fill('different-password')
    await guest.getByRole('button', { name: '비밀번호 변경', exact: true }).click()
    await guest.getByText('두 비밀번호가 일치하지 않습니다.', { exact: true }).waitFor()
    assert.equal(guestState.calls.filter(c => c.name === 'user' && c.method === 'PUT').length, 0)
    await guest.getByLabel('새 비밀번호 확인').fill('new-fixture-password')
    await guest.getByRole('button', { name: '비밀번호 변경', exact: true }).click()
    await guest.getByRole('link', { name: '로그인으로 이동', exact: true }).waitFor()
    assert.equal(guestState.calls.filter(c => c.name === 'user' && c.method === 'PUT').length, 1)
    console.log('PASS password confirmation validation and isolated password-update/logout contract')

    const { page: teacher, state: teacherState } = await session('instructor')
    teacherState.hasInstructor = false
    await login(teacher)
    await teacher.waitForURL('**/instructor/register')
    await teacher.getByRole('button', { name: '교관 등록하기' }).click()
    await teacher.getByText('교관 이름을 입력해주세요.', { exact: true }).waitFor()
    await teacher.getByLabel('이름', { exact: true }).fill('신규 교관')
    await teacher.getByLabel('활동지역', { exact: true }).fill('서울 강남구')
    await teacher.getByLabel('교육차량', { exact: true }).fill('테스트 차량')
    await teacher.getByRole('checkbox', { name: '2종 보통', exact: true }).check()
    await teacher.getByRole('checkbox', { name: '주차', exact: true }).check()
    teacherState.fail = 'register_instructor'
    await teacher.getByRole('button', { name: '교관 등록하기' }).click()
    await teacher.getByText('교관 등록을 완료하지 못했습니다.', { exact: false }).waitFor()
    teacherState.fail = ''
    await teacher.getByRole('button', { name: '교관 등록하기' }).click()
    await teacher.waitForURL('**/dashboard/instructor')
    await teacher.getByRole('button', { name: '날짜 선택 해제', exact: true }).click()
    await teacher.getByRole('button', { name: '2030-06-15', exact: true }).click()
    await teacher.getByRole('button', { name: '09:00 시작', exact: true }).click()
    await teacher.getByText('지난 시간', { exact: true }).waitFor()
    assert.equal(await teacher.getByRole('button', { name: '0개 가능 시간 한 번에 열기' }).isDisabled(), true)
    assert.equal(teacherState.calls.filter(c => c.name === 'instructor_availability' && c.method === 'POST').length, 0)
    await teacher.getByRole('button', { name: '2030-06-15', exact: true }).click()
    await teacher.getByRole('button', { name: '2030-06-16', exact: true }).click()
    teacherState.fail = 'instructor_availability'
    await teacher.getByRole('button', { name: '1개 가능 시간 한 번에 열기' }).click()
    await teacher.getByText('새 예약과 겹치는 시간이 있어 등록하지 못했습니다.', { exact: false }).waitFor()
    teacherState.fail = ''
    await teacher.getByRole('button', { name: '예약 상태 새로고침', exact: true }).click()
    await teacher.getByRole('button', { name: '1개 가능 시간 한 번에 열기' }).click()
    await teacher.getByRole('button', { name: '시간 닫기' }).waitFor()
    await teacher.getByRole('button', { name: '시간 닫기' }).click()
    await teacher.getByText('아직 공개한 시간이 없습니다.', { exact: true }).waitFor()
    await teacher.goto(origin + '/auth/callback')
    await teacher.waitForURL('**/dashboard/instructor')
    console.log('PASS instructor registration validation/retry, past and overlapping slots, slot open/close and instructor callback')

    const { page: admin, state: adminState } = await session('admin')
    await login(admin)
    await admin.waitForURL('**/admin/bookings')
    adminState.fail = 'admin_list_instructors'
    await admin.goto(origin + '/admin/instructors')
    await admin.getByRole('alert').filter({ hasText: '불러오지 못했습니다' }).waitFor()
    assert.equal(await admin.getByText('등록된 교관이 없습니다.', { exact: true }).count(), 0)
    adminState.fail = ''
    await admin.getByRole('button', { name: '목록 새로고침' }).click()
    await admin.getByRole('button', { name: '보험 확인 완료' }).click()
    await admin.getByText('공개 중', { exact: true }).waitFor()
    assert.equal(adminState.calls.filter(c => c.name === 'admin_review_instructor').at(-1).payload.publish, true)
    await admin.getByRole('button', { name: '보류·비공개' }).click()
    await admin.getByText('검토 필요', { exact: true }).waitFor()
    assert.equal(adminState.instructor.active, false)
    await admin.getByRole('button', { name: '보험 확인 완료' }).click()
    await admin.getByText('공개 가능', { exact: true }).waitFor()
    await admin.getByRole('button', { name: '확인 후 공개' }).click()
    await admin.getByText('공개 중', { exact: true }).waitFor()
    await admin.goto(origin + '/auth/callback')
    await admin.waitForURL('**/admin/bookings')
    console.log('PASS admin load failure/recovery, approval states, preserving active status and admin callback')
    await admin.goto(origin + '/admin/academies')
    await admin.getByLabel('학원명', { exact: true }).fill('테스트 제휴 학원')
    await admin.getByLabel('학원 주소', { exact: true }).fill('서울 강남구')
    await admin.getByLabel('고객용 전화번호', { exact: true }).fill('02-000-0000')
    await admin.getByLabel('사업자등록번호', { exact: true }).fill('000-00-00000')
    await admin.getByLabel('MOU 체결일', { exact: true }).fill('2030-06-01')
    await admin.getByLabel('고객에게 보여줄 취소·환불 안내').fill('테스트 학원 취소 안내입니다.')
    await admin.getByLabel('학원 등록·교육 제공 자격 자료 확인').check()
    await admin.getByLabel('해당 연수의 차량·보험 적용 자료 확인').check()
    await admin.getByLabel('운영 상태', { exact: true }).selectOption('active')
    await admin.getByRole('button', { name: '학원 저장', exact: true }).click()
    await admin.getByText('제휴 학원을 저장했습니다.', { exact: true }).waitFor()
    await admin.getByLabel(instructor.name + ' 소속 학원', { exact: true }).selectOption(adminState.academy.id)
    await admin.getByRole('button', { name: '연결 저장', exact: true }).click()
    await admin.getByText('교관의 학원 연결을 저장했습니다.', { exact: true }).waitFor()
    await admin.getByRole('button', { name: '월간 실적 조회', exact: true }).click()
    await admin.getByRole('table').waitFor()
    assert.equal(await admin.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    await admin.screenshot({ path: 'test-results/11-partner-admin-mobile.png', fullPage: true })
    await admin.reload()
    assert.equal(await admin.getByLabel(instructor.name + ' 소속 학원', { exact: true }).inputValue(), adminState.academy.id)
    guestState.academy = adminState.academy
    guestState.academyId = adminState.academy.id
    guestState.slots = [{ instructor_id: instructor.id, lesson_date: '2030-06-16', start_time: '10:00' }]
    await guest.goto(origin + '/book?instructor=' + instructor.id)
    await guest.getByRole('region', { name: '수업 제공 학원' }).getByRole('heading', { name: '테스트 제휴 학원' }).waitFor()
    assert.equal(await guest.getByRole('button', { name: '예약 요청하기', exact: true }).isEnabled(), true)
    guestState.academy = { ...guestState.academy, status: 'paused' }
    await guest.reload()
    await guest.getByText('제휴 학원이 현재 예약 준비 중이거나 운영 중지 상태입니다.', { exact: false }).waitFor()
    assert.equal(await guest.getByRole('button', { name: '예약 요청하기', exact: true }).isDisabled(), true)
    guestState.fail = 'get_booking_academy'
    await guest.reload()
    await guest.getByText('학원 정보를 확인하지 못했습니다.', { exact: true }).waitFor()
    assert.equal(await guest.getByRole('button', { name: '예약 요청하기', exact: true }).isDisabled(), true)
    guestState.fail = ''
    guestState.academy = { ...guestState.academy, status: 'active' }
    await guest.getByRole('button', { name: '학원 정보 다시 확인', exact: true }).click()
    await guest.getByRole('region', { name: '수업 제공 학원' }).getByRole('heading', { name: '테스트 제휴 학원' }).waitFor()
    await login(guest)
    await guest.waitForURL('**/map')
    await guest.goto(origin + '/admin/academies')
    await guest.getByRole('alert').getByText('관리자 권한 또는 학원 목록을 확인하지 못했습니다.', { exact: false }).waitFor()
    assert.equal(await guest.getByRole('button', { name: '학원 저장', exact: true }).count(), 0)
    console.log('PASS partner onboarding, instructor assignment, monthly report, reload, provider display, paused/error booking block and admin denial')


    guestState.fail = 'instructors'
    await guest.goto(origin)
    await guest.getByRole('alert').filter({ hasText: '불러오지 못했습니다' }).waitFor()
    assert.equal(await guest.getByText('아직 공개된 교관이 없습니다.', { exact: true }).count(), 0)
    guestState.fail = ''
    await guest.goto(origin + '/instructors')
    await guest.getByLabel('교관 검색어').fill('강남구')
    await guest.locator('.instructorCard').waitFor()
    await guest.getByLabel('교관 검색어').fill('부산 강서구')
    await guest.getByText('조건에 맞는 교관이 없습니다.', { exact: true }).waitFor()
    guestState.mapFailure = true
    await guest.goto(origin + '/map')
    await guest.getByText('지도를 불러오지 못했습니다.', { exact: false }).waitFor()
    await guest.locator('.yataMapCard').waitFor()
    assert.equal(await guest.getByRole('button', { name: '지역 검색', exact: true }).isDisabled(), true)
    console.log('PASS homepage API failure, list region matching and map SDK failure fallback')
    const {page:indoor,state:indoorState}=await session('admin')
    await login(indoor)
    await indoor.waitForURL('**/admin/bookings')
    await indoor.goto(origin+'/admin/academies')
    await indoor.getByLabel('서비스 유형',{exact:true}).selectOption('indoor')
    await indoor.getByLabel('학원명',{exact:true}).fill('검증 실내 지점')
    await indoor.getByLabel('학원 주소',{exact:true}).fill('경기 성남시 분당구 판교')
    await indoor.getByLabel('고객용 전화번호',{exact:true}).fill('02-000-0000')
    await indoor.getByLabel('사업자등록번호',{exact:true}).fill('000-00-00000')
    await indoor.getByLabel('MOU 체결일',{exact:true}).fill('2026-01-01')
    await indoor.getByLabel('고객에게 보여줄 취소·환불 안내',{exact:true}).fill('지점의 취소 조건을 확인해주세요.')
    await indoor.getByLabel('사업자·지점 운영 자료 확인').check()
    await indoor.getByLabel('해당 시설의 안전·보험 및 이용 조건 자료 확인').check()
    await indoor.getByLabel('운영 상태',{exact:true}).selectOption('active')
    await indoor.getByRole('button',{name:'학원 저장',exact:true}).click()
    await indoor.getByText('제휴 학원을 저장했습니다.',{exact:true}).waitFor()
    await indoor.goto(origin+'/admin/indoor')
    await indoor.getByLabel('실내 제휴 지점').selectOption(indoorState.academy.id)
    await indoor.getByLabel('프로그램명',{exact:true}).fill('주차 시뮬레이터 60분')
    await indoor.getByLabel('프로그램 설명').fill('시뮬레이터로 연습합니다.')
    await indoor.getByLabel('1회 최종 이용료 · 원').fill('30000')
    await indoor.getByLabel('고객에게 공개').check()
    await indoor.getByRole('button',{name:'프로그램 저장',exact:true}).click()
    await indoor.getByRole('status').filter({hasText:'프로그램을 저장했습니다'}).waitFor()
    await indoor.goto(origin+'/indoor')
    await indoor.getByLabel('지역·지점·프로그램 검색').fill('부산')
    await indoor.getByText('검색 조건에 맞는 프로그램이 없습니다.',{exact:true}).waitFor()
    await indoor.getByLabel('지역·지점·프로그램 검색').fill('판교')
    await indoor.getByRole('button',{name:'희망 일정 요청',exact:true}).click()
    const request=indoor.getByRole('dialog')
    await request.getByLabel('희망 날짜').fill('2030-06-16')
    await request.getByLabel('희망 시간').fill('10:00')
    await request.getByLabel('연락받을 전화번호').fill('010-0000-0000')
    await request.getByRole('checkbox').check()
    await request.getByRole('button',{name:'예약 요청 접수',exact:true}).click()
    await indoor.waitForURL('**/indoor/bookings?created=1')
    await indoor.getByText('지점 확인 중',{exact:true}).waitFor()
    const payload=indoorState.calls.filter(c=>c.name==='request_indoor_booking').at(-1).payload
    assert.equal(payload.p_expected_price,30000)
    assert.equal(payload.p_expected_duration,60)
    await indoor.goto(origin+'/admin/indoor')
    await indoor.getByRole('button',{name:'실내 예약 조회',exact:true}).click()
    await indoor.getByRole('button',{name:'일정 확인 후 확정',exact:true}).click()
    let modal=indoor.getByRole('dialog')
    await modal.getByRole('checkbox').check()
    await modal.getByRole('button',{name:'상태 저장',exact:true}).click()
    await indoor.getByRole('status').filter({hasText:'예약 상태를 저장했습니다'}).waitFor()
    await indoor.goto(origin+'/indoor/bookings')
    await indoor.getByRole('button',{name:'예약 취소 요청',exact:true}).click()
    await indoor.getByRole('dialog').getByRole('button',{name:'취소 진행',exact:true}).click()
    await indoor.getByText('예약 확정 · 취소 확인 중',{exact:true}).waitFor()
    await indoor.goto(origin+'/admin/indoor')
    await indoor.getByRole('button',{name:'실내 예약 조회',exact:true}).click()
    await indoor.getByRole('button',{name:'예약 취소 처리',exact:true}).click()
    modal=indoor.getByRole('dialog')
    await modal.getByRole('textbox').fill('고객·지점과 취소를 협의했습니다.')
    await modal.getByRole('checkbox').check()
    await modal.getByRole('button',{name:'상태 저장',exact:true}).click()
    await indoor.getByRole('status').filter({hasText:'예약 상태를 저장했습니다'}).waitFor()
    assert.equal(indoorState.indoorBookings[0].status,'cancelled')
    // Completed fixture exercises the review UI; real SQL tests enforce elapsed time.
    indoorState.indoorBookings[0].status='completed'
    await indoor.goto(origin+'/indoor/bookings')
    await indoor.getByRole('button',{name:'후기 작성',exact:true}).click()
    await indoor.getByRole('dialog').getByLabel('이용 후기',{exact:true}).fill('실내에서 주차 연습을 충분히 했습니다.')
    await indoor.getByRole('dialog').getByRole('button',{name:'후기 저장',exact:true}).click()
    await indoor.getByText('작성한 후기 · 5점',{exact:false}).waitFor()
    assert.equal(await indoor.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    await indoor.screenshot({path:'test-results/12-indoor-booking-mobile.png',fullPage:true})
    indoorState.fail='indoor_catalog'
    await indoor.goto(origin+'/indoor')
    await indoor.getByRole('alert').filter({hasText:'프로그램을 불러오지 못했습니다'}).waitFor()
    assert.equal(await indoor.getByText('제휴 프로그램 준비 중입니다',{exact:true}).count(),0)
    indoorState.fail='';indoorState.indoorPrograms=[]
    await indoor.getByRole('button',{name:'목록 새로고침',exact:true}).click()
    await indoor.getByText('제휴 프로그램 준비 중입니다',{exact:true}).waitFor()
    indoorState.role='learner'
    await indoor.goto(origin+'/admin/indoor')
    await indoor.getByRole('alert').filter({hasText:'관리자 권한'}).waitFor()
    assert.equal(await indoor.getByRole('button',{name:'프로그램 저장',exact:true}).count(),0)
    console.log('PASS indoor partner/program setup, request/confirm/cancel/review, empty/error recovery, mobile and admin authorization UI')
    assert.deepEqual(errors, [])
    assert.deepEqual(external, [])
  } catch (error) {
    for (let i=0; i<contexts.length; i++) for (const page of contexts[i].pages()) {
      await page.screenshot({ path: `test-results/extended-failure-${i}.png`, fullPage: true }).catch(() => {})
      console.error(`Extended page ${i}: ${page.url()}\n${(await page.locator('body').innerText()).slice(0,4000)}`)
    }
    throw error
  } finally { for (const context of contexts) await context.close() }
}
