-- YATA first lesson · requires academy_dispatch. One transaction; no historical DML.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';
do $check$
begin
  if to_regclass('yata_private.academy_dispatch') is null
     or to_regprocedure('public.create_booking_request(uuid,text,date,text,integer,text)') is null
     or not exists (select 1 from pg_trigger where tgrelid='public.bookings'::regclass and tgname='booking_dispatch_guard' and tgenabled in ('O','A'))
     or not exists (select 1 from pg_trigger where tgrelid='public.bookings'::regclass and tgname='booking_academy_confirm' and tgenabled in ('O','A'))
     or has_schema_privilege('authenticated','yata_private','usage')
     or has_schema_privilege('anon','yata_private','usage')
  then raise exception 'YATA_SCHEMA_CHECK_REQUIRED'; end if;
end $check$;

-- Keep each new signup receipt separate from editable profile metadata.
-- Only record explicit current versions. Earlier accounts remain untouched.
create table yata_private.signup_receipts (
  account_id uuid primary key references auth.users(id) on delete cascade,
  terms_version text not null, privacy_version text not null,
  recorded_at timestamptz not null default clock_timestamp()
);
alter table yata_private.signup_receipts enable row level security;
revoke all on table yata_private.signup_receipts from public,anon,authenticated;
create function yata_private.capture_signup_notice() returns trigger
language plpgsql security definer set search_path='' as $notice$
begin
  insert into yata_private.signup_receipts(account_id,terms_version,privacy_version)
    select u.id,u.raw_user_meta_data->>'terms_accepted',u.raw_user_meta_data->>'privacy_read'
    from auth.users u where u.id=new.id and u.raw_user_meta_data->>'terms_accepted'='2026-12-17'
      and u.raw_user_meta_data->>'privacy_read'='2026-12-17'
    on conflict(account_id) do nothing;
  return null;
end $notice$;
revoke all on function yata_private.capture_signup_notice() from public,anon,authenticated;
create trigger capture_signup_notice after insert on public.profiles
  for each row execute function yata_private.capture_signup_notice();

alter table yata_private.booking_academies
  add column disclosure_version text,
  add column disclosed_at timestamptz;

-- Existing verification data stays in the database during profile edits.
create function yata_private.save_teaching_profile(target_instructor_id uuid, profile_data jsonb)
returns void language plpgsql security definer set search_path='' as $profile$
declare saved text;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  select c.license_number into saved from public.instructors i join yata_private.instructor_credentials c
    on i.id=c.instructor_id and i.user_id=c.owner_id
    where i.id=target_instructor_id and i.user_id=auth.uid() for update of i,c;
  if not found then raise exception 'INSTRUCTOR_REQUIRED'; end if;
  perform public.yata_save_my_instructor(target_instructor_id,profile_data,saved);
end $profile$;
create function public.save_teaching_profile(target_instructor_id uuid, profile_data jsonb)
returns void language sql security invoker set search_path='' begin atomic
  select yata_private.save_teaching_profile(target_instructor_id,profile_data);
end;
revoke all on function public.save_teaching_profile(uuid,jsonb),yata_private.save_teaching_profile(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.save_teaching_profile(uuid,jsonb),yata_private.save_teaching_profile(uuid,jsonb) to authenticated;
revoke execute on function public.yata_save_my_instructor(uuid,jsonb,text) from public,anon,authenticated;

-- A new instructor has no agreed rate. Never rewrite existing instructor records here.
alter table public.instructors alter column base_price_2h set default 0;

-- A change of school invalidates the old offer but preserves the independent insurance check.
create function yata_private.reset_school_offer() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and new.academy_id is not distinct from old.academy_id then return null; end if;
  update public.instructors set active=false, base_price_2h=0
    where id=case when tg_op='DELETE' then old.instructor_id else new.instructor_id end;
  return null;
end $$;
revoke all on function yata_private.reset_school_offer() from public,anon,authenticated;
create trigger reset_school_offer after insert or update of academy_id or delete on yata_private.instructor_academies
  for each row execute function yata_private.reset_school_offer();

create or replace function public.admin_academy_overview() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or public.is_admin() is not true then raise exception 'ADMIN_REQUIRED'; end if;
 return jsonb_build_object('academies',(select coalesce(jsonb_agg(to_jsonb(a) order by a.name),'[]'::jsonb) from yata_private.partner_academies a),
 'instructors',(select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'area',i.area,'base_price_2h',i.base_price_2h,'academy_id',l.academy_id) order by i.name),'[]'::jsonb) from public.instructors i left join yata_private.instructor_academies l on l.instructor_id=i.id));
end $$;

create function yata_private.set_lesson_price(school uuid, coach uuid, expected integer, amount integer)
returns void language plpgsql security definer set search_path='' as $$
declare previous integer; today date:=timezone('Asia/Seoul',now())::date;
begin
  if auth.uid() is null or public.is_admin() is not true then raise exception 'ADMIN_REQUIRED'; end if;
  if amount is null or amount<=0 then raise exception 'INVALID_PRICE'; end if;
  select i.base_price_2h into previous from public.instructors i where i.id=coach for update;
  if not found or previous is distinct from expected then raise exception 'PRICE_STALE'; end if;
  perform 1 from yata_private.instructor_academies l join yata_private.partner_academies a on a.id=l.academy_id
    where l.instructor_id=coach and a.id=school and a.status='active' and a.registration_checked
      and a.insurance_checked and a.mou_signed_on<=today and (a.expires_on is null or a.expires_on>=today)
    for share of a,l;
  if not found then raise exception 'ACADEMY_UNAVAILABLE'; end if;
  if previous is distinct from amount and exists(select 1 from public.bookings b
    where b.instructor_id=coach and b.status='requested' and b.lesson_date+b.start_time::time>timezone('Asia/Seoul',now()))
  then raise exception 'PENDING_REQUESTS'; end if;
  update public.instructors set base_price_2h=amount where id=coach;
end $$;

create function public.set_lesson_price(school uuid, coach uuid, expected integer, amount integer)
returns void language sql security invoker set search_path='' begin atomic
  select yata_private.set_lesson_price(school,coach,expected,amount);
end;
revoke all on function public.set_lesson_price(uuid,uuid,integer,integer),yata_private.set_lesson_price(uuid,uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.set_lesson_price(uuid,uuid,integer,integer),yata_private.set_lesson_price(uuid,uuid,integer,integer) to authenticated;

-- Only project the three existing public schedule fields. No private school or fleet rows.
create function yata_private.bookable_lesson_times()
returns table(instructor_id uuid,lesson_date date,start_time text)
language sql stable security definer set search_path='' as $$
  select s.instructor_id,s.lesson_date,s.start_time from public.instructor_availability s
    join public.instructors i on i.id=s.instructor_id
    join yata_private.instructor_academies l on l.instructor_id=i.id
    join yata_private.partner_academies a on a.id=l.academy_id
    cross join lateral (select case when s.start_time ~ '^([01][0-9]|2[01]):[0-5][0-9](:00)?$'
      then s.lesson_date+s.start_time::time end as begins) t
    where s.is_available and i.active and i.dual_brake and i.insurance_verified
      and i.base_price_2h>0 and cardinality(i.specialties)>0 and cardinality(i.licenses)>0
      and a.status='active' and a.registration_checked and a.insurance_checked
      and a.mou_signed_on<=timezone('Asia/Seoul',now())::date and a.mou_signed_on<=s.lesson_date
      and (a.expires_on is null or s.lesson_date<=a.expires_on)
      and t.begins>timezone('Asia/Seoul',now())
      and not exists(select 1 from public.bookings b where b.instructor_id=i.id and b.lesson_date=s.lesson_date
        and b.status in ('requested','confirmed') and b.lesson_date+b.start_time::time<t.begins+interval '2 hours'
        and b.lesson_date+b.start_time::time+make_interval(mins=>b.duration_minutes)>t.begins)
      and exists(select 1 from yata_private.academy_vehicles v where v.academy_id=a.id and v.active and v.model=btrim(i.vehicle)
        and not exists(select 1 from yata_private.academy_dispatch d where d.vehicle_id=v.id and d.released_at is null
          and d.occupied && tsrange(t.begins,t.begins+make_interval(mins=>120+v.buffer_minutes),'[)')))
$$;
create function public.bookable_lesson_times()
returns table(instructor_id uuid,lesson_date date,start_time text)
language sql stable security invoker set search_path='' begin atomic
  select * from yata_private.bookable_lesson_times();
end;
revoke all on function public.bookable_lesson_times(),yata_private.bookable_lesson_times() from public,anon,authenticated;
grant execute on function public.bookable_lesson_times(),yata_private.bookable_lesson_times() to anon,authenticated;

-- The quote is exactly the public terms the learner saw. The existing booking function still
-- owns all time checks, user checks, conflict locks, amount calculation and the snapshot.
create function yata_private.request_priced_lesson(p_instructor_id uuid,p_lesson_type text,p_lesson_date date,
  p_start_time text,p_duration_minutes integer,p_pickup_text text,p_expected_amount integer,p_expected_academy jsonb,p_expected_vehicle text,p_disclosure_version text)
returns uuid language plpgsql security definer set search_path='' as $$
declare i public.instructors; terms jsonb; created uuid;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_disclosure_version is distinct from '2026-12-17' then raise exception 'DISCLOSURE_REQUIRED'; end if;
  select * into i from public.instructors where id=p_instructor_id and active for share;
  if not found then raise exception 'INSTRUCTOR_NOT_BOOKABLE'; end if;
  perform 1 from yata_private.instructor_academies l join yata_private.partner_academies a on l.academy_id=a.id
    where l.instructor_id=i.id for share of l,a;
  if not found then raise exception 'ACADEMY_UNAVAILABLE'; end if;
  terms:=public.get_booking_academy(i.id,null);
  if terms->>'booking_allowed' is distinct from 'true' then raise exception 'ACADEMY_UNAVAILABLE'; end if;
  if i.base_price_2h is distinct from p_expected_amount or terms is distinct from p_expected_academy
    or i.vehicle is distinct from p_expected_vehicle then raise exception 'OFFER_CHANGED'; end if;
  if not exists(select 1 from yata_private.bookable_lesson_times() s
    where s.instructor_id=i.id and s.lesson_date=p_lesson_date and s.start_time=p_start_time)
    then raise exception 'SLOT_UNAVAILABLE'; end if;
  created:=public.create_booking_request(i.id,p_lesson_type,p_lesson_date,p_start_time,p_duration_minutes,p_pickup_text);
  update yata_private.booking_academies set disclosure_version=p_disclosure_version,disclosed_at=clock_timestamp()
    where booking_id=created;
  if not found then raise exception 'ACADEMY_UNAVAILABLE'; end if;
  return created;
end $$;
create function public.request_priced_lesson(p_instructor_id uuid,p_lesson_type text,p_lesson_date date,
  p_start_time text,p_duration_minutes integer,p_pickup_text text,p_expected_amount integer,p_expected_academy jsonb,p_expected_vehicle text,p_disclosure_version text)
returns uuid language sql security invoker set search_path='' begin atomic
  select yata_private.request_priced_lesson(p_instructor_id,p_lesson_type,p_lesson_date,p_start_time,p_duration_minutes,
    p_pickup_text,p_expected_amount,p_expected_academy,p_expected_vehicle,p_disclosure_version);
end;
revoke all on function public.request_priced_lesson(uuid,text,date,text,integer,text,integer,jsonb,text,text),
  yata_private.request_priced_lesson(uuid,text,date,text,integer,text,integer,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.request_priced_lesson(uuid,text,date,text,integer,text,integer,jsonb,text,text),
  yata_private.request_priced_lesson(uuid,text,date,text,integer,text,integer,jsonb,text,text) to authenticated;
revoke execute on function public.create_booking_request(uuid,text,date,text,integer,text) from public,anon,authenticated;

-- Keep all existing validation and cancellation logic. Also cover the never-registered fleet.
create function yata_private.require_lesson_dispatch() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.lesson_date+new.start_time::time<=timezone('Asia/Seoul',clock_timestamp()) then raise exception 'LESSON_STARTED'; end if;
  if not exists(select 1 from yata_private.academy_dispatch d
    join yata_private.booking_academies ba on ba.booking_id=d.booking_id and ba.academy_id=d.academy_id
    join yata_private.academy_vehicles v on v.id=d.vehicle_id and v.academy_id=d.academy_id
    where d.booking_id=new.id and d.released_at is null and v.active)
    then raise exception 'DISPATCH_REQUIRED'; end if;
  return new;
end $$;
revoke all on function yata_private.require_lesson_dispatch() from public,anon,authenticated;
create trigger booking_dispatch_required before update of status on public.bookings
  for each row when (old.status='requested' and new.status='confirmed')
  execute function yata_private.require_lesson_dispatch();

create function yata_private.check_taught_minutes() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.bookings b where b.id=new.booking_id and new.minutes between 1 and b.duration_minutes)
  then raise exception 'INVALID_TEACHING_MINUTES'; end if;
  return new;
end $$;
revoke all on function yata_private.check_taught_minutes() from public,anon,authenticated;
create trigger check_taught_minutes before insert on public.lesson_logs
  for each row execute function yata_private.check_taught_minutes();
notify pgrst, 'reload schema';
commit;
