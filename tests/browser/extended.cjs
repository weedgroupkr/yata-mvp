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
    page.on('pageerror', e => errors.push(`${page.url()}: ${e.message}`))
    page.on('dialog', d => d.accept())
    const state = { role, academy: null, academyId: null, fail: '', calls: [], profile: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', role: role === 'instructor' ? 'instructor' : 'learner', display_name: '검증 사용자', phone: null, home_area: '서울 강남' }, instructor: { ...instructor, area: '서울 강남' }, hasInstructor: true, slots: [], signupLimit: true, recoveryLimit: true, mapFailure: false }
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
      if (name === 'instructors' && state.holdDirectory) await state.holdDirectory
      let status = 200, body = null
      if (state.fail === name) { status = 503; body = { message: name === 'instructor_availability' ? 'SLOT_CONFLICT' : 'fixture failure' } }
      else if (name==='request_priced_lesson' && state.changedPrice) {
        state.instructor.base_price_2h=state.changedPrice
        state.academy.refund_policy='변경된 환불 기준'
        state.changedPrice=0
        status=409; body={message:'OFFER_CHANGED'}
      }
      else if (name === 'request_priced_lesson' && state.conflict) {
        status = 409; body = { message: 'SLOT_CONFLICT' }
      }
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
      else if (name === 'admin_academy_overview') { if (state.role !== 'admin') { status = 403; body = { message: 'ADMIN_REQUIRED' } } else body = { academies: state.academy ? [state.academy] : [], instructors: [{ id: instructor.id, name: instructor.name, area: instructor.area, base_price_2h:state.instructor.base_price_2h, academy_id: state.academyId }] } }
      else if (name === 'admin_save_academy') { state.academy = { ...payload.academy_data, id: payload.target_academy_id || '66666666-6666-4666-8666-666666666666' }; body = state.academy.id }
      else if (name === 'admin_assign_academy') { state.academyId = payload.target_academy_id; body = null }
      else if (name === 'admin_academy_monthly') body = state.academy ? [{ id: state.academy.id, name: state.academy.name, total: 0, requested: 0, confirmed: 0, completed: 0, cancelled: 0, completed_amount: 0 }] : []
      else if (name === 'dispatch_schools') {
        if (state.notInstalled) { status=404; body={code:'PGRST202',message:'not installed'} }
        else body = {admin: state.role==='admin', schools:state.desk || []}
      } else if (name === 'my_lesson_updates') {
        body={interest:state.interest||null,matches:state.interest?[{id:instructor.id,name:instructor.name,day:'2030-06-15',starts:'10:00'}]:[],
          notices:[{id:'demo-request',day:'2030-06-15',starts:'14:00',topic:'주차',status:'requested',audience:'learner',delayed:true,assigned:false}],privacy:state.privacy||null}
      } else if(name==='set_lesson_interest') {
        state.interest=payload.area?{region:payload.area,period:payload.window_name,topic:payload.purpose}:null;body=null
      } else if(name==='submit_privacy_request') {
        state.privacy={request_kind:payload.kind,received_at:'2030-06-15T00:00:00Z'};body=null
      } else if(name==='ops_overview') {
        if(state.role!=='admin'){status=403;body={message:'ADMIN_REQUIRED'}}
        else body={members:20,newMembers:3,available:2,upcoming:1,unassigned:1,urgent:1,unresolved:1,
          sales:{all:4,confirmed:2,cancelled:1,complete:1,amount:88000},
          demand:[{region:'경기 성남시',topic:'주차',period:'weekend',total:2}],schools:[],pendingPrivacy:1,
          requests:[{id:'case1',request_kind:'access',received_at:'2030-06-10T00:00:00Z',reviewed_at:state.reviewed?'2030-06-11T00:00:00Z':null}]}
      } else if(name==='review_privacy_request'){state.reviewed=true;body=null
      } else if(name==='desk_block'){
        state.blocks=[{id:'block',vehicle:payload.car,source:payload.channel,day:payload.service_day,start:payload.start_label,
          teacherId:payload.teacher,minutes:payload.length_minutes,availableAt:payload.service_day+' 16:00'}];body=null
      } else if(name==='release_desk_block'){state.blocks=[];body=null
      } else if (name === 'dispatch_week') {
        const school=state.desk?.find(a=>a.id===payload.school)
        if (!school) { status=403; body={message:'SCHOOL_ACCESS_DENIED'} }
        else body = {duty:school.duty,vehicles:state.cars||[],models:['테스트 차량'],
          blocks:state.blocks||[],teachers:[{id:'T1',name:'김민준',model:'테스트 차량'}],
          members:school.duty==='admin'?state.staff||[]:undefined,
          lessons:(state.lessons||[]).filter(l=>l.day>=payload.first_day && l.day<'2030-06-17' && payload.first_day==='2030-06-10' && school.id==='s1')}
      } else if (name === 'dispatch_assign') {
        const item=state.lessons.find(l=>l.id===payload.lesson)
        if(state.stale || item.revision!==payload.expected){status=409;body={message:'DISPATCH_STALE'}}
        else {item.vehicle=payload.vehicle;item.revision='assigned-revision';body=null}
      } else if (name==='dispatch_vehicle') {
        if(payload.vehicle===null) state.cars.push({id:3,label:payload.display_label,buffer:payload.gap,model:payload.model_name,active:true,revision:'r3'})
        else state.cars.find(item=>item.id===payload.vehicle).active=payload.enabled
        body=null
      } else if (name==='dispatch_member') {
        state.staff = payload.duty_name==='revoke'?[]:[{id:payload.account,duty:payload.duty_name,name:'사무실',revision:'staff-revision'}]
        body=null
      }
      else if (name === 'is_admin') body = state.role === 'admin' || !!state.additionalAdmin
      else if (name === 'instructors' && url.searchParams.get('id')?.startsWith('in.')) body = state.instructor.active ? [state.instructor] : []
      else if (name === 'instructors') body = url.searchParams.has('id') || url.searchParams.has('user_id') ? (state.hasInstructor ? state.instructor : null) : (state.directory ?? [state.instructor])
      else if (name === 'instructor_service_regions') body = state.regions ?? [{ instructor_id: instructor.id, region_name: '서울 강남' }]
      else if (name === 'bookable_lesson_times') body = state.slots
      else if (name === 'set_lesson_price' && state.role==='admin') {
        assert.equal(payload.expected,state.instructor.base_price_2h)
        assert.equal(payload.school,state.academyId)
        assert.equal(payload.coach,instructor.id)
        state.instructor.base_price_2h=payload.amount
      }
      else if (name === 'instructor_availability') {
        if (method === 'POST') state.slots = payload.map((slot, index) => ({ ...slot, id: `fixture-slot-${index}` }))
        if (method === 'DELETE') state.slots = []
        body = state.slots
      } else if (name === 'register_instructor') { state.hasInstructor = true; state.profile.role = 'instructor'; body = instructor.id }
      else if (name === 'admin_list_instructors') body = state.role === 'admin' ? [state.instructor] : []
      else if (name === 'admin_review_instructor') { state.instructor.insurance_verified = payload.verified_insurance ?? state.instructor.insurance_verified; state.instructor.active = payload.publish; body = null }
      else if (['bookings', 'lesson_logs', 'admin_list_bookings', 'get_booking_history'].includes(name)) body = []
      else if (name === 'yata_get_my_credential') body = null
      else { errors.push(`Unhandled API ${method} ${path}`); status = 500; body = { message: 'unknown fixture' } }
      await route.fulfill({ status, headers: { 'X-Supabase-Api-Version': '2024-01-01' }, contentType: 'application/json', body: JSON.stringify(body) })
    })
    return { page, state }
  }
  async function login(page, next = '') {
    await page.goto(origin + '/login' + (next ? '?next=' + encodeURIComponent(next) : ''))
    await page.getByLabel('이메일', { exact: true }).fill('fixture@example.invalid')
    await page.getByLabel('비밀번호', { exact: true }).fill('fixture-password-long')
    await page.getByRole('button', { name: '로그인', exact: true }).click()
  }
  async function checkHeroImage(page) {
    // Changing the viewport can start a fresh request for a new srcset candidate.
    await page.waitForFunction(() => {
      const photo = document.querySelector('main img')
      return photo?.complete && photo.naturalWidth > 0 && photo.currentSrc && photo.srcset.length > 0
    }, undefined, { timeout: 10000 })
  }
  try {
    const bank = await session()
    await require('./license-bank.cjs')(bank.page, origin, testNow)
    assert.equal(bank.state.calls.filter(c => c.method !== 'GET').length, 0)
    await bank.page.context().close()
    const study = await session()
    await require('./license.cjs')(study.page, origin)
    await require('./english-license.cjs')(study.page, origin)
    await require('./license-abroad.cjs')(study.page, origin)
    await require('./license-test-prep.cjs')(study.page, origin)
    await require('./license-videos.cjs')(study.page, origin)
    assert.equal(study.state.calls.filter(c => c.method !== 'GET').length, 0)
    await study.page.context().close()
    const { page: guest, state: guestState } = await session()
    async function checkPrimaryLink(link) {
      const style = await link.evaluate(node => {
        const css = getComputedStyle(node)
        return [css.color, css.backgroundColor, css.textDecorationLine]
      })
      assert.equal(style[0], 'rgb(255, 255, 255)')
      assert.notEqual(style[1], style[0])
      assert.equal(style[2], 'none')
    }
    const teachingProfile = '/dashboard/instructor/profile'
    const teachingLesson = '/dashboard/instructor/logbook/aaaaaaaa-1111-4444-8888-0123456789ab'
    for (const path of ['/profile', '/bookings', '/logbook', '/dashboard/instructor', teachingProfile, teachingLesson, '/admin/bookings', '/admin/instructors', '/admin/academies']) {
      await guest.goto(origin + path)
      await guest.waitForURL('**/login*')
      if (!path.startsWith('/admin/')) assert.equal(new URL(guest.url()).searchParams.get('next'), path)
    }
    for (const path of ['/support', '/partners', '/terms', '/privacy', '/instructor', '/signup', '/login', '/reset-password']) {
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

    await guest.goto(origin + '/instructor')
    await guest.locator('header a[href="/signup?next=%2Finstructor%2Fregister"]').waitFor({state:'attached'})
    assert.equal(await guest.locator('header .mobileLogin').getAttribute('href'), '/login?next=%2Finstructor%2Fregister')
    await guest.goto(origin + '/signup?next=' + encodeURIComponent(teachingProfile))
    await guest.getByRole('button', { name: '교관으로 가입하기' }).waitFor()
    assert.equal(await guest.locator('main .authFoot a').getAttribute('href'), '/login?next=' + encodeURIComponent(teachingProfile))
    await guest.goto(origin + '/instructor/register')
    await guest.getByRole('link', { name: '로그인하고 등록하기' }).waitFor()
    await checkPrimaryLink(guest.getByRole('link', { name: '로그인하고 등록하기' }))
    assert.equal(await guest.locator('main input').count(), 0)
    await guest.getByRole('link', { name: '교관 회원가입' }).click()
    await guest.getByRole('button', { name: '교관으로 가입하기' }).waitFor()
    await guest.getByRole('button', { name: /소비자로 이용할게요/ }).click()
    await guest.getByRole('heading', { name: '소비자 가입을 시작합니다' }).waitFor()
    assert.equal(await guest.locator('main .authFoot a').getAttribute('href'), '/login')
    assert.equal(await guest.locator('header .mobileLogin').getAttribute('href'), '/login')
    assert.equal(new URL(guest.url()).search, '?role=learner')
    await guest.reload()
    await guest.getByRole('heading', { name: '소비자 가입을 시작합니다' }).waitFor()
    assert.equal(await guest.locator('main .authFoot a').getAttribute('href'), '/login')
    await guest.getByRole('button', { name: /교관으로 활동할게요/ }).click()
    await guest.getByRole('heading', { name: '교관 가입을 시작합니다' }).waitFor()
    assert.equal(await guest.locator('header .mobileLogin').getAttribute('href'), '/login?next=%2Finstructor%2Fregister')
    assert.equal(await guest.locator('main .authFoot a').getAttribute('href'), '/login?next=%2Finstructor%2Fregister')
    for (const [target, label] of [['/logbook', '내 연수 기록'], ['/bookings', '내 예약 내역']]) {
      await guest.goto(origin + '/login?next=' + encodeURIComponent(target))
      await guest.locator('main p').filter({hasText:label}).waitFor()
      await guest.getByRole('link', {name:'회원가입', exact:true}).click()
      await guest.locator('h1').filter({hasText:label}).waitFor()
      assert.equal(await guest.locator('main .authFoot a').getAttribute('href'), '/login?next=' + encodeURIComponent(target))
    }
    console.log('PASS signup switches return paths with role and authentication distinguishes records from reservations')
    await guest.goto(origin + '/partners')
    const partnerMail = new URL(await guest.getByRole('link', { name: '제휴 문의 메일 작성하기' }).getAttribute('href'))
    await checkPrimaryLink(guest.getByRole('link', { name: '제휴 문의 메일 작성하기' }))
    assert.equal(partnerMail.pathname, 'admin@weedgroupkr.com')
    assert.match(partnerMail.searchParams.get('subject'), /학원 제휴/)
    const beforePilot = guestState.calls.length
    await guest.getByRole('link',{name:'첫 수업 제휴안 보기'}).click()
    await guest.waitForURL('**/partners/pilot')
    const proposal = guest.getByRole('article',{name:/첫 도로연수/})
    await proposal.waitFor()
    await proposal.getByRole('link',{name:'상담 내용 정리하기'}).click()
    const inquiry=guest.getByRole('region',{name:'학원 상담 내용 정리하기'})
    const unit=inquiry.getByRole('combobox',{name:'수업 단위'})
    await unit.selectOption('묶음 과정만 운영')
    await inquiry.getByRole('status').filter({hasText:'묶음 과정의 총액'}).waitFor()
    await unit.selectOption('2시간 단독 접수 가능')
    assert.equal(await inquiry.getByText(/묶음 과정의 총액/).count(),0)
    await inquiry.getByRole('combobox',{name:'수업 가능 시간대'}).selectOption('평일 오전')
    const draft = inquiry.getByRole('textbox',{name:'상담 문구 미리보기'})
    const href = new URL(await inquiry.getByRole('link',{name:'메일 초안 열기'}).getAttribute('href'))
    assert.equal(href.protocol,'mailto:')
    assert.equal(href.pathname,'admin@weedgroupkr.com')
    assert.match(href.searchParams.get('body'),/2시간 단독 접수 가능/)
    assert.match(href.searchParams.get('body'),/평일 오전/)
    assert.equal(href.searchParams.get('body'),await draft.inputValue())
    assert.ok(!guest.url().includes('?'))
    await guest.context().grantPermissions(['clipboard-read','clipboard-write'],{origin})
    await inquiry.getByRole('button',{name:'상담 문구 복사'}).click()
    await inquiry.getByText('상담 문구를 복사했습니다.',{exact:false}).waitFor()
    // Windows may expose native CRLF through the clipboard. The textarea uses LF.
    const clipboardText = await guest.evaluate(() => navigator.clipboard.readText())
    assert.equal(clipboardText.replace(/\r\n/g, '\n'), await draft.inputValue())
    for(const width of [320,390,768,1366]){
      await guest.setViewportSize({width,height:844})
      assert.equal(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'pilot width '+width)
      if(width===390||width===1366) await guest.screenshot({path:'test-results/partner-pilot-'+width+'.png',fullPage:true})
    }
    await guest.emulateMedia({media:'print'})
    assert.equal(await inquiry.isVisible(),false)
    assert.equal(await proposal.isVisible(),true)
    const pilotPdf=await guest.pdf({format:'A4',margin:{top:'12mm',bottom:'12mm',left:'12mm',right:'12mm'},printBackground:true})
    assert.equal((pilotPdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,'proposal fits one page')
    await guest.emulateMedia({media:'screen'})
    await guest.setViewportSize({width:390,height:844})
    await inquiry.getByRole('button',{name:'선택 초기화'}).click()
    assert.equal(await unit.inputValue(),'')
    assert.doesNotMatch(await draft.inputValue(),/평일 오전/)
    await unit.selectOption('2시간 단독 접수 가능')
    await guest.reload()
    await unit.waitFor()
    assert.equal(await unit.inputValue(),'')
    assert.equal(guestState.calls.slice(beforePilot).filter(c=>c.method!=='GET').length,0)
    await guest.getByRole('link',{name:/학원 제휴 안내/}).click()
    await guest.waitForURL('**/partners')
    console.log('PASS printable one-page proposal, bundle caution, private local consultation, copy and reset at four widths')
    const beforeDemo = guestState.calls.length
    await guest.getByRole('link',{name:/차량 배정 체험하기/}).click()
    await guest.waitForURL('**/partners/demo')
    const practice = guest.getByLabel('나 교관 배차 차량',{exact:true})
    const firstCar = practice.locator('option[value="1"]')
    assert.equal(await firstCar.isDisabled(),true)
    await practice.selectOption('2')
    await guest.getByRole('button',{name:'저장',exact:true}).click()
    await guest.getByRole('status').filter({hasText:'연수 2호를 배정했습니다.'}).waitFor()
    await practice.selectOption('release')
    await guest.getByRole('button',{name:'해제',exact:true}).click()
    await guest.getByText('미배차',{exact:true}).waitFor()
    await guest.getByRole('button',{name:'14시 20분'}).click()
    assert.equal(await firstCar.isDisabled(),false)
    await practice.selectOption('1')
    await guest.getByRole('button',{name:'저장',exact:true}).click()
    await guest.getByRole('status').filter({hasText:'연수 1호를 배정했습니다.'}).waitFor()
    assert.equal(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    await guest.screenshot({path:'test-results/dispatch-practice.png',fullPage:true})
    await guest.getByRole('button',{name:'처음부터',exact:true}).click()
    await guest.getByText('미배차',{exact:true}).waitFor()
    assert.equal(await firstCar.isDisabled(),true)
    assert.equal(guestState.calls.slice(beforeDemo).filter(x=>x.name.startsWith('dispatch_')||x.method!=='GET').length,0)
    console.log('PASS public dispatch practice without a session, data access or mutations')
    guestState.directory = []
    let releaseDirectory
    guestState.holdDirectory = new Promise(resolve => { releaseDirectory = resolve })
    await guest.goto(origin)
    const heroSearch = guest.getByRole('button',{name:'교관 찾기',exact:true})
    await heroSearch.waitFor()
    const pendingPosition = await heroSearch.boundingBox()
    releaseDirectory()
    guestState.holdDirectory = null
    await guest.getByRole('link', { name: '원하는 지역과 일정 문의하기', exact: false }).waitFor()
    assert.ok(Math.abs((await heroSearch.boundingBox()).y - pendingPosition.y) < 1)
    await checkHeroImage(guest)
    assert.equal(await guest.getByRole('link',{name:'지역 알림 신청'}).count(),1)
    await guest.screenshot({ path: 'test-results/13-opening-mobile.png', fullPage: true })
    const instructorGuide = guest.locator('.bottomNav').getByRole('link', { name: '교관으로 활동하기' })
    assert.ok(await instructorGuide.isVisible())
    assert.equal(await instructorGuide.getAttribute('href'), '/instructor')
    assert.equal(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    const beforeEmptyMap = guestState.calls.length
    await guest.getByLabel('연수 지역', { exact: true }).fill('강남역')
    await guest.getByRole('link', { name: '주차', exact: true }).click()
    await guest.getByRole('heading', { name: '첫 연수 일정을 준비하고 있어요' }).waitFor()
    assert.equal(guestState.calls.slice(beforeEmptyMap).filter(c => ['instructor_service_regions','bookable_lesson_times'].includes(c.name)).length,0)
    console.log('PASS stable mobile search, responsive hero and no coverage or schedule reads for an empty map')
    assert.equal(await guest.getByRole('link', { name: '일정 문의하기', exact: true }).getAttribute('href'), '/support#schedule')
    await guest.getByRole('button', { name: '검색 조건 초기화' }).click()
    await guest.waitForURL(origin + '/map')
    await guest.reload()
    await guest.getByRole('heading', { name: '첫 연수 일정을 준비하고 있어요' }).waitFor()
    assert.equal(await guest.getByLabel('연수 지역 검색').inputValue(), '')
    assert.equal(await guest.getByLabel('연수 목적').inputValue(), '')
    await guest.getByRole('button', {name:'강남구', exact:true}).click()
    await guest.getByLabel('연수 목적').selectOption('주차')
    await guest.locator('.yataMapSelected').getByText('서울 강남구', {exact:true}).waitFor()
    await guest.getByRole('link', {name:'지역 알림 신청'}).click()
    await guest.getByText('선택한 조건 · 서울 강남구 · 주차').waitFor()
    const returnLogin = await guest.getByRole('link', {name:'로그인하고 신청하기'}).getAttribute('href')
    assert.equal(await guest.locator('header .mobileLogin').getAttribute('href'), returnLogin)
    assert.equal(await guest.locator('header .primarySmall').getAttribute('href'), returnLogin.replace('/login?', '/signup?'))
    assert.equal(await guest.locator('.bottomNav').getByRole('link', {name:'MY'}).getAttribute('href'), returnLogin)
    await guest.goBack()
    await guest.locator('.yataMapSelected').getByText('서울 강남구', {exact:true}).waitFor()
    assert.equal(await guest.getByLabel('연수 지역 검색').inputValue(), '강남구')
    assert.equal(await guest.getByLabel('연수 목적').inputValue(), '주차')
    assert.doesNotMatch(decodeURIComponent(guest.url()), /강남|주차/)
    await guest.getByRole('button',{name:'검색 조건 초기화'}).click()
    await guest.reload()
    await guest.getByRole('heading', { name: '첫 연수 일정을 준비하고 있어요' }).waitFor()
    assert.equal(await guest.getByLabel('연수 지역 검색').inputValue(), '')
    assert.equal(await guest.getByLabel('연수 목적').inputValue(), '')
    console.log('PASS mobile instructor guide, consistent interest sign-in and private map Back/reset')
    await guest.goto(origin + '/instructors')
    await guest.getByRole('link', { name: '일정 문의하기', exact: true }).waitFor()
    assert.equal(await guest.getByLabel('교관 정렬').count(),0)
    await guest.goto(origin)
    await guest.getByLabel('연수 지역',{exact:true}).fill('서울 강남구 강남대로 396')
    await guest.getByLabel('교육 목적',{exact:true}).selectOption('주차')
    await guest.getByRole('link',{name:'지역 알림 신청'}).click()
    await guest.getByText('선택한 조건 · 서울 강남구 · 주차').waitFor()
    assert.doesNotMatch(decodeURIComponent(guest.url()),/강남|주차|396/)
    assert.doesNotMatch(await guest.locator('main').innerText(),/강남대로|396/)
    assert.equal(guestState.calls.some(c=>c.name==='set_lesson_interest'),false)
    console.log('PASS direct home interest preview retains only the district and topic and never submits')
    guestState.directory = null
    await guest.goto(origin + '/map?purpose='+encodeURIComponent('주차'))
    await guest.getByRole('button',{name:'강남구',exact:true}).click()
    await guest.locator('.yataMapSelected').getByText('서울 강남구',{exact:true}).waitFor()
    await guest.getByRole('link',{name:'목록으로 보기'}).click()
    await guest.locator('.instructorCard').waitFor()
    assert.equal(await guest.getByLabel('교관 검색어').inputValue(),'서울 강남구')
    assert.equal(await guest.getByRole('button',{name:'주차',exact:true}).getAttribute('aria-pressed'),'true')
    assert.match(new URL(guest.url()).search,/^\?draft=[a-f0-9]{32}$/)
    await guest.getByRole('link',{name:'지도에서 교관 찾기'}).click()
    await guest.locator('.yataMapCard').waitFor()
    assert.equal(await guest.getByLabel('연수 목적').inputValue(),'주차')
    assert.equal(await guest.getByLabel('연수 지역 검색').inputValue(),'서울 강남구')
    assert.doesNotMatch(decodeURIComponent(guest.url()),/강남/)
    console.log('PASS map and directory switch keeps district and topic without putting the district in the address bar')
    console.log('PASS first-visit schedule and partner inquiries, reset after reload, sign-in before instructor form')
    const { page: applicant, state: application } = await session()
    application.directory = []
    await applicant.goto(origin + '/map?purpose=' + encodeURIComponent('주차'))
    await applicant.getByLabel('연수 지역 검색').fill('판교역')
    await applicant.getByRole('button', { name: '지역 검색', exact: true }).click()
    await applicant.locator('.yataMapSelected').getByText(/백현동/).waitFor()
    await applicant.getByRole('link', { name: '지역 알림 신청' }).click()
    const signIn = applicant.getByRole('link', { name: '로그인하고 신청하기' })
    const target = new URL(await signIn.getAttribute('href'), origin).searchParams.get('next')
    assert.match(target, /^\/updates\?draft=[a-f0-9]{32}$/)
    assert.equal(new URL(applicant.url()).search, new URL(target, origin).search)
    const draftId = new URL(target, origin).searchParams.get('draft')
    const interest = await applicant.evaluate(id => JSON.parse(sessionStorage.getItem('yata:locations:v1')).find(([k]) => k === id)[1], draftId)
    assert.equal(interest.query, '경기 성남시 분당구')
    assert.equal(interest.pickup, '')
    assert.equal(interest.purpose, '주차')
    assert.doesNotMatch(JSON.stringify(interest), /판교역|백현동/)
    await signIn.click()
    await applicant.getByText(/지역 알림을 신청하거나/).waitFor()
    await applicant.getByLabel('이메일', {exact:true}).fill('applicant@example.invalid')
    await applicant.getByLabel('비밀번호', {exact:true}).fill('fixture-password-long')
    await applicant.getByRole('button', {name:'로그인',exact:true}).click()
    await applicant.waitForURL(origin + target)
    await applicant.getByText(/검색 조건을 가져왔습니다/).waitFor()
    const district = applicant.getByLabel('시·군·구', {exact:true})
    assert.equal(await district.inputValue(), '성남시 분당구')
    assert.equal(await applicant.getByRole('combobox',{name:'시·도',exact:true}).inputValue(), '경기')
    assert.equal(await applicant.getByLabel('연수 목적').inputValue(), '주차')
    const apply = applicant.getByRole('button', {name:'지역 알림 신청',exact:true})
    assert.equal(await apply.isDisabled(), true)
    assert.equal(application.calls.some(x => x.name === 'set_lesson_interest'), false)
    await district.fill('성남시 분당구 백현동')
    await applicant.getByText(/시·군·구 이름만/).waitFor()
    await district.fill('성남시 분당구')
    await applicant.getByLabel('희망 시간대').selectOption('weekday_pm')
    await applicant.getByRole('checkbox', {name:/일정 안내와 지역별/}).check()
    await apply.click()
    await applicant.waitForURL(origin + '/updates')
    await applicant.getByText(/희망 조건을 저장했습니다/).waitFor()
    await applicant.getByRole('button',{name:'사전 신청 해제'}).waitFor()
    assert.deepEqual(application.interest, {region:'경기 성남시 분당구',topic:'주차',period:'weekday_pm'})
    await applicant.reload()
    await applicant.getByRole('button',{name:'사전 신청 해제'}).waitFor()
    assert.equal(await district.inputValue(),'성남시 분당구')
    assert.equal(await applicant.getByLabel('희망 시간대').inputValue(), 'weekday_pm')
    assert.equal(await applicant.getByRole('checkbox', {name:/일정 안내와 지역별/}).isChecked(),false)
    await applicant.screenshot({path:'test-results/interest-mobile.png',fullPage:true})
    console.log('PASS district-only interest through login, no street or auto-consent, saved preferences after reload')
    guestState.slots = [
      { instructor_id: instructor.id, lesson_date: '2030-06-15', start_time: '09:00' },
      { instructor_id: instructor.id, lesson_date: '2030-06-16', start_time: '10:00' },
      { instructor_id: instructor.id, lesson_date: '2030-06-17', start_time: '11:00' },
      { instructor_id: instructor.id, lesson_date: '2030-06-17', start_time: '16:00' },
    ]
    await guest.goto(origin + '/instructors/' + instructor.id)
    await guest.getByText('연결된 제휴 학원 정보가 없습니다.', { exact: false }).waitFor()
    assert.equal(await guest.getByRole('link', { name: '이 교관에게 예약 요청' }).count(), 0)
    await guest.goto(origin + '/book?instructor=' + instructor.id)
    await guest.getByText('연결된 제휴 학원 정보가 없습니다.', { exact: false }).waitFor()
    assert.equal(await guest.getByRole('button', { name: '예약 요청하기', exact: true }).isDisabled(), true)
    console.log('PASS unlinked provider cannot book by direct URL or detail page')
    guestState.academy = { name: '예시 학원', status: 'active', refund_policy: '가상 학원 환불 규정' }
    guestState.academyId = 'test-partner'
    await guest.goto(origin)
    await guest.locator('.instructorCard').filter({ hasText: '10:00' }).waitFor()
    assert.match(await guest.locator('.instructorCard').innerText(), /90,000원/)
    const find = guest.getByRole('button', { name: '교관 찾기', exact: true })
    for (const width of [320, 390, 768, 1366]) {
      await guest.setViewportSize({ width, height: 844 })
      const metrics = await find.evaluate(button => ({
        width: document.documentElement.scrollWidth, height: button.offsetHeight,
        bg: getComputedStyle(button).backgroundColor, text: getComputedStyle(button).color,
      }))
      assert.ok(metrics.width <= width, 'homepage must fit ' + width)
      assert.ok(metrics.height >= 44)
      assert.notEqual(metrics.bg, 'rgba(0, 0, 0, 0)', 'search button must have a visible background')
      assert.notEqual(metrics.bg, metrics.text)
    }
    await checkHeroImage(guest)
    await guest.setViewportSize({ width: 390, height: 844 })
    await guest.getByLabel('연수 지역', { exact: true }).fill('강남역')
    await guest.getByRole('link', { name: '주차', exact: true }).click()
    await guest.locator('.yataMapSelected').getByText(/강남대로/).waitFor()
    assert.ok(!decodeURIComponent(guest.url()).includes('강남역'))
    assert.equal(await guest.getByLabel('연수 목적').inputValue(), '주차')
    await guest.getByLabel('연수 지역 검색').fill('판교역')
    assert.equal(await guest.locator('.yataMapCard').count(), 0, 'edits must hide stale pickup links')
    assert.equal(await guest.locator('.yataMapSelected').count(), 0)
    console.log('PASS visible homepage action at four widths, earliest future price card, private region shortcuts and stale result removal')

    await guest.getByRole('button', { name: '강남구', exact: true }).click()
    const dayFilter = guest.getByLabel('연수 날짜 필터')
    await dayFilter.selectOption('2030-06-17')
    await guest.locator('.yataMapCard').filter({ hasText: '11:00' }).click()
    await guest.getByRole('button', { name: '16:00', exact: true }).click()
    const bookingLink = guest.getByRole('link', { name: '이 교관에게 예약 요청' })
    await bookingLink.click()
    await guest.getByText(/시간당 50분씩 총 100분/).first().waitFor()
    await guest.getByText(/입력한 장소는 희망 지점/).first().waitFor()
    assert.equal(await guest.getByLabel('가능 날짜').inputValue(), '2030-06-17')
    assert.equal(await guest.getByLabel('가능 시간').inputValue(), '16:00')
    assert.equal(await guest.getByLabel('시작 장소', { exact: true }).inputValue(), '서울 강남구')
    assert.ok(!decodeURIComponent(guest.url()).includes('강남구'))
    await guest.getByRole('link', { name: /교관 상세로 돌아가기/ }).click()
    await guest.getByRole('button', { name: '16:00', pressed: true }).waitFor()
    await guest.getByRole('link', { name: '검색 결과로' }).click()
    await guest.locator('.yataMapCard').waitFor()
    assert.equal(await dayFilter.inputValue(), '2030-06-17')
    guestState.slots = guestState.slots.filter(slot => slot.lesson_date !== '2030-06-17')
    await guest.locator('.yataMapCard').click()
    await guest.getByText('선택했던 일정이 마감되었습니다.', { exact: false }).waitFor()
    assert.equal(await bookingLink.count(), 0)
    await guest.getByLabel('연수 날짜', { exact: true }).selectOption('2030-06-16')
    await bookingLink.waitFor()
    console.log('PASS filtered day and time reach booking, survive return, and require reselection after closure')

    // A matching topic can be outside the three normally displayed on the map.
    guestState.instructor.specialties = ['장롱면허', '도심주행', '고속도로', '평행주차']
    await guest.goto(origin + '/map?purpose=' + encodeURIComponent('주차'))
    const topicCard = guest.locator('.yataMapCard')
    await topicCard.getByText(/^평행주차 · 장롱면허/).waitFor()
    await topicCard.click()
    await bookingLink.click()
    const topic = guest.getByLabel('교육 목적', { exact: true })
    assert.equal(await topic.inputValue(), '평행주차')
    const requestedTopic = origin + '/book?instructor=' + instructor.id + '&purpose=' + encodeURIComponent('주차')
    guestState.instructor.specialties = ['도심주행', '평행주차', '후진주차']
    await guest.goto(requestedTopic)
    assert.equal(await topic.inputValue(), '')
    assert.equal(await guest.getByRole('button', { name: '예약 요청하기' }).isDisabled(), true)
    await topic.selectOption('후진주차')
    assert.equal(await topic.inputValue(), '후진주차')
    guestState.instructor.specialties = ['도심주행', '주차', '평행주차']
    await guest.reload()
    assert.equal(await topic.inputValue(), '주차')
    guestState.instructor.specialties = ['도심주행']
    await guest.reload()
    assert.equal(await topic.inputValue(), '')
    guestState.instructor.specialties = instructor.specialties
    console.log('PASS selected lesson first, exact and unique matches, explicit choice after ambiguous or withdrawn offerings')

    const previousSlots = guestState.slots
    guestState.slots = [...previousSlots, ...['11:00','16:00'].map(start_time=>({instructor_id:instructor.id,lesson_date:'2030-06-17',start_time}))]
    for (const [width,selector,destination] of [[390,'header .mobileLogin','/login'],[390,'.bottomNav a:last-child','/login'],[1366,'header .primarySmall','/signup']]) {
      await guest.setViewportSize({width,height:844})
      await guest.goto(origin + '/book?instructor=' + instructor.id)
      await guest.getByLabel('가능 날짜',{exact:true}).selectOption('2030-06-17')
      const chosenTime = destination === '/login' ? '16:00' : ''
      if (chosenTime) await guest.getByLabel('가능 시간',{exact:true}).selectOption(chosenTime)
      await guest.getByLabel('시작 장소',{exact:true}).fill('PRIVATE-MEETING-POINT')
      await guest.locator(selector).click()
      await guest.waitForURL(url=>url.pathname===destination)
      const target = new URL(new URL(guest.url()).searchParams.get('next'),origin)
      assert.equal(target.pathname,'/book')
      assert.equal(target.searchParams.get('instructor'),instructor.id)
      assert.equal(target.searchParams.get('date'),'2030-06-17')
      assert.equal(target.searchParams.get('time'),chosenTime)
      assert.match(target.searchParams.get('draft'),/^[a-f0-9]{32}$/)
      assert.ok(!guest.url().includes('PRIVATE'))
      await guest.goto(target.href)
      assert.equal(await guest.getByLabel('시작 장소',{exact:true}).inputValue(),'PRIVATE-MEETING-POINT')
      assert.equal(await guest.getByLabel('가능 시간',{exact:true}).inputValue(),chosenTime)
    }
    await guest.setViewportSize({width:390,height:844})
    guestState.slots = previousSlots
    console.log('PASS guest booking survives header login, mobile MY and signup without exposing the pickup')

    const second = { ...instructor, id: '55555555-5555-4555-8555-555555555551', base_price_2h: 70000, name: '추가 교관' }
    guestState.directory = [guestState.instructor, second]
    await guest.goto(origin + '/instructors')
    await guest.locator('.instructorCard').filter({ hasText: '10:00' }).waitFor()
    await guest.getByLabel('교관 정렬').selectOption('price')
    assert.match(await guest.locator('.instructorCard').first().innerText(), /70,000원/)
    await guest.getByLabel('교관 정렬').selectOption('schedule')
    assert.match(await guest.locator('.instructorCard').first().innerText(), /90,000원/)
    const readCount=()=>guestState.calls.filter(c=>c.name==='get_booking_academy').length
    const readsBeforeComparison=readCount()
    const firstPick=guest.getByRole('button',{name:instructor.name+' 비교 선택',exact:true})
    const secondPick=guest.getByRole('button',{name:second.name+' 비교 선택',exact:true})
    const openComparison=guest.getByRole('button',{name:'비교표 열기'})
    await firstPick.click()
    assert.equal(await openComparison.isDisabled(),true)
    await secondPick.click()
    assert.equal(readCount(),readsBeforeComparison)
    const scheduledOnly=guest.getByLabel('공개 일정 있는 교관만')
    await scheduledOnly.check()
    assert.equal(await guest.locator('.instructorCard').count(),1)
    await openComparison.click()
    const compare=guest.getByRole('dialog',{name:'교관 2명 비교'})
    await compare.getByText('예시 학원',{exact:true}).first().waitFor()
    assert.equal(readCount()-readsBeforeComparison,2)
    assert.match(await compare.innerText(),/90,000원/)
    assert.match(await compare.innerText(),/70,000원/)
    assert.match(await compare.innerText(),/공개 일정 없음/)
    await compare.getByText('규정 보기',{exact:true}).first().click()
    await compare.getByText('가상 학원 환불 규정',{exact:true}).first().waitFor()
    for (const width of [320,390,1366]) {
      await guest.setViewportSize({width,height:844})
      assert.equal(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'comparison width '+width)
      assert.equal(await compare.evaluate(node=>node.scrollWidth<=node.clientWidth+1),true,'dialog fits '+width)
      if (width!==320) await guest.screenshot({path:'test-results/compare-'+width+'.png'})
    }
    await guest.setViewportSize({width:390,height:844})
    guestState.fail='get_booking_academy'
    await compare.getByRole('button',{name:'일정·학원 다시 확인'}).click()
    await compare.getByRole('alert').waitFor()
    assert.equal(await compare.getByText('예시 학원',{exact:true}).count(),0)
    guestState.fail=''
    await compare.getByRole('button',{name:'일정·학원 다시 확인'}).click()
    await compare.getByText('예시 학원',{exact:true}).first().waitFor()
    await guest.keyboard.press('Escape')
    await compare.waitFor({state:'detached'})
    await guest.reload()
    await firstPick.waitFor()
    assert.equal(await firstPick.getAttribute('aria-pressed'),'true')
    assert.equal(await secondPick.getAttribute('aria-pressed'),'true')
    const third={...second,id:'55555555-5555-4555-8555-555555555553',name:'세번째'}
    const fourth={...second,id:'55555555-5555-4555-8555-555555555554',name:'네번째'}
    guestState.directory=[guestState.instructor,second,third,fourth]
    await guest.reload()
    await guest.getByRole('button',{name:'세번째 비교 선택'}).click()
    assert.equal(await guest.getByRole('button',{name:'네번째 비교 선택'}).isDisabled(),true)
    await openComparison.click()
    await guest.getByRole('dialog',{name:'교관 3명 비교'}).getByText('예시 학원',{exact:true}).first().waitFor()
    await guest.getByRole('button',{name:'비교표 닫기'}).click()
    guestState.directory=[guestState.instructor,fourth]
    await guest.reload()
    await firstPick.waitFor()
    assert.equal(await openComparison.isDisabled(),true)
    assert.equal(await secondPick.count(),0)
    await firstPick.click()
    assert.equal(await guest.evaluate(()=>sessionStorage.getItem('yata:compare:v1')),null)
    console.log('PASS comparison selection cap, fresh academy and schedule, keyboard, compact screens and withdrawn profiles')
    guestState.directory = null
    guestState.fail = 'bookable_lesson_times'
    await guest.goto(origin)
    await guest.locator('.instructorCard').getByText('상세에서 일정 다시 확인', { exact: false }).waitFor()
    assert.match(await guest.locator('.instructorCard').innerText(), /90,000원/)
    await guest.goto(origin+'/instructors')
    const retryDirectory = guest.getByRole('button',{name:'다시 확인',exact:true})
    await retryDirectory.waitFor()
    await guest.getByLabel('교관 검색어').fill('강남구')
    const beforeScheduleRetry = guestState.calls.length
    guestState.fail = ''
    await retryDirectory.click()
    await guest.locator('.instructorCard').getByText(/가장 빠른 일정/).waitFor()
    assert.equal(await guest.getByLabel('교관 검색어').inputValue(),'강남구')
    assert.equal(guestState.calls.slice(beforeScheduleRetry).filter(c=>c.name==='instructors').length,0)
    guestState.fail = 'bookable_lesson_times'
    console.log('PASS schedule-only retry in the directory keeps search and avoids new profile calls')
    await guest.goto(origin + '/map?date=2030-06-17&available=1')
    await guest.getByRole('alert').filter({hasText:'공개 일정을 불러오지 못했습니다.'}).waitFor()
    assert.equal(await guest.getByText(/공개된 일정이 없습니다/).count(),0)
    assert.equal(await guest.locator('.yataMapCard').count(),0)
    await guest.getByRole('button',{name:'일정 필터 해제'}).click()
    await guest.locator('.yataMapCard').getByText('일정 확인 필요').waitFor()
    assert.match(await guest.locator('.yataMapCard').innerText(),/90,000원/)
    await guest.locator('.yataMapCard').click()
    await guest.getByRole('heading',{name:'테스트 교관 교관'}).waitFor()
    await guest.getByRole('complementary',{name:'연수 일정 선택'}).getByRole('alert')
      .filter({hasText:'공개 일정을 불러오지 못했습니다.'}).waitFor()
    assert.equal(await bookingLink.count(),0)
    const callsAtRetry = guestState.calls.length
    guestState.fail = ''
    guestState.slots = [{ instructor_id: instructor.id, lesson_date:'2030-06-17', start_time:'11:00' }]
    await guest.getByRole('button',{name:'일정 다시 확인'}).click()
    await guest.getByRole('button',{name:'11:00',pressed:true}).waitFor()
    await bookingLink.waitFor()
    assert.equal(guestState.calls.slice(callsAtRetry).filter(x=>x.name==='instructors').length,0)
    console.log('PASS unavailable schedules keep profiles, block booking and retry the schedule independently')
    guestState.slots = []
    console.log('PASS directory price and schedule sorting and profile visibility during schedule errors')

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
    const retention = guest.getByText(/계정과 개인 연수 기록은 탈퇴까지/)
    await retention.waitFor()
    assert.match(await retention.innerText(), /예약·문의 정보는 처리 목적을 달성하면 파기합니다/)
    assert.match(await retention.innerText(), /법령상 보존 대상은 정해진 기간만 별도로 보관합니다/)
    await guest.getByRole('checkbox',{name:/이용약관/}).check()
    assert.equal(await guest.getByRole('button',{name:'소비자로 가입하기'}).isDisabled(),true)
    await guest.getByRole('checkbox',{name:/개인정보처리방침/}).check()
    await guest.getByRole('button', { name: '소비자로 가입하기' }).click()
    await guest.getByRole('status').filter({ hasText: '발송 한도' }).waitFor()
    guestState.signupLimit = false
    await guest.getByRole('button', { name: '소비자로 가입하기' }).click()
    await guest.getByRole('status').filter({ hasText: '회원가입이 완료' }).waitFor()
    const signup = guestState.calls.filter(c => c.name === 'signup').at(-1)
    const cleanNext = '/book?instructor=' + instructor.id + '&location=required'
    assert.equal(signup.payload.data.terms_accepted,'2026-12-17')
    assert.equal(signup.payload.data.privacy_read,'2026-12-17.2')
    assert.equal(signup.payload.data.post_auth_next, cleanNext)
    assert.ok(!JSON.stringify(signup.payload).includes('pickup'))
    assert.equal(await guest.locator('main').getByRole('link', { name: '로그인', exact: true }).getAttribute('href'), '/login?next=' + encodeURIComponent(cleanNext))
    await guest.goto(origin + '/auth/callback?code=invalid-code&next=' + encodeURIComponent(next))
    await guest.getByRole('heading', { name: '인증 확인이 필요합니다' }).waitFor()
    assert.equal(await guest.locator('main a').getAttribute('href'), '/login?next=' + encodeURIComponent(cleanNext))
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
    await guest.setViewportSize({width:320,height:844})
    assert.equal(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    await guest.getByLabel('이름', { exact: true }).press('Enter')
    await guest.getByText('프로필이 저장되었습니다.', { exact: true }).waitFor()
    await guest.setViewportSize({width:390,height:844})
    await guest.reload()
    await guest.getByRole('heading', { name: '수정한 사용자' }).waitFor()
    await guest.goto(origin + '/admin/instructors')
    await guest.getByRole('alert').getByText('관리자 권한이 필요합니다.').waitFor()
    assert.equal(await guest.getByText('등록된 교관이 없습니다.', { exact: true }).count(), 0)
    await guest.goto(origin+'/admin/overview')
    await guest.getByText('운영 관리자만 확인할 수 있습니다.').waitFor()
    await guest.goto(origin+'/updates')
    await guest.getByText(/확인 필요 · 차량 임시 확보/).waitFor()
    await guest.getByLabel('시·군·구',{exact:true}).fill('성남시 분당구')
    const interestButton=guest.getByRole('button',{name:'지역 알림 신청',exact:true})
    assert.equal(await interestButton.isDisabled(),true)
    await guest.getByRole('checkbox',{name:/일정 안내와 지역별/}).check()
    await guest.getByLabel('희망 시간대').selectOption('weekend')
    await interestButton.click()
    await guest.getByRole('link',{name:/교관 일정 보기/}).waitFor()
    assert.equal(guestState.interest.region,'경기 성남시 분당구')
    await guest.reload()
    await guest.getByRole('button',{name:'사전 신청 해제'}).click()
    await interestButton.waitFor()
    await guest.getByLabel('요청 유형').selectOption('closure')
    await guest.getByRole('button',{name:'검토 요청하기'}).click()
    await guest.getByText(/회원 탈퇴 · 접수 완료/).waitFor()
    assert.equal(guestState.interest,null)
    assert.equal(guestState.privacy.request_kind,'closure')
    console.log('PASS late request stays open, voluntary regional interest, matching, opt-out, privacy review and non-admin denial')
    // Cold navigation with an existing session must hydrate cleanly, even when
    // the SDK emits INITIAL_SESSION before both navigation menus have mounted.
    for (let round = 0; round < 3; round++) {
      await guest.goto(origin + '/auth/callback?next=' + encodeURIComponent('/profile'))
      await guest.waitForURL('**/profile')
      await guest.getByRole('heading', { name: '수정한 사용자' }).waitFor()
      await guest.goto(origin + '/reset-password')
      await guest.getByLabel('새 비밀번호', { exact: true }).waitFor()
      await guest.locator('header .logoutBtn').waitFor({ state: 'attached' })
      assert.deepEqual(errors, [])
    }
    console.log('PASS three signed-in callback and password reset hydration cycles')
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

    const { page: signingOut, state: signOutState } = await session()
    for (const source of ['main','header']) {
      await login(signingOut, '/profile')
      await signingOut.getByRole('heading', {name:'내 프로필'}).waitFor()
      await signingOut.locator('header .logoutBtn').waitFor()
      const navigations = []
      const track = req => { if (req.isNavigationRequest()) navigations.push(new URL(req.url()).pathname) }
      signingOut.on('request', track)
      await signingOut.locator(source).getByRole('button',{name:'로그아웃',exact:true}).click()
      await signingOut.waitForURL(origin + '/')
      await signingOut.locator('header .mobileLogin').waitFor({state:'attached'})
      signingOut.off('request',track)
      assert.deepEqual(navigations, ['/'])
    }
    assert.equal(signOutState.calls.filter(c=>c.name==='logout').length,2)
    await signingOut.context().close()
    console.log('PASS sign-out from profile and header returns home exactly once')

    const { page: teacher, state: teacherState } = await session('instructor')
    teacherState.hasInstructor = false
    await login(teacher, teachingProfile)
    await teacher.waitForURL('**/instructor/register')
    await teacher.getByText(/계정 유형이 교관으로 변경되어 새 수업을 수강생으로 예약할 수 없습니다/).waitFor()
    await teacher.getByRole('button', { name: '교관 등록하기' }).click()
    await teacher.getByText('교관 이름을 입력해주세요.', { exact: true }).waitFor()
    assert.equal(await teacher.getByLabel('이름',{exact:true}).evaluate(input=>input===document.activeElement && input.getAttribute('aria-invalid')==='true'),true)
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
    await teacher.goto(origin + '/instructor/register')
    await teacher.getByRole('heading',{name:'이미 교관으로 등록되어 있습니다'}).waitFor()
    await checkPrimaryLink(teacher.getByRole('link',{name:'교관센터로 이동'}))
    assert.equal(await teacher.locator('main form').count(),0)
    await teacher.goto(origin + '/auth/callback?next=' + encodeURIComponent(teachingProfile))
    await teacher.waitForURL('**' + teachingProfile)
    await teacher.goto(origin + '/book?instructor=' + instructor.id)
    await teacher.getByRole('heading',{name:'교관 계정으로 로그인했습니다'}).waitFor()
    await checkPrimaryLink(teacher.getByRole('link',{name:'수강 예약 확인'}))
    assert.equal(await teacher.getByRole('button',{name:'예약 요청하기'}).count(),0)
    await teacher.getByRole('link',{name:'교관센터',exact:true}).and(teacher.locator('main a')).click()
    await teacher.waitForURL('**/dashboard/instructor')
    console.log('PASS instructor signup, return to editing, duplicate registration advice and learner-only booking')
    const readiness = teacher.getByRole('region', { name: '연수 예약 준비' })
    await readiness.getByText('앞으로 등록된 연수 시간이 없습니다.').waitFor()
    assert.equal(await readiness.getByRole('link', { name: '수업 시간 등록하기' }).getAttribute('href'), '#instructor-availability')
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
    await readiness.waitFor({ state: 'hidden' })
    teacherState.instructor.insurance_verified = false
    await teacher.getByRole('button', { name: '예약 상태 새로고침' }).click()
    await readiness.getByText('확인이 필요한 항목은 보험 확인입니다.', { exact: false }).waitFor()
    teacherState.instructor.insurance_verified = true
    await teacher.getByRole('button', { name: '시간 닫기' }).click()
    await teacher.getByText('아직 등록한 시간이 없습니다.', { exact: true }).waitFor()
    await readiness.getByText('앞으로 등록된 연수 시간이 없습니다.').waitFor()
    console.log('PASS instructor guidance distinguishes missing schedules from eligibility checks')
    await teacher.goto(origin + '/auth/callback')
    await teacher.waitForURL('**/dashboard/instructor')
    console.log('PASS instructor registration validation/retry, past and overlapping slots, slot open/close and instructor callback')
    teacherState.additionalAdmin = true
    await teacher.goto(origin + '/updates')
    const mobile = teacher.locator('.bottomNav')
    await mobile.getByRole('link', { name:'관리자' }).waitFor()
    await mobile.getByRole('link', { name:'교관센터' }).waitFor()
    assert.equal(await teacher.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    const lessonsLink = teacher.getByRole('link', { name: '담당 수업 관리' })
    assert.equal(await lessonsLink.getAttribute('href'), '/dashboard/instructor#instructor-bookings')
    await teacher.getByRole('link', { name:'수강생으로 예약한 수업', exact:true }).click()
    await teacher.getByRole('heading',{name:'내 수업',exact:true}).waitFor()
    await lessonsLink.waitFor()
    await mobile.getByRole('link',{name:'수강기록'}).click()
    await teacher.getByRole('heading',{name:'내 연수 기록',exact:true}).waitFor()
    await lessonsLink.click()
    await teacher.locator('#instructor-bookings').waitFor()
    console.log('PASS registration warning, separate teaching and learning histories and both mobile roles')
    console.log('PASS coach can still open prior learner bookings and records')

    const { page: admin, state: adminState } = await session('admin')
    await login(admin)
    await admin.waitForURL('**/admin/bookings')
    // Admin access is independent of the learner profile. Both destinations
    // must stay available even when the desktop header is hidden.
    assert.equal(adminState.profile.role, 'learner')
    const dualMenu = admin.getByRole('navigation', { name: '모바일 메뉴' })
    const myBookings = dualMenu.getByRole('link', { name: '예약', exact: true })
    const adminBookings = dualMenu.getByRole('link', { name: '관리자', exact: true })
    await adminBookings.waitFor()
    assert.equal(await adminBookings.getAttribute('aria-current'), 'page')
    assert.equal(await myBookings.getAttribute('href'), '/bookings')
    await myBookings.click()
    await admin.waitForURL('**/bookings')
    await admin.getByRole('heading', { name: '내 수업', exact: true }).waitFor()
    await admin.reload()
    await adminBookings.waitFor()
    assert.equal(await myBookings.getAttribute('aria-current'), 'page')
    assert.equal(await adminBookings.getAttribute('aria-current'), null)
    for (const width of [320, 390, 744]) {
      await admin.setViewportSize({ width, height: 844 })
      assert.equal(await dualMenu.locator('a').evaluateAll(links => links.every(link =>
        link.clientWidth >= 44 && link.clientHeight >= 44 && link.scrollWidth <= link.clientWidth + 1 &&
        link.getBoundingClientRect().right <= window.innerWidth + 1
      )), true, 'learner and administrator mobile links at ' + width)
    }
    await admin.setViewportSize({ width: 390, height: 844 })
    await adminBookings.click()
    await admin.waitForURL('**/admin/bookings')
    console.log('PASS mobile learner reservations remain directly accessible alongside administrator tools')
    await admin.goto(origin+'/admin/overview')
    await admin.getByText('88,000원',{exact:true}).waitFor()
    await admin.getByText('경기 성남시',{exact:true}).waitFor()
    await admin.getByRole('button',{name:'검토 시작'}).click()
    await admin.getByRole('button',{name:'처리 완료 기록'}).waitFor()
    assert.equal(adminState.reviewed,true)
    console.log('PASS operator dashboard, demand totals, privacy review without account deletion')
    adminState.fail = 'admin_list_instructors'
    await admin.goto(origin + '/admin/instructors')
    await admin.getByRole('alert').filter({ hasText: '불러오지 못했습니다' }).waitFor()
    assert.equal(await admin.getByText('등록된 교관이 없습니다.', { exact: true }).count(), 0)
    adminState.fail = ''
    await admin.getByRole('button', { name: '목록 새로고침' }).click()
    const checkTimes = admin.getByRole('button', { name: '공개 일정 확인', exact: true })
    await checkTimes.waitFor()
    assert.equal(adminState.calls.filter(c => c.name === 'bookable_lesson_times').length, 0)
    await checkTimes.click()
    await admin.getByText('예약 가능 0명 · 공개 일정 없음 1명', { exact: false }).waitFor()
    adminState.slots = [{ instructor_id: instructor.id, lesson_date: '2030-06-17', start_time: '15:00' }]
    await checkTimes.click()
    await admin.getByText('향후 공개 일정 1개', { exact: true }).waitFor()
    adminState.fail = 'bookable_lesson_times'
    await checkTimes.click()
    await admin.getByText('공개 일정을 확인하지 못했습니다.', { exact: false }).waitFor()
    assert.equal(await admin.locator('.scheduleCount').count(), 0)
    adminState.fail = ''
    console.log('PASS on-demand admin schedule counts and failure state')
    await admin.getByRole('button', { name: '비공개로 전환' }).click()
    await admin.getByText('학원·요금 확인 필요', { exact: true }).waitFor()
    await admin.getByRole('region', { name: '첫 교관 공개 안내' }).waitFor()
    assert.equal(adminState.instructor.insurance_verified, true)
    assert.equal(adminState.instructor.active, false)
    assert.equal(adminState.calls.filter(c => c.name === 'admin_review_instructor').at(-1).payload.verified_insurance, null)
    await admin.getByRole('button', { name: '보험 확인 취소' }).click()
    await admin.getByText('검토 필요', { exact: true }).waitFor()
    assert.equal(adminState.instructor.active, false)
    await admin.getByRole('button', { name: '보험 확인 완료' }).click()
    await admin.getByText('학원·요금 확인 필요', { exact: true }).waitFor()
    await admin.getByRole('button', { name: '확인 후 공개' }).click()
    await admin.getByText('공개 중', { exact: true }).waitFor()
    await admin.goto(origin + '/auth/callback')
    await admin.waitForURL('**/admin/bookings')
    console.log('PASS admin load failure/recovery, approval states, preserving active status and admin callback')
    adminState.notInstalled=true
    await admin.goto(origin + '/admin/academies')
    const center = admin.getByRole('region',{name:'학원 센터 연결 확인'})
    await center.getByText('YATA 운영 프로젝트를 확인할 수 없어 적용 안내를 숨겼습니다.').waitFor()
    assert.equal(await center.locator('a').count(),0)
    adminState.notInstalled=false
    adminState.fail='dispatch_schools'
    await center.getByRole('button',{name:'연결 다시 확인'}).click()
    await center.getByText('연결 상태를 확인하지 못했습니다.',{exact:false}).waitFor()
    assert.equal(await center.locator('a').count(),0)
    adminState.fail=''
    await center.getByRole('button',{name:'연결 다시 확인'}).click()
    await center.getByText('학원 목록 연결 정상',{exact:false}).waitFor()
    assert.equal(await center.getByRole('link',{name:/예약표 열기/}).getAttribute('href'),'/academy')
    assert.equal(await center.locator('a[href*="supabase.com"]').count(),0)
    assert.equal(adminState.calls.filter(x=>x.name?.startsWith('dispatch_') && x.name!=='dispatch_schools').length,0)
    console.log('PASS admin readiness recovers without writes and blocks setup on the wrong project')
    const academySave = admin.getByRole('button',{name:'학원 저장',exact:true})
    assert.equal(await academySave.isDisabled(),true)
    await admin.getByLabel('학원명', { exact: true }).fill('테스트 제휴 학원')
    assert.equal(await academySave.isEnabled(),true,'a draft can be saved with a name')
    await admin.getByLabel('운영 상태',{exact:true}).selectOption('active')
    assert.equal(await academySave.isDisabled(),true,'incomplete operation must not submit')
    await admin.getByRole('button',{name:'학원 주소',exact:true}).click()
    assert.equal(await admin.getByLabel('학원 주소',{exact:true}).evaluate(e=>e===document.activeElement),true)
    await admin.getByLabel('운영 메모 · 관리자만 확인').fill('운영자 전용 예시')
    await admin.getByLabel('운영 담당자 이메일').fill('staff@example.invalid')
    await admin.getByLabel('학원 주소', { exact: true }).fill('서울 강남구')
    await admin.getByLabel('고객용 전화번호', { exact: true }).fill('02-000-0000')
    await admin.getByLabel('사업자등록번호', { exact: true }).fill('000-00-00000')
    await admin.getByLabel('MOU 체결일', { exact: true }).fill('2030-06-01')
    const refundExample = '테스트 학원 취소 안내입니다.'
    await admin.getByLabel('고객에게 보여줄 취소·환불 안내').fill(refundExample)
    await admin.getByLabel('학원 등록·교육 제공 자격 자료 확인').check()
    await admin.getByLabel('해당 연수의 차량·보험 적용 자료 확인').check()
    await admin.getByLabel('운영 상태', { exact: true }).selectOption('active')
    await admin.getByLabel('계약 종료일 · 선택').fill('2030-06-14')
    assert.equal(await academySave.isDisabled(),true)
    await admin.getByLabel('계약 종료일 · 선택').fill('2030-06-17')
    await admin.getByText('수강생에게 보이는 학원 정보 미리보기',{exact:true}).click()
    const previewText=await admin.getByRole('group',{name:'수강생 공개 항목'}).innerText()
    assert.match(previewText,/테스트 제휴 학원/)
    assert.ok(previewText.includes(refundExample),'preview matches the public policy entered in the form')
    assert.doesNotMatch(previewText,/운영자 전용 예시|staff@example|000-00-00000/)
    assert.equal(await academySave.isEnabled(),true)
    await academySave.click()
    await admin.getByRole('link',{name:'소속 교관 연결',exact:true}).waitFor()
    await admin.getByText('제휴 학원을 저장했습니다.', { exact: true }).waitFor()
    await admin.getByLabel(instructor.name + ' 소속 학원', { exact: true }).selectOption(adminState.academy.id)
    await admin.getByRole('button', { name: '연결 저장', exact: true }).click()
    await admin.getByText('교관의 학원 연결을 저장했습니다.', { exact: true }).waitFor()
    const rateField=admin.getByLabel(instructor.name+' 2시간 요금 (원)',{exact:true})
    const rateSave=admin.getByRole('button',{name:'요금 저장',exact:true})
    await rateField.fill('0')
    assert.equal(await rateSave.isDisabled(),true)
    await rateField.fill('97000')
    await rateSave.click()
    await admin.getByText('기본 2시간 · 97,000원',{exact:true}).waitFor()
    assert.equal(adminState.instructor.base_price_2h,97000)
    assert.equal(await admin.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    console.log('PASS operator can set the linked instructor price and zero is blocked')
    const inspectLesson=admin.getByRole('button',{name:'테스트 제휴 학원 첫 수업 점검'})
    await inspectLesson.waitFor()
    await center.getByText('학원 목록 연결 정상',{exact:false}).waitFor()
    const priorVisibility=adminState.instructor.active
    adminState.instructor.active=false
    const beforeInspect=adminState.calls.length
    await inspectLesson.click()
    await admin.getByText('공개 교관 0명',{exact:false}).waitFor()
    adminState.instructor.active=true
    adminState.slots=[{instructor_id:instructor.id,lesson_date:'2030-06-18',start_time:'15:00'}]
    await inspectLesson.click()
    await admin.getByText('공개 교관 1명',{exact:false}).waitFor()
    await admin.getByText('계약 기간 안에 공개한 미래 일정이 없습니다.',{exact:false}).waitFor()
    adminState.slots.push({instructor_id:instructor.id,lesson_date:'2030-06-17',start_time:'15:00'})
    adminState.regions=[]
    await inspectLesson.click()
    const openPreview=admin.getByRole('link',{name:'수강생 화면 확인 →'})
    await openPreview.waitFor()
    await admin.getByText(/활동지역 미등록 1명/).waitFor()
    adminState.regions=null
    await inspectLesson.click()
    await admin.getByText('공개 교관 모두 활동지역이 등록되어 있습니다.').waitFor()
    assert.match(await openPreview.getAttribute('href'),/date=2030-06-17&time=15%3A00/)
    await admin.getByText('계약 기간 내 공개 일정 1건',{exact:false}).waitFor()
    await admin.screenshot({path:'test-results/first-lesson-ready.png',fullPage:true})
    adminState.fail = 'bookable_lesson_times'
    await inspectLesson.click()
    await admin.getByText('공개 정보나 일정을 불러오지 못했습니다.',{exact:false}).waitFor()
    assert.equal(await openPreview.count(),0)
    assert.equal(adminState.calls.slice(beforeInspect).filter(x=>x.method!=='GET').length,0)
    adminState.fail=''
    adminState.instructor.active=priorVisibility
    console.log('PASS activation checklist, confidential-field exclusion, public schedule at expiry and read-only readiness checks')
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
    await guest.goto(origin + '/instructors/' + instructor.id)
    await guest.getByText('제휴 학원이 현재 예약 준비 중이거나 운영 중지 상태입니다.', { exact: false }).waitFor()
    assert.equal(await guest.getByRole('link', { name: '이 교관에게 예약 요청' }).count(), 0)
    await guest.goto(origin + '/book?instructor=' + instructor.id)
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
    assert.equal(await guest.getByRole('heading',{name:'학원 센터 연결 확인'}).count(),0)
    assert.equal(await guest.locator('a[href*="supabase.com/dashboard/"]').count(),0)
    console.log('PASS partner onboarding, instructor assignment, monthly report, reload, provider display, paused/error booking block and admin denial')


    const book = origin + '/book?instructor=' + instructor.id
    const request = guest.getByRole('button', { name: '예약 요청하기', exact: true })
    const time = guest.getByLabel('가능 시간', { exact: true })
    await guest.goto(book + '&date=2030-06-16&time=13%3A00')
    await guest.getByText('선택했던 일정은 더 이상 예약할 수 없습니다.', { exact: false }).waitFor()
    assert.equal(await time.inputValue(), '')
    assert.equal(await request.isDisabled(), true)
    await time.selectOption('10:00')
    await guest.getByRole('region', { name: '수업 제공 학원' }).getByRole('heading').waitFor()
    const sharing = guest.getByRole('checkbox',{name:/예약 정보 제공에 동의/})
    await sharing.check()
    assert.equal(await request.isEnabled(),true)
    await guest.getByPlaceholder('예: 서울 강남구 역삼동').fill('보존할 장소')
    guestState.slots = [{ instructor_id: instructor.id, lesson_date: '2030-06-17', start_time: '15:00' }]
    await guest.getByRole('button', { name: '가능 시간 새로고침' }).click()
    await guest.getByText('선택한 시간은 마감되었습니다.', { exact: false }).waitFor()
    assert.equal(await request.isDisabled(), true)
    assert.equal(await guest.getByLabel('가능 날짜', { exact: true }).inputValue(), '')
    assert.equal(await guest.getByPlaceholder('예: 서울 강남구 역삼동').inputValue(), '보존할 장소')
    await guest.goto(book + '&draft=00000000000000000000000000000000')
    await guest.getByText('시작 장소를 다시 입력해주세요.', { exact: false }).waitFor()
    assert.equal(await request.isDisabled(), true)
    assert.equal(await guest.getByPlaceholder('예: 서울 강남구 역삼동').inputValue(), '')
    await guest.getByLabel('시작 장소', { exact: true }).fill('보존할 장소')
    await sharing.check()
    guestState.changedPrice=103000
    await request.click()
    await guest.getByText('수업 조건이 바뀌어 접수하지 않았습니다.').waitFor()
    assert.equal(await request.isDisabled(),true)
    await guest.getByText(/변경 · .*103,000원/).waitFor()
    await guest.getByText(/현재 환불 기준 · 변경된 환불 기준/).waitFor()
    assert.equal(guestState.calls.filter(c=>c.name==='request_priced_lesson').length,1)
    await guest.getByRole('button',{name:'변경된 조건 확인'}).click()
    await guest.getByRole('region',{name:'수업 제공 학원'}).getByRole('heading').waitFor()
    assert.equal(await guest.getByLabel('시작 장소', {exact:true}).inputValue(),'보존할 장소')
    console.log('PASS changed offer prevents submission and preserves pickup until explicit acknowledgement')
    assert.equal(await sharing.isChecked(),false)
    await sharing.check()
    guestState.conflict = true
    await request.click()
    await guest.getByText('선택한 시간은 마감되었습니다.', { exact: false }).waitFor()
    assert.equal(await request.isDisabled(), true)
    assert.equal(await guest.getByLabel('시작 장소', { exact: true }).inputValue(), '보존할 장소')
    const lastOffer=guestState.calls.filter(c=>c.name==='request_priced_lesson').at(-1).payload
    assert.equal(lastOffer.p_expected_amount,103000)
    assert.equal(lastOffer.p_expected_academy.refund_policy,'변경된 환불 기준')
    guestState.conflict = false
    guestState.fail = 'request_priced_lesson'
    await guest.goto(book)
    await sharing.check()
    await request.click()
    await guest.getByText('접수 결과를 확인하지 못했습니다.', { exact: false }).waitFor()
    assert.equal(await request.isDisabled(), true)
    assert.equal(guestState.calls.filter(c => c.name === 'request_priced_lesson').length, 3)
    console.log('PASS stale time, closed date, retained input, expired draft, paused academy, conflict and uncertain response')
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
    guestState.slots = []
    guestState.mapFailure = true
    await guest.goto(origin + '/map')
    await guest.getByText('지도를 불러오지 못했습니다.', { exact: false }).waitFor()
    await guest.locator('.yataMapCard').waitFor()
    const search = guest.getByRole('button', { name: '지역 검색', exact: true })
    assert.equal(await search.isEnabled(), true)
    await guest.getByLabel('연수 지역 검색').fill('서울 노원구')
    await search.click()
    await guest.getByText('조건에 맞는 등록 교관이 없습니다.', { exact: false }).waitFor()
    assert.equal(await guest.locator('.yataMapCard').count(), 0)
    await guest.getByRole('button', { name: '강남구', exact: true }).click()
    await guest.locator('.yataMapCard').waitFor()
    assert.equal(await guest.locator('.yataMapCanvasWrap').count(), 0)
    await guest.getByLabel('연수 목적', { exact: true }).selectOption('주차')
    const filter = guest.locator('.scheduleFilter input')
    await filter.check()
    await guest.getByText('아직 공개된 연수 일정이 없습니다.', { exact: true }).waitFor()
    assert.equal(await guest.getByText('조건에 맞는 등록 교관이 없습니다.', { exact: false }).count(), 0)
    assert.equal(await guest.locator('.yataMapCard').count(), 0)
    assert.equal(await guest.getByRole('link', { name: '일정 문의', exact: true }).getAttribute('href'), '/support#schedule')
    await guest.getByRole('button', { name: '일정 필터 해제' }).click()
    await guest.locator('.yataMapCard').waitFor()
    assert.equal(await guest.getByLabel('연수 지역 검색').inputValue(), '강남구')
    assert.equal(await guest.getByLabel('연수 목적', { exact: true }).inputValue(), '주차')
    await filter.check()
    guestState.slots = [{ instructor_id: instructor.id, lesson_date: '2030-06-17', start_time: '15:00' }]
    await guest.getByRole('button', { name: '일정 다시 확인' }).click()
    await guest.locator('.yataMapCard').waitFor()
    assert.equal(await filter.isChecked(), true)
    assert.equal(await guest.locator('.scheduleNotice').count(), 0)
    assert.equal(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    console.log('PASS no schedule preserves region, purpose and filter across reload')
    console.log('PASS homepage API failure, list region matching and map SDK failure fallback')
    const {page:desk,state:office}=await session()
    await desk.goto(origin+'/academy')
    await desk.waitForURL('**/login?next=*')
    await desk.getByText('연결된 학원의 예약표와 배차를 확인하려면 로그인해주세요.').waitFor()
    await desk.getByLabel('이메일', {exact:true}).fill('desk@example.invalid')
    await desk.getByLabel('비밀번호', {exact:true}).fill('fixture-password-long')
    await desk.getByRole('button',{name:'로그인',exact:true}).click()
    await desk.waitForURL('**/academy')
    await desk.getByText('연결된 운영 학원이 없습니다.').waitFor()
    assert.equal(office.calls.filter(x=>x.name==='dispatch_week').length,0)
    office.notInstalled=true
    await desk.getByRole('button',{name:'소속 다시 확인'}).click()
    await desk.getByText('학원 센터를 준비하고 있습니다.').waitFor()
    assert.equal(await desk.locator('article').count(),0)
    assert.equal(office.calls.filter(x=>x.name?.startsWith('dispatch_') && x.name!=='dispatch_schools').length,0)
    office.notInstalled=false
    await desk.reload()
    await desk.getByText('연결된 운영 학원이 없습니다.').waitFor()
    console.log('PASS missing dispatch functions leave protected operations closed')
    const schoolA={id:'s1',name:'분당 학원',open:true,duty:'dispatcher'}
    office.desk=[schoolA,{...schoolA,id:'s2',name:'수원 학원'}]
    office.cars=[{id:1,label:'연수 1호',model:'테스트 차량',buffer:20,active:true,revision:'r1'},
      {id:2,label:'연수 2호',model:'테스트 차량',buffer:0,active:true,revision:'r2'}]
    const first={id:'L1',day:'2030-06-15',start:'12:00',minutes:120,state:'confirmed',topic:'주차',
      teacher:'김민준',teacherId:'T1',model:'테스트 차량',vehicle:1,revision:'v1',availableAt:'2030-06-15 14:20'}
    office.lessons=[first,{...first,id:'L2',teacherId:'T2',teacher:'이서연',start:'14:00',state:'requested',vehicle:null,revision:null,availableAt:null}]
    await desk.getByRole('button',{name:'소속 다시 확인'}).click()
    const assigned=desk.getByLabel('이서연 교관 배차 차량',{exact:true})
    await assigned.waitFor()
    assert.equal(await desk.getByRole('button',{name:'직원 권한'}).count(),0)
    assert.equal(await desk.getByRole('button',{name:'차량 관리'}).count(),0)
    assert.equal(await assigned.locator('option[value="1"]').isDisabled(),true)
    await desk.getByText('외부 일정 추가',{exact:true}).click()
    const startField = desk.getByLabel('시작 시각', {exact:true})
    const addBlock = desk.getByRole('button',{name:'외부 일정 등록'})
    await desk.getByLabel('외부 수업 교관').selectOption('T1')
    await desk.getByLabel('사용 차량').selectOption('2')
    await startField.fill('14:19')
    await desk.getByRole('alert').filter({hasText:'교관 수업·이동 시간 겹침'}).waitFor()
    assert.equal(await addBlock.isDisabled(),true)
    await startField.fill('14:20')
    assert.equal(await addBlock.isEnabled(),true)
    await desk.getByLabel('일정 구분').selectOption('maintenance')
    await desk.getByLabel('사용 차량').selectOption('1')
    await startField.fill('14:00')
    assert.equal(await addBlock.isDisabled(),true)
    await desk.getByLabel('사용 차량').selectOption('2')
    await startField.fill('09:59')
    await desk.getByRole('alert').filter({hasText:'이미 지난 시간'}).waitFor()
    assert.equal(await addBlock.isDisabled(),true)
    await startField.fill('22:01')
    await desk.getByRole('alert').filter({hasText:'자정을 넘는 일정'}).waitFor()
    assert.equal(await addBlock.isDisabled(),true)
    assert.equal(office.calls.filter(x=>x.name==='desk_block').length,0)
    await startField.fill('14:00')
    await addBlock.click()
    await desk.getByRole('button',{name:'일정 해제'}).waitFor()
    assert.equal(await assigned.locator('option[value="2"]').isDisabled(),true)
    assert.equal(office.calls.filter(x=>x.name==='desk_block').at(-1).payload.teacher,null)
    await desk.getByRole('button',{name:'일정 해제'}).click()
    await desk.getByRole('button',{name:'일정 해제'}).waitFor({state:'detached'})
    console.log('PASS school desk checks time, vehicle and instructor conflicts before saving, maintenance and release')
    await assigned.selectOption('2')
    office.stale=true
    await desk.getByRole('article',{name:/이서연/}).getByRole('button',{name:'저장'}).click()
    await desk.getByRole('alert').filter({hasText:'다른 담당자'}).waitFor()
    office.stale=false
    await assigned.selectOption('2')
    await desk.getByRole('article',{name:/이서연/}).getByRole('button',{name:'저장'}).click()
    await desk.getByText('연수 2호 배정',{exact:false}).waitFor()
    assert.equal(office.lessons[1].state,'requested')
    assert.equal(office.calls.filter(x=>x.name==='dispatch_assign').at(-1).payload.school,'s1')
    for(const width of [320,390,1280]){
      await desk.setViewportSize({width,height:850})
      assert.equal(await desk.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'school desk width '+width)
      if(width!==320) await desk.screenshot({path:'test-results/academy-'+width+'.png',fullPage:true})
    }
    await desk.getByRole('button',{name:'다음 주'}).click()
    await desk.getByText('이 날짜에 등록된 수업이 없습니다.').waitFor()
    await desk.getByRole('button',{name:'오늘',exact:true}).click()
    await assigned.waitFor()
    await desk.getByLabel('소속 학원',{exact:true}).selectOption('s2')
    await desk.getByText('이 날짜에 등록된 수업이 없습니다.').waitFor()
    assert.equal(await desk.getByText('이서연 교관',{exact:false}).count(),0)
    await desk.getByLabel('소속 학원',{exact:true}).selectOption('s1')
    await assigned.waitFor()
    office.desk=[]
    await desk.getByRole('button',{name:'새로고침',exact:true}).click()
    await desk.getByText('연결된 운영 학원이 없습니다.').waitFor()
    assert.equal(await desk.locator('article').count(),0)
    console.log('PASS staff-only access, stale assignment, buffer, responsive week navigation, school switch and revocation')

    adminState.desk=[{...schoolA,duty:'admin'}]
    adminState.cars=[]
    await admin.goto(origin+'/academy')
    await admin.getByRole('button',{name:'차량 관리'}).click()
    await admin.getByLabel('차량 이름').fill('교육 3호')
    await admin.getByLabel('교관 등록 차종').selectOption('테스트 차량')
    await admin.getByRole('button',{name:'차량 등록'}).click()
    await admin.getByText('교육 3호 · 테스트 차량').waitFor()
    assert.equal(adminState.cars[0].buffer,20)
    await admin.getByRole('button',{name:'운행 중지'}).click()
    await admin.getByRole('button',{name:'운행 재개'}).waitFor()
    await admin.getByRole('button',{name:'직원 권한'}).click()
    await admin.getByLabel('회원 연결 ID').fill('99999999-9999-4999-8999-999999999999')
    const connect=admin.getByRole('button',{name:'직원 연결',exact:true})
    assert.equal(await connect.isDisabled(),true)
    await admin.getByRole('checkbox',{name:/소속과 계정/}).check()
    await connect.click()
    await admin.getByText('사무실 · 접수 직원').waitFor()
    await admin.getByRole('button',{name:'권한 해제'}).click()
    await admin.getByText('접근 가능한 직원 0명').waitFor()
    assert.equal(adminState.calls.filter(x=>x.name==='dispatch_member').at(-1).payload.expected,'staff-revision')
    console.log('PASS admin fleet activation, suspension, explicit staff check and revocation with synthetic accounts')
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
