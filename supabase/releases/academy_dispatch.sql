-- YATA academy operations. Install as one transaction after verified_academy_and_assessment.
-- No existing accounts, memberships, instructor profiles, or bookings are modified.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '20s';

-- Check prerequisites without selecting any user rows. Never reset an existing install.
do $preflight$
begin
  if not exists (select 1 from pg_trigger where tgrelid='public.bookings'::regclass
    and tgname='booking_academy_confirm' and tgenabled in ('O','A')) then
    raise exception 'ACADEMY_CONFIRMATION_REQUIRED';
  end if;
  perform u.id,u.email_confirmed_at from auth.users u where false;
  perform a.user_id from public.admin_users a where false;
  perform p.id,p.display_name from public.profiles p where false;
  perform i.id,i.vehicle,i.insurance_verified,i.user_id from public.instructors i where false;
  perform ba.booking_id,ba.academy_id from yata_private.booking_academies ba where false;
  if has_schema_privilege('anon','yata_private','usage')
      or has_schema_privilege('authenticated','yata_private','usage') then
    raise exception 'PRIVATE_SCHEMA_ACCESS_REVIEW_REQUIRED';
  end if;
end $preflight$;

create table yata_private.academy_members (
  academy_id uuid references yata_private.partner_academies(id) not null,
  account_id uuid references auth.users(id) on delete cascade not null,
  duty text not null check (duty in ('manager','dispatcher')),
  granted_at timestamptz not null default now(),
  granted_by uuid not null,
  revoked_at timestamptz,
  revoked_by uuid,
  revision uuid not null default gen_random_uuid(),
  primary key (academy_id, account_id)
);
create index academy_members_account on yata_private.academy_members(account_id,academy_id);

create table yata_private.academy_vehicles (
  id integer generated always as identity primary key,
  academy_id uuid not null references yata_private.partner_academies(id),
  label text not null check (length(btrim(label)) between 1 and 30),
  model text not null check (length(btrim(model)) between 1 and 100),
  buffer_minutes integer not null check (buffer_minutes between 0 and 90),
  active boolean not null default true,
  changed_by uuid not null,
  revision uuid not null default gen_random_uuid(),
  unique (academy_id,id)
);
create unique index academy_vehicle_label on yata_private.academy_vehicles(academy_id,lower(btrim(label)));

create table yata_private.academy_dispatch (
  booking_id uuid primary key references yata_private.booking_academies(booking_id) on delete cascade,
  academy_id uuid not null,
  vehicle_id integer not null,
  occupied tsrange not null check (not isempty(occupied)),
  assigned_by uuid not null,
  assigned_at timestamptz not null default now(),
  released_at timestamptz,
  revision uuid not null default gen_random_uuid(),
  foreign key (academy_id,vehicle_id) references yata_private.academy_vehicles(academy_id,id),
  -- Singleton integer ranges let stock PostgreSQL enforce equality without extensions.
  -- Adjacent half-open time ranges may share a boundary, even across midnight.
  constraint academy_vehicle_overlap exclude using gist
    (int4range(vehicle_id,vehicle_id,'[]') with &&, occupied with &&) where (released_at is null)
);
create index academy_dispatch_vehicle on yata_private.academy_dispatch(academy_id,vehicle_id);
alter table yata_private.academy_members enable row level security;
alter table yata_private.academy_vehicles enable row level security;
alter table yata_private.academy_dispatch enable row level security;
revoke all on yata_private.academy_members, yata_private.academy_vehicles, yata_private.academy_dispatch
  from public, anon, authenticated;

-- Access comes only from the platform administrator's list or the selected school's
-- current membership. Profile metadata and client-supplied roles do not authorize access.
create function yata_private.dispatch_role(school uuid) returns text
language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); result text; today date:=(now() at time zone 'Asia/Seoul')::date;
begin
  if who is null then raise exception 'SIGN_IN_REQUIRED'; end if;
  if public.is_admin() is true then return 'admin'; end if;
  select m.duty into result from yata_private.academy_members m
    join yata_private.partner_academies a on a.id=m.academy_id
    where m.account_id=who and m.academy_id=school and m.revoked_at is null
      and a.status='active' and a.registration_checked and a.insurance_checked
      and a.mou_signed_on<=today and (a.expires_on is null or a.expires_on>=today)
    for share of m,a;
  if result is null then raise exception 'SCHOOL_ACCESS_DENIED'; end if;
  return result;
end $$;

create function yata_private.dispatch_schools() returns jsonb
language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); operator boolean:=public.is_admin() is true;
  today date:=(now() at time zone 'Asia/Seoul')::date;
begin
  if who is null then raise exception 'SIGN_IN_REQUIRED'; end if;
  return jsonb_build_object('admin',operator,'schools',coalesce((
    select jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,
      'duty',case when operator then 'admin' else m.duty end,
      'open',coalesce(a.status='active' and a.registration_checked and a.insurance_checked
        and a.mou_signed_on<=today and (a.expires_on is null or a.expires_on>=today),false))
      order by a.name,a.id)
    from yata_private.partner_academies a left join yata_private.academy_members m
      on m.academy_id=a.id and m.account_id=who and m.revoked_at is null
    where operator or (m.account_id is not null and a.status='active' and a.registration_checked
      and a.insurance_checked and a.mou_signed_on<=today and (a.expires_on is null or a.expires_on>=today))
  ),'[]'::jsonb));
end $$;

create function yata_private.dispatch_week(school uuid, first_day date) returns jsonb
language plpgsql security definer set search_path='' as $$
declare access_level text:=yata_private.dispatch_role(school); info jsonb;
begin
  if first_day is null or not isfinite(first_day) then raise exception 'INVALID_WEEK'; end if;
  -- Deliberate projection: no learner ID, contact, pickup, private notes or contract data.
  select jsonb_build_object('duty',access_level,
    'vehicles',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'label',v.label,'model',v.model,
      'buffer',v.buffer_minutes,'active',v.active,'revision',v.revision) order by v.label,v.id)
      from yata_private.academy_vehicles v where v.academy_id=school),'[]'::jsonb),
    'models',coalesce((select jsonb_agg(distinct btrim(i.vehicle) order by btrim(i.vehicle))
      from public.instructors i join yata_private.instructor_academies l on l.instructor_id=i.id
      where l.academy_id=school and nullif(btrim(i.vehicle),'') is not null),'[]'::jsonb),
    'lessons',coalesce((select jsonb_agg(jsonb_build_object(
      'id',b.id,'day',b.lesson_date,'start',b.start_time,'minutes',b.duration_minutes,
      'state',b.status,'topic',b.lesson_type,'teacher',i.name,'teacherId',i.id,
      'model',btrim(i.vehicle),'vehicle',d.vehicle_id,'revision',d.revision,
      'availableAt',to_char(upper(d.occupied),'YYYY-MM-DD HH24:MI'))
      order by b.lesson_date,b.start_time,i.name,b.id)
      from yata_private.booking_academies ba join public.bookings b on b.id=ba.booking_id
      join public.instructors i on i.id=b.instructor_id
      left join yata_private.academy_dispatch d on d.booking_id=b.id and d.academy_id=school and d.released_at is null
      where ba.academy_id=school and b.lesson_date>=first_day and b.lesson_date<first_day+7),'[]'::jsonb)
  ) into info;
  if access_level='admin' then
    info:=info||jsonb_build_object('members', coalesce((select jsonb_agg(jsonb_build_object(
      'id',m.account_id,'duty',m.duty,'name',p.display_name,'revision',m.revision)
      order by m.granted_at) from yata_private.academy_members m
      left join public.profiles p on p.id=m.account_id
      where m.academy_id=school and m.revoked_at is null),'[]'::jsonb));
  end if;
  return info;
end $$;

create function yata_private.dispatch_member(school uuid, account uuid, duty_name text, expected uuid)
returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); today date:=(now() at time zone 'Asia/Seoul')::date;
begin
  if who is null or public.is_admin() is not true then raise exception 'ADMIN_REQUIRED'; end if;
  if duty_name='revoke' then
    update yata_private.academy_members set revoked_at=now(),revoked_by=who,revision=gen_random_uuid()
      where academy_id=school and account_id=account and revision=expected and revoked_at is null;
    if not found then raise exception 'DISPATCH_STALE'; end if;
    return;
  end if;
  if duty_name is null or duty_name not in ('manager','dispatcher') or expected is not null then
    raise exception 'INVALID_DUTY'; end if;
  perform 1 from yata_private.partner_academies where id=school and status='active'
    and registration_checked and insurance_checked and mou_signed_on<=today
    and (expires_on is null or expires_on>=today) for share;
  if not found then raise exception 'ACADEMY_UNAVAILABLE'; end if;
  perform 1 from auth.users u where u.id=account and u.email_confirmed_at is not null
    and not exists(select 1 from public.admin_users a where a.user_id=u.id);
  if not found then raise exception 'VERIFIED_ACCOUNT_REQUIRED'; end if;
  insert into yata_private.academy_members as prev(academy_id,account_id,duty,granted_by)
    values(school,account,duty_name,who)
    on conflict(academy_id,account_id) do update set duty=excluded.duty,granted_by=who,
      granted_at=now(),revoked_at=null,revoked_by=null,revision=gen_random_uuid()
    where prev.revoked_at is not null;
  if not found then raise exception 'ALREADY_MEMBER'; end if;
end $$;

create function yata_private.dispatch_vehicle(school uuid, vehicle integer, display_label text, model_name text,
  gap integer, enabled boolean, expected uuid) returns void
language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); today date:=(now() at time zone 'Asia/Seoul')::date;
begin
  if yata_private.dispatch_role(school) not in ('admin','manager') then raise exception 'MANAGER_REQUIRED'; end if;
  perform 1 from yata_private.partner_academies a where a.id=school and a.status='active'
    and a.registration_checked and a.insurance_checked and a.mou_signed_on<=today
    and (a.expires_on is null or a.expires_on>=today) for share;
  if not found then raise exception 'ACADEMY_UNAVAILABLE'; end if;
  if vehicle is null then
    if enabled is not true or expected is not null or nullif(btrim(display_label),'') is null
      or gap is null or gap not between 0 and 90 or length(btrim(display_label))>30 then raise exception 'INVALID_VEHICLE'; end if;
    if not exists(select 1 from yata_private.instructor_academies l join public.instructors i on i.id=l.instructor_id
      where l.academy_id=school and btrim(i.vehicle)=btrim(model_name) and btrim(model_name)<>'')
      then raise exception 'VEHICLE_MODEL_MISMATCH'; end if;
    insert into yata_private.academy_vehicles(academy_id,label,model,buffer_minutes,changed_by)
      values(school,btrim(display_label),btrim(model_name),gap,who);
  else
    perform 1 from yata_private.academy_vehicles v where v.id=vehicle and v.academy_id=school
      and v.revision=expected and v.active<>enabled for update;
    if not found then raise exception 'DISPATCH_STALE'; end if;
    if not enabled and exists(select 1 from yata_private.academy_dispatch d join public.bookings b on b.id=d.booking_id
      where d.academy_id=school and d.vehicle_id=vehicle and d.released_at is null
        and b.status in ('requested','confirmed') and upper(d.occupied)>now() at time zone 'Asia/Seoul')
      then raise exception 'VEHICLE_IN_USE'; end if;
    update yata_private.academy_vehicles set active=enabled,changed_by=who,revision=gen_random_uuid()
      where id=vehicle and academy_id=school;
  end if;
exception when unique_violation then raise exception 'VEHICLE_EXISTS';
end $$;

create function yata_private.dispatch_assign(school uuid, lesson uuid, vehicle integer,
  expected uuid, expected_state text) returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); b public.bookings; v yata_private.academy_vehicles;
  old_revision uuid; start_at timestamp; current_model text;
begin
  perform yata_private.dispatch_role(school);
  select bk.* into b from public.bookings bk join yata_private.booking_academies ba on ba.booking_id=bk.id
    where bk.id=lesson and ba.academy_id=school for update of bk;
  if not found then raise exception 'SCHOOL_ACCESS_DENIED'; end if;
  if b.status is distinct from expected_state or b.status not in ('requested','confirmed')
    then raise exception 'DISPATCH_STALE'; end if;
  start_at:=b.lesson_date+b.start_time::time;
  if start_at is null or start_at<=now() at time zone 'Asia/Seoul' or coalesce(b.duration_minutes,0)<1
    then raise exception 'LESSON_STARTED'; end if;
  select revision into old_revision from yata_private.academy_dispatch
    where booking_id=lesson and academy_id=school and released_at is null for update;
  if old_revision is distinct from expected then raise exception 'DISPATCH_STALE'; end if;
  if vehicle is null then
    if b.status<>'requested' or old_revision is null then raise exception 'REASSIGN_REQUIRED'; end if;
    update yata_private.academy_dispatch set released_at=now(),revision=gen_random_uuid()
      where booking_id=lesson and academy_id=school;
    return;
  end if;
  select btrim(i.vehicle) into current_model from public.instructors i
    join yata_private.instructor_academies l on i.id=l.instructor_id
    join yata_private.partner_academies a on a.id=l.academy_id
    where i.id=b.instructor_id and l.academy_id=school and i.active and i.insurance_verified
      and a.status='active' and a.registration_checked and a.insurance_checked
      and a.mou_signed_on<=b.lesson_date and (a.expires_on is null or a.expires_on>=b.lesson_date)
    for share of i,l,a;
  if not found then raise exception 'ACADEMY_UNAVAILABLE'; end if;
  select * into v from yata_private.academy_vehicles where id=vehicle and academy_id=school and active for update;
  if not found or v.model is distinct from current_model then raise exception 'VEHICLE_MODEL_MISMATCH'; end if;
  insert into yata_private.academy_dispatch as prior(booking_id,academy_id,vehicle_id,occupied,assigned_by)
    values(lesson,school,vehicle,tsrange(start_at,start_at+make_interval(mins=>b.duration_minutes+v.buffer_minutes),'[)'),who)
    on conflict(booking_id) do update set vehicle_id=excluded.vehicle_id,occupied=excluded.occupied,
      assigned_at=now(),assigned_by=who,released_at=null,revision=gen_random_uuid()
    where prior.academy_id=school;
  if not found then raise exception 'SCHOOL_ACCESS_DENIED'; end if;
exception when exclusion_violation then raise exception 'VEHICLE_CONFLICT';
end $$;

-- A school requires dispatch even when its entire registered fleet is temporarily paused.
-- Preserve the established instructor confirmation and cancellation flow.
create function yata_private.dispatch_booking_change() returns trigger
language plpgsql security definer set search_path='' as $$
declare school uuid;
begin
  if new.status='cancelled' then
    update yata_private.academy_dispatch set released_at=now(),revision=gen_random_uuid()
      where booking_id=new.id and released_at is null;
  elsif old.status='requested' and new.status='confirmed' then
    select ba.academy_id into school from yata_private.booking_academies ba where ba.booking_id=new.id;
    if exists(select 1 from yata_private.academy_vehicles where academy_id=school)
      and not exists(select 1 from yata_private.academy_dispatch d
        join yata_private.academy_vehicles v on v.id=d.vehicle_id and v.academy_id=d.academy_id
        join public.instructors i on i.id=new.instructor_id and btrim(i.vehicle)=v.model
        where d.booking_id=new.id and d.academy_id=school and v.active and d.released_at is null
          and lower(d.occupied)=new.lesson_date+new.start_time::time
          and upper(d.occupied)=lower(d.occupied)+make_interval(mins=>new.duration_minutes+v.buffer_minutes))
      then raise exception 'DISPATCH_REQUIRED'; end if;
  end if;
  return new;
end $$;
create trigger booking_dispatch_guard before update of status on public.bookings
  for each row when (old.status is distinct from new.status)
  execute function yata_private.dispatch_booking_change();

create function yata_private.dispatch_for_coach() returns jsonb
language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid();
begin
  if who is null then raise exception 'SIGN_IN_REQUIRED'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'vehicle',v.label,'model',v.model)
    order by b.lesson_date,b.start_time)
    from public.instructors i join public.bookings b on i.id=b.instructor_id
    join yata_private.academy_dispatch d on d.booking_id=b.id and d.released_at is null
    join yata_private.academy_vehicles v on v.id=d.vehicle_id and v.academy_id=d.academy_id
    join yata_private.instructor_academies l on l.instructor_id=i.id and l.academy_id=d.academy_id
    join yata_private.partner_academies a on a.id=d.academy_id
    where i.user_id=who and i.active and a.status='active' and a.registration_checked and a.insurance_checked
      and a.mou_signed_on<=b.lesson_date and (a.expires_on is null or a.expires_on>=b.lesson_date)
      and b.status in ('requested','confirmed') and b.lesson_date >= (now() at time zone 'Asia/Seoul')::date
    ),'[]'::jsonb);
end $$;

revoke all on function yata_private.dispatch_booking_change(),yata_private.dispatch_role(uuid) from public,anon,authenticated;
-- SQL-standard bodies bind private implementation names at creation. The client
-- needs no USAGE on the private schema and no base table privileges.
create function public.dispatch_schools() returns jsonb
language sql security invoker set search_path='' begin atomic
  select yata_private.dispatch_schools();
end;
revoke all on function public.dispatch_schools(),yata_private.dispatch_schools() from public,anon,authenticated;
grant execute on function public.dispatch_schools(),yata_private.dispatch_schools() to authenticated;

create function public.dispatch_week(school uuid, first_day date) returns jsonb
language sql security invoker set search_path='' begin atomic
  select yata_private.dispatch_week(school,first_day);
end;
revoke all on function public.dispatch_week(uuid,date),yata_private.dispatch_week(uuid,date) from public,anon,authenticated;
grant execute on function public.dispatch_week(uuid,date),yata_private.dispatch_week(uuid,date) to authenticated;

create function public.dispatch_member(school uuid, account uuid, duty_name text, expected uuid) returns void
language sql security invoker set search_path='' begin atomic
  select yata_private.dispatch_member(school,account,duty_name,expected);
end;
revoke all on function public.dispatch_member(uuid,uuid,text,uuid),yata_private.dispatch_member(uuid,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.dispatch_member(uuid,uuid,text,uuid),yata_private.dispatch_member(uuid,uuid,text,uuid) to authenticated;

create function public.dispatch_vehicle(school uuid, vehicle integer, display_label text, model_name text, gap integer, enabled boolean, expected uuid) returns void
language sql security invoker set search_path='' begin atomic
  select yata_private.dispatch_vehicle(school,vehicle,display_label,model_name,gap,enabled,expected);
end;
revoke all on function public.dispatch_vehicle(uuid,integer,text,text,integer,boolean,uuid),yata_private.dispatch_vehicle(uuid,integer,text,text,integer,boolean,uuid) from public,anon,authenticated;
grant execute on function public.dispatch_vehicle(uuid,integer,text,text,integer,boolean,uuid),yata_private.dispatch_vehicle(uuid,integer,text,text,integer,boolean,uuid) to authenticated;

create function public.dispatch_assign(school uuid, lesson uuid, vehicle integer, expected uuid, expected_state text) returns void
language sql security invoker set search_path='' begin atomic
  select yata_private.dispatch_assign(school,lesson,vehicle,expected,expected_state);
end;
revoke all on function public.dispatch_assign(uuid,uuid,integer,uuid,text),yata_private.dispatch_assign(uuid,uuid,integer,uuid,text) from public,anon,authenticated;
grant execute on function public.dispatch_assign(uuid,uuid,integer,uuid,text),yata_private.dispatch_assign(uuid,uuid,integer,uuid,text) to authenticated;

create function public.dispatch_for_coach() returns jsonb
language sql security invoker set search_path='' begin atomic
  select yata_private.dispatch_for_coach();
end;
revoke all on function public.dispatch_for_coach(),yata_private.dispatch_for_coach() from public,anon,authenticated;
grant execute on function public.dispatch_for_coach(),yata_private.dispatch_for_coach() to authenticated;


-- Check the installed objects before commit. Any failure rolls back the entire batch.
do $validate$
declare relation regclass; api regprocedure;
begin
  foreach relation in array array['yata_private.academy_members'::regclass,
    'yata_private.academy_vehicles'::regclass,'yata_private.academy_dispatch'::regclass] loop
    if not (select relrowsecurity from pg_class where oid=relation)
      or has_table_privilege('anon',relation,'select,insert,update,delete')
      or has_table_privilege('authenticated',relation,'select,insert,update,delete')
    then raise exception 'UNSAFE_ACADEMY_TABLE_ACCESS'; end if;
  end loop;
  foreach api in array array['public.dispatch_schools()'::regprocedure,
    'public.dispatch_week(uuid,date)'::regprocedure,'public.dispatch_for_coach()'::regprocedure,
    'public.dispatch_member(uuid,uuid,text,uuid)'::regprocedure,
    'public.dispatch_assign(uuid,uuid,integer,uuid,text)'::regprocedure,
    'public.dispatch_vehicle(uuid,integer,text,text,integer,boolean,uuid)'::regprocedure] loop
    if (select prosecdef from pg_proc where oid=api)
      or has_function_privilege('anon',api,'execute')
      or not has_function_privilege('authenticated',api,'execute')
    then raise exception 'UNSAFE_ACADEMY_FUNCTION_ACCESS'; end if;
  end loop;
  if exists(select 1 from yata_private.academy_members)
    or exists(select 1 from yata_private.academy_vehicles)
    or exists(select 1 from yata_private.academy_dispatch)
    then raise exception 'UNEXPECTED_INITIAL_DATA'; end if;
end $validate$;

notify pgrst, 'reload schema';
commit;
