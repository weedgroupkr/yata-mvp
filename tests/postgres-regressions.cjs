// CI uses a private Unix socket and a fresh PostgreSQL cluster. Never read a
// connection string, access a running server, or load an application .env file.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync, spawn } = require('node:child_process')
const { existsSync, mkdtempSync, writeFileSync, readFileSync, rmSync } = require('node:fs')
const { join } = require('node:path')
const { setTimeout: sleep } = require('node:timers/promises')
const { userInfo } = require('node:os')
const { verifyRecovery } = require('./postgres/restore.cjs')
const source = file => readFileSync(join(__dirname, '..', file), 'utf8')

const migrations = [
  '20260922061105_launch_hardening.sql',
  '20260927001121_prevent_early_booking_completion.sql',
  '20260927005134_booking_operations_history.sql',
  '20260928071903_sync_profile_regions_and_protect_lesson_writes.sql',
  '20260930132307_partner_academy_operations.sql',
  '20261214092113_verified_academy_and_assessment.sql',
]
const dispatchTests = ['database-booking-completion.sql', 'database-academy-operations.sql', 'database-verified-lessons.sql', 'database-academy-dispatch.sql']

function rollbackBatch(file) {
  const batch = source('tests/' + file)
  assert.match(batch, /^\s*BEGIN;/i)
  assert.match(batch, /ROLLBACK;\s*$/i)
  return "set yata.fixture = 'isolated';\n" + batch
}

function fixture() {
  return ["set yata.fixture = 'isolated';", 'begin;', source('tests/postgres/fixture.sql'),
    ...migrations.map(name => source('supabase/migrations/' + name)), 'commit;'].join('\n')
}

// Single-session SQL checks for developers without the Linux server binaries.
// CI must still run the multi-process locking and backup/restore drills below.
async function portableChecks(t) {
  const { PGlite } = require('@electric-sql/pglite')
  const db = new PGlite()
  t.diagnostic('PGlite in memory · single session only · concurrency and backup/restore require native Linux PostgreSQL')
  try {
    await db.exec('set plpgsql.check_asserts=on;\n' + fixture())
    await db.exec(source('supabase/releases/academy_dispatch.sql'))
    await db.exec(source('tests/postgres/after-migrations.sql'))
    const check = (file, stage = '') => t.test(file + stage, async () => {
      await db.exec(rollbackBatch(file))
      const result = await db.query('select (select count(*) from auth.users) + (select count(*) from public.bookings) as remaining')
      assert.equal(Number(result.rows[0].remaining), 0, 'synthetic users and bookings must roll back')
    })
    for (const file of dispatchTests) await check(file)
    await db.exec(source('supabase/releases/first_lesson.sql'))
    await check('database-first-lesson.sql')
    await db.exec(source('supabase/releases/lesson_rate_access.sql'))
    await check('database-first-lesson.sql', ' after rate permission changes')
    await db.exec(source('supabase/releases/lesson_calendar.sql'))
    await check('database-calendar.sql')
    await t.test('public booking, calendar and inbox RPCs are present in the read-only report', async () => {
      const [, report] = await db.exec('begin read only;\n' + source('supabase/checks/yata-readonly.sql') + '\nrollback;')
      for (const name of ['bookable_lesson_times', 'request_priced_lesson', 'desk_block', 'my_lesson_updates', 'set_lesson_interest', 'ops_overview']) {
        assert.ok(report.rows.some(r => r.result === 'OK' && r.category === 'rpc' && r.target.startsWith(name + '(')), name)
      }
    })
  } finally {
    await db.close()
  }
}

function binaries() {
  if (process.platform !== 'linux' || process.getuid() === 0) return
  for (const v of [17, 16, 15, 18, 19]) {
    const p = '/usr/lib/postgresql/' + v + '/bin'
    if (['initdb','pg_ctl','psql','pg_dump','pg_restore'].every(name => existsSync(join(p, name)))) return p
  }
}

function startCluster(run, cluster, socket) {
  run('initdb', ['-D', cluster, '--no-sync', '--encoding=UTF8', '--locale=C', '--auth-local=peer', '--auth-host=reject'])
  writeFileSync(join(cluster, 'postgresql.auto.conf'), [
    "listen_addresses = ''", "unix_socket_directories = '" + socket + "'", 'port = 5432',
    "statement_timeout = '12s'", "idle_in_transaction_session_timeout = '15s'", 'plpgsql.check_asserts = on', '',
  ].join('\n'))
  run('pg_ctl', ['-D', cluster, '-l', join(socket, 'server.log'), '-w', 'start'])
}

test('YATA database contracts in disposable PostgreSQL', { timeout: 75000 }, async t => {
  const bin = binaries()
  if (!bin) {
    if (process.env.GITHUB_ACTIONS === 'true') assert.fail('PostgreSQL server binaries missing on the Linux runner')
    return portableChecks(t)
  }
  const tmp = mkdtempSync('/tmp/yata-pg-')
  const cluster = join(tmp, 'db')
  const env = { PATH: bin + ':/usr/bin:/bin', HOME: tmp, LC_ALL: 'C', PGCLIENTENCODING: 'UTF8' }
  const run = (name, args, input) => execFileSync(join(bin, name), args, {
    cwd: tmp, env, input, encoding: 'utf8', timeout: 18000, stdio: ['pipe','pipe','pipe'],
  })
  const connect = socket => ['-h', socket, '-p', '5432', '-U', userInfo().username, '-d', 'postgres', '--no-password']
  const psqlArgs = socket => ['-X', '-qAt', ...connect(socket), '-v', 'ON_ERROR_STOP=1', '-f', '-']
  const connection = psqlArgs(tmp)
  const sql = stmt => run('psql', connection, stmt + '\n').trim()
  const audit = source('supabase/checks/yata-readonly.sql').trim().replace(/;$/, '')
  let started = false
  try {
    startCluster(run, cluster, tmp)
    started = true
    assert.equal(sql("select current_setting('data_directory')"), cluster)
    assert.equal(sql("select current_setting('listen_addresses')"), '')
    assert.equal(sql("select current_setting('plpgsql.check_asserts')"), 'on')
    t.diagnostic(sql('show server_version') + ' · private socket · 6 migrations + academy dispatch')
    sql(fixture())
    const release = source('supabase/releases/academy_dispatch.sql')
    await t.test('failed dispatch installation leaves no tables, trigger or functions', () => {
      const interrupted = release.replace("notify pgrst, 'reload schema';", 'select 1/0;')
      assert.notEqual(interrupted,release)
      assert.throws(() => sql(interrupted),/division by zero/)
      assert.equal(sql("select to_regclass('yata_private.academy_members') is null and to_regclass('yata_private.academy_vehicles') is null and to_regclass('yata_private.academy_dispatch') is null"),'t')
      assert.equal(sql("select to_regprocedure('public.dispatch_week(uuid,date)') is null"),'t')
      assert.equal(sql("select count(*) from pg_trigger where tgname='booking_dispatch_guard'"),'0')
    })
    sql(release)
    sql("set yata.fixture = 'isolated';\n" + source('tests/postgres/after-migrations.sql'))

    for (const file of dispatchTests) {
      await t.test(file, () => {
        sql(rollbackBatch(file))
        assert.equal(sql('select count(*) from auth.users'), '0')
        assert.equal(sql('select count(*) from public.bookings'), '0')
      })
    }

    await t.test('read-only audit detects missing RPCs and changed RLS, grants, triggers and indexes', () => {
      const report = () => sql('begin read only;\n' + audit + ';\nrollback;')
      const before = report()
      assert.match(before, /OK\|rls\|public\.bookings\|/)
      assert.match(before, /OK\|protected_columns\|authenticated \/ public\.profiles\.role\|/)
      assert.match(before, /OK\|rpc\|create_booking_request\(/)
      assert.match(before, /OK\|rpc\|get_booking_academy\(/)
      assert.match(before, /MISSING\|rpc\|cancel_my_booking\|/)
      assert.match(before, /OK\|trigger\|bookings_record_event\|/)
      assert.match(before, /OK\|foreign_key_index\|public\.bookings \/ bookings_learner_id_fkey\|/)
      // Deliberate drift in the disposable cluster, rolled back before the next check.
      const changed = sql([
        'begin;', 'alter table public.bookings disable row level security;',
        'grant update(role) on public.profiles to authenticated;',
        'alter table public.bookings disable trigger bookings_record_event;',
        'drop index public.fixture_bookings_learner;',
        'revoke execute on function public.get_booking_academy(uuid,uuid) from anon;',
        audit + ';', 'rollback;',
      ].join('\n'))
      assert.match(changed, /REVIEW\|rls\|public\.bookings\|/)
      assert.match(changed, /REVIEW\|protected_columns\|authenticated \/ public\.profiles\.role\|/)
      assert.match(changed, /REVIEW\|trigger\|bookings_record_event\|/)
      assert.match(changed, /REVIEW\|foreign_key_index\|public\.bookings \/ bookings_learner_id_fkey\|/)
      assert.match(changed, /REVIEW\|rpc\|get_booking_academy\(/)
      assert.equal(report(), before)
    })

    await t.test('audit distinguishes partial, duplicate and covering indexes on newly added tables', () => {
      const changed = sql([
        'begin;',
        'create table yata_private.bookings(id int);',
        'create table yata_private.profiles(id int);',
        'create table yata_private.fixture_extra(id int, owner_id uuid references auth.users(id), active boolean);',
        'grant select on yata_private.fixture_extra to anon;',
        'create unique index fx_one on yata_private.fixture_extra(owner_id) where active;',
        'create unique index fx_two on yata_private.fixture_extra(owner_id) where active;',
        'create unique index fx_other on yata_private.fixture_extra(owner_id) where not active;',
        'create index fx_nonunique on yata_private.fixture_extra(owner_id) where active;',
        'create index fx_included on yata_private.fixture_extra(id) include (owner_id);',
        'create index fx_full_and_partial on public.bookings(learner_id) where status is not null;',
        audit + ';', 'rollback;',
      ].join('\n'))
      assert.doesNotMatch(changed, /MISSING\|trigger\|bookings_record_event\|/)
      assert.doesNotMatch(changed, /protected_columns\|.*yata_private\.profiles/)
      assert.match(changed, /REVIEW\|rls\|yata_private\.fixture_extra\|/)
      assert.match(changed, /REVIEW\|direct_grants\|anon \/ yata_private\.fixture_extra\|/)
      assert.match(changed, /REVIEW\|foreign_key_partial_index\|yata_private\.fixture_extra \/ fixture_extra_owner_id_fkey\|/)
      assert.match(changed, /OK\|foreign_key_index\|public\.bookings \/ bookings_learner_id_fkey\|/)
      assert.doesNotMatch(changed, /foreign_key_partial_index\|public\.bookings \/ bookings_learner_id_fkey/)
      const duplicates = changed.split('\n').filter(s => s.includes('duplicate_index|yata_private.fixture_extra /'))
      assert.equal(duplicates.length, 1)
      assert.match(duplicates[0], /^REVIEW\|duplicate_index\|yata_private\.fixture_extra \/ (fx_one \+ fx_two|fx_two \+ fx_one)\|/)
      assert.equal(sql("select to_regclass('yata_private.fixture_extra') is null"), 't')
    })

    await t.test('audit reports additional definer routines without invoking them', () => {
      const changed = sql([
        'begin;',
        'create function public.fixture_hidden() returns int language sql security definer as $$select 1$$;',
        'create function public.fixture_visible() returns int language sql security definer set search_path=public as $$select 1$$;',
        'grant execute on function public.fixture_visible() to anon;',
        audit + ';', 'rollback;',
      ].join('\n'))
      assert.match(changed, /REVIEW\|definer_path\|fixture_hidden\(\)\|함수별 검색 경로 설정 없음/)
      assert.match(changed, /REVIEW\|definer_path\|fixture_visible\(\)\|빈 값이 아닌 검색 경로 고정/)
      assert.match(changed, /REVIEW\|extra_anon_definer\|fixture_visible\(\)\|/)
      assert.doesNotMatch(changed, /extra_anon_definer\|fixture_hidden/)
      assert.equal(sql("select to_regprocedure('public.fixture_visible()') is null"), 't')
    })

    await t.test('concurrent requests for the same teacher and time create only one booking and event', async () => {
      const coach = '10000000-0000-4000-8000-000000000001'
      const teacher = '10000000-0000-4000-8000-000000000002'
      const first = '10000000-0000-4000-8000-000000000003'
      const second = '10000000-0000-4000-8000-000000000004'
      const day = "(now() at time zone 'Asia/Seoul')::date + 2"
      sql([
        "insert into auth.users(id) values ('" + coach + "'),('" + first + "'),('" + second + "');",
        "insert into public.instructors(id,user_id,area,active,insurance_verified,dual_brake,licenses,specialties,base_price_2h)",
        "values ('" + teacher + "','" + coach + "','서울 강남',true,true,true,array['2종 보통'],array['주차'],90000);",
        "insert into yata_private.partner_academies(name,mou_signed_on,registration_checked,insurance_checked,status) values ('Concurrency fixture',current_date-1,true,true,'active');",
        "insert into yata_private.instructor_academies(instructor_id,academy_id) select '" + teacher + "', id from yata_private.partner_academies;",
        "insert into public.instructor_availability(instructor_id,lesson_date,start_time,is_available)",
        "values ('" + teacher + "'," + day + ",'10:00',true);",
      ].join('\n'))
      const request = user => [
        'begin;', 'set local role authenticated;', "set local request.jwt.claim.sub = '" + user + "';",
        "select public.create_booking_request('" + teacher + "','주차'," + day + ",'10:00',120,'Test pickup');",
      ].join('\n')
      const session = (user, label) => {
        const p = spawn(join(bin,'psql'), connection, { cwd: tmp, env: { ...env, PGAPPNAME: label } })
        let stderr = ''
        p.stderr.on('data', data => { stderr += data })
        p.stdout.resume()
        const done = new Promise((resolve, reject) => {
          p.once('error', reject)
          p.once('close', status => resolve({ status, stderr }))
        })
        p.stdin.write(request(user) + '\n')
        return { p, done }
      }
      async function waitForLock(label, granted) {
        for (let i = 0; i < 120; i++) {
          const waiting = sql("select exists(select 1 from pg_locks l join pg_stat_activity a using(pid) where l.locktype='advisory' and a.application_name='" + label + "' and l.granted=" + granted + ")")
          if (waiting === 't') return
          await sleep(25)
        }
        throw new Error('Expected transaction lock state missing for ' + label)
      }
      const a = session(first, 'yata_first')
      let b
      try {
        await waitForLock('yata_first', true)
        b = session(second, 'yata_second')
        await waitForLock('yata_second', false)
        a.p.stdin.end('commit;\n')
        b.p.stdin.end('commit;\n')
        const [accepted, rejected] = await Promise.all([a.done, b.done])
        assert.equal(accepted.status, 0, accepted.stderr)
        assert.notEqual(rejected.status, 0)
        assert.match(rejected.stderr, /SLOT_CONFLICT/)
        assert.equal(sql('select count(*), max(amount) from public.bookings'), '1|90000')
        assert.equal(sql("select count(*) from yata_private.booking_events where event_type='created'"), '1')
      } finally {
        for (const session of [a, b]) if (session && session.p.exitCode === null) session.p.kill()
      }
    })
    await t.test('two receptionists cannot reserve the same vehicle at once', async () => {
      // Reuse the winning appointment above and add an overlapping second instructor.
      const coach = '20000000-0000-4000-8000-000000000001'
      const clerk = '20000000-0000-4000-8000-000000000002'
      const admin = '20000000-0000-4000-8000-000000000003'
      const school = sql("select id from yata_private.partner_academies where name='Concurrency fixture'")
      const first = sql("select id from public.bookings where status='requested'")
      sql(`insert into auth.users(id,email_confirmed_at) values ('${coach}',now()),('${clerk}',now()),('${admin}',now());
        insert into public.admin_users(user_id) values ('${admin}');
        update public.instructors set vehicle='Fixture car' where id=(select instructor_id from public.bookings where id='${first}');
        insert into public.instructors(user_id,name,area,active,insurance_verified,dual_brake,licenses,specialties,base_price_2h,vehicle)
          values ('${coach}','Coach 2','QA',true,true,true,array['2종'],array['주차'],90000,'Fixture car');
        insert into yata_private.instructor_academies(instructor_id,academy_id)
          select id,'${school}' from public.instructors where user_id='${coach}';
        insert into public.bookings(learner_id,instructor_id,lesson_type,lesson_date,start_time,duration_minutes,pickup_text,amount,status)
          select '${clerk}',i.id,'주차',b.lesson_date,'10:30',120,'QA',90000,'requested'
          from public.instructors i cross join public.bookings b where i.user_id='${coach}' and b.id='${first}';
        set request.jwt.claim.sub='${admin}';
        select public.dispatch_member('${school}','${clerk}','dispatcher',null);
        select public.dispatch_vehicle('${school}',null,'01','Fixture car',20,true,null);`)
      const second = sql(`select id from public.bookings where id<>'${first}'`)
      const car = sql(`select id from yata_private.academy_vehicles where academy_id='${school}'`)
      function assign(actor, booking, label) {
        const p = spawn(join(bin,'psql'), connection, { cwd: tmp, env: { ...env, PGAPPNAME: label } })
        let stderr = ''
        p.stderr.on('data', data => { stderr += data })
        p.stdout.resume()
        const ended = new Promise((resolve, reject) => {
          p.once('error', reject)
          p.once('close', status => resolve({ status, stderr }))
        })
        p.stdin.write(`begin; set local role authenticated; set local request.jwt.claim.sub='${actor}';
          select public.dispatch_assign('${school}','${booking}',${car},null,'requested');\n`)
        return { p, ended }
      }
      async function waitFor(label, predicate) {
        for (let i=0;i<120;i++) {
          if (sql(`select exists(select 1 from pg_stat_activity where application_name='${label}' and ${predicate})`)==='t') return
          await sleep(25)
        }
        throw new Error('Could not observe the expected concurrent session ' + label)
      }
      const a=assign(admin, first, 'dispatch_a')
      let b
      try {
        await waitFor('dispatch_a', "state='idle in transaction' and query like '%dispatch_assign%'")
        b=assign(clerk, second, 'dispatch_b')
        await waitFor('dispatch_b', "wait_event_type='Lock'")
        a.p.stdin.end('commit;\n')
        b.p.stdin.end('commit;\n')
        const [winner,loser]=await Promise.all([a.ended,b.ended])
        assert.equal(winner.status,0,winner.stderr)
        assert.notEqual(loser.status,0)
        assert.match(loser.stderr,/VEHICLE_CONFLICT/)
        assert.equal(sql('select booking_id from yata_private.academy_dispatch'), first)
      } finally {
        for(const s of [a,b]) if(s && s.p.exitCode===null) s.p.kill()
      }
    })
    await t.test('backup restores booking and lesson records, access rules and history in a fresh cluster', drill => {
      const socket = mkdtempSync(join(tmp, 'restore-'))
      const data = join(socket, 'data')
      startCluster(run, data, socket)
      try {
        const restoredSql = stmt => run('psql', psqlArgs(socket), stmt + '\n').trim()
        assert.equal(restoredSql("select current_setting('data_directory')"), data)
        assert.equal(restoredSql("select current_setting('listen_addresses')"), '')
        const tableCount = verifyRecovery({
          sourceSql: sql, restoredSql, run, dumpArgs: connect(tmp), restoreArgs: connect(socket),
          archive: join(tmp, 'synthetic.dump'),
        })
        drill.diagnostic(tableCount + ' synthetic tables matched across two independent clusters')
      } finally {
        run('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop'])
      }
    })
    await t.test('first lesson upgrade is atomic and does not rewrite existing records', () => {
      const file = source('supabase/releases/first_lesson.sql')
      const existing = () => sql("select md5(coalesce(jsonb_agg(b order by b.id)::text,'')) from public.bookings b; select md5(coalesce(jsonb_agg(i order by i.id)::text,'')) from public.instructors i; select md5(coalesce(jsonb_agg(l order by l.id)::text,'')) from public.lesson_logs l")
      const before = existing()
      const failed = file.replace("notify pgrst, 'reload schema';", 'select 1/0;')
      assert.notEqual(file, failed)
      assert.throws(()=>sql(failed),/division by zero/)
      assert.equal(sql("select to_regprocedure('public.bookable_lesson_times()') is null"),'t')
      sql(file)
      const after = sql('begin read only;\n'+audit+';\nrollback;')
      for (const name of ['create_booking_request','request_priced_lesson','bookable_lesson_times','set_lesson_price','save_teaching_profile','yata_save_my_instructor']) {
        assert.ok(after.includes('OK|rpc|'+name+'('),name)
      }
      assert.equal(existing(),before)
      sql(rollbackBatch('database-first-lesson.sql'))
      assert.equal(existing(),before)
    })
    await t.test('rates require admin RPC even when a project had column-level grants', () => {
      const file = source('supabase/releases/lesson_rate_access.sql')
      const check = () => sql('begin read only;\n'+audit+';\nrollback;')
      const snapshot = () => sql("select md5(coalesce(jsonb_agg(i order by i.id)::text,'')) from public.instructors i")
      const before = snapshot()
      sql('grant insert(base_price_2h), update(intro) on public.instructors to authenticated;')
      assert.ok(check().includes('REVIEW|protected_columns|authenticated / public.instructors.base_price_2h|'))
      sql('grant update(base_price_2h) on public.instructors to authenticated;')
      sql(file)
      sql(file)
      assert.ok(check().includes('OK|protected_columns|authenticated / public.instructors.base_price_2h|'))
      assert.equal(sql("select has_column_privilege('authenticated','public.instructors','intro','UPDATE')"),'t')
      assert.equal(sql("select has_column_privilege('authenticated','public.instructors','base_price_2h','SELECT')"),'t')
      assert.equal(sql("select has_column_privilege('authenticated','public.instructors','base_price_2h','INSERT,UPDATE')"),'f')
      sql(rollbackBatch('database-first-lesson.sql'))
      assert.equal(snapshot(),before)
    })
    await t.test('school calendar holds, external reservations, late alerts, requests and access boundaries', () => {
      const file=source('supabase/releases/lesson_calendar.sql')
      const snapshot=()=>sql("select md5(coalesce(jsonb_agg(b order by b.id)::text,'')) from public.bookings b")
      const before=snapshot()
      const broken=file.replace("notify pgrst, 'reload schema';",'select 1/0;')
      assert.notEqual(file,broken)
      assert.throws(()=>sql(broken),/division by zero/)
      assert.equal(sql("select to_regclass('yata_private.lesson_calendar') is null"),'t')
      sql(file)
      assert.equal(snapshot(),before)
      sql(rollbackBatch('database-calendar.sql'))
      assert.equal(snapshot(),before)
      const checks=sql('begin read only;\n'+audit+';\nrollback;')
      for(const name of ['desk_block','release_desk_block','my_lesson_updates','set_lesson_interest','ops_overview','submit_privacy_request','review_privacy_request']){
        assert.ok(checks.includes('OK|rpc|'+name+'('),name)
      }
    })
    await t.test('two different instructors sharing one car admit only one overlapping request', async () => {
      const first='10000000-0000-4000-8000-000000000003'
      const second='10000000-0000-4000-8000-000000000004'
      const one='10000000-0000-4000-8000-000000000002'
      const two=sql("select id from public.instructors where user_id='20000000-0000-4000-8000-000000000001'")
      const day="(now() at time zone 'Asia/Seoul')::date+4"
      sql(`insert into public.instructor_availability(instructor_id,lesson_date,start_time,is_available)
        values ('${one}',${day},'15:00',true),('${two}',${day},'15:00',true);`)
      assert.equal(sql(`select count(*) from public.bookable_lesson_times() where lesson_date=${day} and start_time='15:00'`),'2')
      function hold(actor, coach, label) {
        const p = spawn(join(bin,'psql'), connection, { cwd: tmp, env: { ...env, PGAPPNAME: label } })
        let stderr = ''
        p.stderr.on('data', data => { stderr += data })
        p.stdout.resume()
        const ended = new Promise((resolve, reject) => {
          p.once('error', reject)
          p.once('close', status => resolve({ status, stderr }))
        })
        p.stdin.write(`begin; set local role authenticated; set local request.jwt.claim.sub='${actor}';
          select public.request_priced_lesson('${coach}','주차',${day},'15:00',120,'QA',90000,
            public.get_booking_academy('${coach}',null),'Fixture car','2026-12-17');\n`)
        return { p, ended }
      }
      async function waitFor(label, predicate) {
        for (let i=0;i<120;i++) {
          if (sql(`select exists(select 1 from pg_stat_activity where application_name='${label}' and ${predicate})`)==='t') return
          await sleep(25)
        }
        throw new Error('Could not observe the expected concurrent session ' + label)
      }
      const a=hold(first,one,'hold_one')
      let b
      try {
        await waitFor('hold_one',"state='idle in transaction' and query like '%request_priced_lesson%'")
        b=hold(second,two,'hold_two')
        await waitFor('hold_two',"wait_event_type='Lock'")
        a.p.stdin.end('commit;\n')
        b.p.stdin.end('commit;\n')
        const [winner,loser]=await Promise.all([a.ended,b.ended])
        assert.equal(winner.status,0,winner.stderr)
        assert.notEqual(loser.status,0)
        assert.match(loser.stderr,/SLOT_UNAVAILABLE/)
        assert.equal(sql(`select count(*) from public.bookings where lesson_date=${day}`),'1')
        assert.equal(sql("select count(*) from yata_private.lesson_calendar where source='yata' and released_at is null"),'1')
        assert.equal(sql(`select count(*) from public.bookable_lesson_times() where lesson_date=${day} and start_time='15:00'`),'0')
        assert.equal(sql(`select count(*) from yata_private.booking_events e join public.bookings b on b.id=e.booking_id
          where b.lesson_date=${day} and e.event_type='created'`),'1')
      } finally {
        for(const session of [a,b]) if(session && session.p.exitCode===null)session.p.kill()
      }
    })
  } finally {
    if (started) run('pg_ctl', ['-D', cluster, '-m', 'fast', '-w', 'stop'])
    rmSync(tmp, { recursive: true, force: true })
  }
})
