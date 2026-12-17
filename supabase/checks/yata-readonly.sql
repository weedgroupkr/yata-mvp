-- YATA schema audit for PostgreSQL 15+, one read-only statement. No application rows or RPCs are read.
-- Run with the project owner's SQL Editor. Interpret REVIEW manually. A GRANT alone
-- does not imply row access, and an enabled RLS flag does not prove policy correctness.
with
expected(schema_name, table_name) as (
  values
    ('public','profiles'),('public','admin_users'),('public','instructors'),
    ('public','bookings'),('public','lesson_logs'),('public','reviews'),
    ('public','skill_progress'),('public','instructor_availability'),
    ('public','instructor_service_regions'),('yata_private','instructor_credentials'),
    ('yata_private','booking_events'),('yata_private','partner_academies'),
    ('yata_private','instructor_academies'),('yata_private','booking_academies'),
    ('yata_private','academy_members'), ('yata_private','academy_vehicles'), ('yata_private','academy_dispatch'),
    ('yata_private','signup_receipts'),('yata_private','lesson_calendar'),
    ('yata_private','lesson_interest'),('yata_private','privacy_queue')
),
-- Keep missing baseline tables visible and include newer application tables.
scope as (
  select schema_name, table_name from expected
  union
  select n.nspname::text, c.relname::text
  from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
  where n.nspname in ('public','yata_private') and c.relkind in ('r','p')
),
relations as (
  select e.*, c.oid as relid, c.relrowsecurity as rls,
         e.schema_name || '.' || e.table_name as label
  from scope e
  left join pg_catalog.pg_namespace n on n.nspname=e.schema_name
  left join pg_catalog.pg_class c on c.relnamespace=n.oid and c.relname=e.table_name
    and c.relkind in ('r','p')
),
clients as (
  select r.rolname, r.oid as role_id
  from pg_catalog.pg_roles r where r.rolname in ('anon','authenticated')
),
expected_rpc(name, anon_allowed) as (
  values
    ('is_admin',null::boolean), ('admin_review_instructor',false), ('admin_list_instructors',false),
    ('register_instructor',false), ('yata_save_my_instructor',false), ('yata_get_my_credential',false),
    ('create_booking_request',false), ('cancel_my_booking',false), ('instructor_transition_booking',false),
    ('create_lesson_log',false), ('submit_booking_review',false), ('admin_list_bookings',false),
    ('get_booking_history',false), ('admin_record_booking_contact',false), ('admin_save_academy',false),
    ('admin_academy_overview',false), ('admin_assign_academy',false), ('admin_academy_monthly',false),
    ('desk_block',false),('release_desk_block',false),('set_lesson_interest',false),('my_lesson_updates',false),
    ('submit_privacy_request',false),('review_privacy_request',false),('ops_overview',false),
    ('bookable_lesson_times',true), ('request_priced_lesson',false), ('set_lesson_price',false), ('save_teaching_profile',false),
    ('get_booking_academy',true), ('dispatch_schools',false), ('dispatch_week',false),
    ('dispatch_vehicle',false),('dispatch_member',false),('dispatch_assign',false),('dispatch_for_coach',false)
),
rpc as (
  select e.*, p.oid as proc_id, count(p.oid) over(partition by e.name) as versions
  from expected_rpc e left join pg_catalog.pg_proc p on p.proname=e.name
    and p.pronamespace=pg_catalog.to_regnamespace('public') and p.prokind='f'
),
definers as (
  select p.oid as proc_id, p.proname as name,
         p.proname || '(' || pg_catalog.oidvectortypes(p.proargtypes) || ')' as signature,
         (select setting from unnest(p.proconfig) as opt(setting)
          where setting like 'search_path=%' limit 1) as path_setting
  from pg_catalog.pg_proc p
  where p.pronamespace=pg_catalog.to_regnamespace('public') and p.prokind='f' and p.prosecdef
),
expected_trigger(table_name, trigger_name, fn) as (
  values ('bookings','bookings_record_event','record_booking_event'),
         ('bookings','booking_academy_snapshot','snapshot_booking_academy'),
         ('bookings','booking_academy_confirm','snapshot_booking_academy'),
         ('bookings','booking_dispatch_guard','dispatch_booking_change'),
         ('bookings','booking_dispatch_required','require_lesson_dispatch'),
         ('bookings','calendar_status','calendar_status'),
         ('booking_academies','reserve_lesson_car','reserve_lesson_car'),
         ('academy_vehicles','calendar_vehicle_guard','calendar_vehicle_guard'),
         ('academy_dispatch','follow_assignment','follow_assignment'),
         ('lesson_logs','check_taught_minutes','check_taught_minutes'),
         ('profiles','capture_signup_notice','capture_signup_notice'),
         ('instructors','instructors_sync_service_regions','sync_profile_service_regions'),
         ('instructor_availability','availability_validate_public_write','validate_public_availability')
),
usable_indexes as (
  select r.label, ic.relname as index_name, ic.relam, i.indexrelid, i.indrelid,
         i.indkey, i.indnkeyatts, i.indcollation, i.indclass, i.indoption,
         i.indisunique, i.indnullsnotdistinct, i.indimmediate,
         pg_catalog.pg_get_expr(i.indpred,i.indrelid) as predicate,
         pg_catalog.pg_get_expr(i.indexprs,i.indrelid) as expressions
  from relations r join pg_catalog.pg_index i on i.indrelid=r.relid
  join pg_catalog.pg_class ic on ic.oid=i.indexrelid
  where i.indisvalid and i.indisready and i.indislive
),
fk_coverage as (
  select fk.oid, r.label || ' / ' || fk.conname as target,
         bool_or(i.indexrelid is not null and i.predicate is null) as has_full,
         bool_or(i.predicate is not null) as has_partial
  from pg_catalog.pg_constraint fk join relations r on r.relid=fk.conrelid
  left join usable_indexes i on i.indrelid=fk.conrelid
    and i.indnkeyatts>=cardinality(fk.conkey)
    and fk.conkey <@ (i.indkey::smallint[])[0:cardinality(fk.conkey)-1]
  where fk.contype='f' group by fk.oid, r.label, fk.conname
),
checks(category, target, result, note) as (
  select 'roles', 'anon / authenticated',
    case when count(*)=2 then 'OK' else 'MISSING' end, 'Supabase 클라이언트 역할 2개'
  from clients
  union all
  select 'rls', label, case when relid is null then 'MISSING' when rls then 'OK' else 'REVIEW' end,
    case when relid is null then '테이블 없음' when not rls then 'RLS 비활성'
         else 'RLS 활성 · 정책 ' || (select count(*) from pg_catalog.pg_policy where polrelid=relid) || '개' end
  from relations
  union all
  select 'private_schema', c.rolname::text,
    case when pg_catalog.to_regnamespace('yata_private') is null then 'MISSING'
      when pg_catalog.has_schema_privilege(c.role_id,pg_catalog.to_regnamespace('yata_private'),'USAGE')
        then 'REVIEW' else 'OK' end, '클라이언트의 비공개 스키마 사용 권한 확인'
  from clients c
  union all
  select 'protected_columns', c.rolname || ' / ' || r.label || '.' || x.col,
    case when a.attnum is null then 'MISSING'
         when pg_catalog.has_column_privilege(c.role_id,r.relid,a.attnum,'UPDATE')
           or (x.col='base_price_2h' and pg_catalog.has_column_privilege(c.role_id,r.relid,a.attnum,'INSERT'))
         then 'REVIEW' else 'OK' end, '직접 수정 권한과 요금 직접 등록 권한 확인'
  from (values ('profiles','role'),('instructors','active'),('instructors','insurance_verified'),('instructors','base_price_2h')) as x(tbl,col)
    join relations r on r.schema_name='public' and r.table_name=x.tbl cross join clients c
    left join pg_catalog.pg_attribute a on a.attrelid=r.relid and a.attname=x.col and not a.attisdropped
  union all
  select 'direct_grants', c.rolname || ' / ' || r.label,
    case when r.relid is null then 'MISSING'
         when pg_catalog.has_any_column_privilege(c.role_id,r.relid,'INSERT,UPDATE')
           or pg_catalog.has_table_privilege(c.role_id,r.relid,'DELETE,TRUNCATE,TRIGGER')
           or ((r.schema_name='yata_private' or r.table_name='admin_users')
                and pg_catalog.has_any_column_privilege(c.role_id,r.relid,'SELECT'))
           then 'REVIEW' else 'OK' end, '직접 쓰기 및 내부 전용 테이블 읽기 권한 확인'
  from relations r cross join clients c
  where r.schema_name='yata_private' or r.table_name in ('admin_users','bookings','lesson_logs','skill_progress','reviews')
  union all
  select 'rpc', name || coalesce('(' || pg_catalog.oidvectortypes(p.proargtypes) || ')',''),
    case when proc_id is null then 'MISSING'
         when versions>1 or exists(
           select 1 from clients c where
           (c.rolname='anon' and anon_allowed is not null and
              pg_catalog.has_function_privilege(c.role_id,proc_id,'EXECUTE') <> anon_allowed)
           or (c.rolname='authenticated' and
             pg_catalog.has_function_privilege(c.role_id,proc_id,'EXECUTE') <>
               (name not in ('create_booking_request','yata_save_my_instructor') or
                pg_catalog.to_regclass('yata_private.signup_receipts') is null))
         ) then 'REVIEW' else 'OK' end,
    case when versions>1 then '같은 이름의 함수가 여러 개 있음'
         when name in ('create_booking_request','yata_save_my_instructor') and pg_catalog.to_regclass('yata_private.signup_receipts') is not null then '이전 쓰기 함수의 직접 호출 제한'
         when anon_allowed then '비로그인·로그인 조회'
         when anon_allowed is null then '로그인 호출 권한'
         else '로그인 호출 및 비로그인 제한' end
  from rpc left join pg_catalog.pg_proc p on p.oid=rpc.proc_id
  union all
  select 'definer_path', signature,
    case when path_setting in ('search_path=""','search_path=') then 'OK' else 'REVIEW' end,
    case when path_setting is null then '함수별 검색 경로 설정 없음'
         when path_setting in ('search_path=""','search_path=') then '빈 검색 경로 고정'
         else '빈 값이 아닌 검색 경로 고정 · 참조 스키마와 쓰기 권한 확인' end
  from definers
  union all
  select 'extra_anon_definer', d.signature, 'REVIEW', '기준 목록 밖의 비로그인 호출 가능 함수 · 공개 목적 확인'
  from definers d join clients c on c.rolname='anon'
  where not exists (select 1 from expected_rpc e where e.name=d.name)
    and pg_catalog.has_function_privilege(c.role_id,d.proc_id,'EXECUTE')
  union all
  select 'trigger', e.trigger_name,
    case when t.oid is null then 'MISSING'
         when t.tgenabled in ('O','A') and p.proname=e.fn and n.nspname='yata_private'
           then 'OK' else 'REVIEW' end, '트리거 활성화 및 연결된 함수 확인'
  from expected_trigger e join relations r on r.schema_name=case when e.table_name in ('booking_academies','academy_vehicles','academy_dispatch') then 'yata_private' else 'public' end and r.table_name=e.table_name
  left join pg_catalog.pg_trigger t on t.tgrelid=r.relid and t.tgname=e.trigger_name and not t.tgisinternal
  left join pg_catalog.pg_proc p on p.oid=t.tgfoid
  left join pg_catalog.pg_namespace n on n.oid=p.pronamespace
  union all
  select case when not has_full and has_partial then 'foreign_key_partial_index' else 'foreign_key_index' end,
    target, case when has_full then 'OK' else 'REVIEW' end,
    case when has_full then '외래 키 선두 열과 일치하는 일반 인덱스'
         when has_partial then '부분 인덱스만 일치 · 조건 밖의 행과 실제 조회 패턴 확인'
         else '외래 키 선두 열과 일치하는 인덱스 없음' end
  from fk_coverage
  union all
  -- A matching key is a review signal. Index dependencies and usage still matter.
  select 'duplicate_index', a.label || ' / ' || a.index_name || ' + ' || b.index_name,
    'REVIEW', '인덱스 키와 조건 일치 · 제약 연결, 사용 현황, 유지 목적 확인'
  from usable_indexes a join usable_indexes b
    on a.indrelid=b.indrelid and a.indexrelid<b.indexrelid
   and a.relam=b.relam and a.indkey=b.indkey and a.indnkeyatts=b.indnkeyatts
   and a.indcollation=b.indcollation and a.indclass=b.indclass and a.indoption=b.indoption
   and a.indisunique=b.indisunique and a.indnullsnotdistinct=b.indnullsnotdistinct
   and a.indimmediate=b.indimmediate
   and a.predicate is not distinct from b.predicate
   and a.expressions is not distinct from b.expressions
)
select result, category, target, note from checks
order by case result when 'MISSING' then 0 when 'REVIEW' then 1 else 2 end, category, target;
