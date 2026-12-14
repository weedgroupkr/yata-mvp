-- YATA schema audit, one read-only statement. No application rows or RPCs are read.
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
    ('yata_private','instructor_academies'),('yata_private','booking_academies')
),
relations as (
  select e.*, n.oid as namespace_id, c.oid as relid, c.relrowsecurity as rls,
         e.schema_name || '.' || e.table_name as label
  from expected e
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
    ('get_booking_academy',true)
),
rpc as (
  select e.*, p.oid as proc_id, p.prosecdef, p.proconfig, count(p.oid) over(partition by e.name) as versions
  from expected_rpc e left join pg_catalog.pg_proc p on p.proname=e.name
    and p.pronamespace=pg_catalog.to_regnamespace('public') and p.prokind='f'
),
expected_trigger(table_name, trigger_name, fn) as (
  values ('bookings','bookings_record_event','record_booking_event'),
         ('bookings','booking_academy_snapshot','snapshot_booking_academy'),
         ('instructors','instructors_sync_service_regions','sync_profile_service_regions'),
         ('instructor_availability','availability_validate_public_write','validate_public_availability')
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
  select 'protected_columns', c.rolname || ' / ' || r.label || '.' || a.attname,
    case when a.attnum is null then 'MISSING'
         when pg_catalog.has_column_privilege(c.role_id,r.relid,a.attnum,'UPDATE')
         then 'REVIEW' else 'OK' end, '직접 수정 권한 확인'
  from (values ('profiles','role'),('instructors','active'),('instructors','insurance_verified')) as x(tbl,col)
    join relations r on r.table_name=x.tbl cross join clients c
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
           or (c.rolname='authenticated' and not pg_catalog.has_function_privilege(c.role_id,proc_id,'EXECUTE'))
         ) then 'REVIEW' else 'OK' end,
    case when versions>1 then '같은 이름의 함수가 여러 개 있음'
         when anon_allowed then '비로그인·로그인 조회'
         when anon_allowed is null then '로그인 호출 권한'
         else '로그인 호출 및 비로그인 제한' end
  from rpc left join pg_catalog.pg_proc p on p.oid=rpc.proc_id
  union all
  select 'definer_path', name, case when exists(
    select 1 from unnest(rpc.proconfig) as opt(setting)
    where setting like 'search_path=%' and btrim(split_part(setting,'=',2), ' "')=''
  ) then 'OK' else 'REVIEW' end, '권한 위임 함수의 빈 search_path 설정 확인'
  from rpc where rpc.prosecdef
  union all
  select 'trigger', e.trigger_name,
    case when t.oid is null then 'MISSING'
         when t.tgenabled in ('O','A') and p.proname=e.fn and n.nspname='yata_private'
           then 'OK' else 'REVIEW' end, '트리거 활성화 및 연결된 함수 확인'
  from expected_trigger e join relations r on r.table_name=e.table_name
  left join pg_catalog.pg_trigger t on t.tgrelid=r.relid and t.tgname=e.trigger_name and not t.tgisinternal
  left join pg_catalog.pg_proc p on p.oid=t.tgfoid
  left join pg_catalog.pg_namespace n on n.oid=p.pronamespace
  union all
  select 'foreign_key_index', r.label || ' / ' || fk.conname,
    case when exists (
      select 1 from pg_catalog.pg_index i
      where i.indrelid=fk.conrelid and i.indisvalid and i.indisready and i.indpred is null
        and i.indnkeyatts>=cardinality(fk.conkey)
        and fk.conkey <@ (i.indkey::smallint[])[0:cardinality(fk.conkey)-1]
    ) then 'OK' else 'REVIEW' end, '외래 키 열을 앞부분에 모두 포함하는 유효한 일반 인덱스 확인'
  from pg_catalog.pg_constraint fk join relations r on r.relid=fk.conrelid
  where fk.contype='f'
)
select result, category, target, note from checks
order by case result when 'MISSING' then 0 when 'REVIEW' then 1 else 2 end, category, target;
