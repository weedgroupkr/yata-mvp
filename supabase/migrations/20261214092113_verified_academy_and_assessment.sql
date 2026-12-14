-- Preserve past bookings and snapshots. Only new requests and confirmations
-- need the current provider, instructor, agreed terms and lesson-day checks.
create or replace function yata_private.snapshot_booking_academy()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  a yata_private.partner_academies;
  i public.instructors;
begin
  select * into i from public.instructors where id=new.instructor_id for share;
  if not found or i.active is not true or i.insurance_verified is not true
    or i.dual_brake is not true or coalesce(cardinality(i.licenses),0)=0
    or coalesce(i.base_price_2h,0)<=0 or new.amount is distinct from i.base_price_2h
    or (new.lesson_type=any(i.specialties)) is not true
  then raise exception 'INSTRUCTOR_NOT_BOOKABLE'; end if;

  select p.* into a from yata_private.partner_academies p
    join yata_private.instructor_academies l on l.academy_id=p.id
    where l.instructor_id=new.instructor_id for share of p,l;
  if not found or a.status<>'active' or a.registration_checked is not true
    or a.insurance_checked is not true or a.mou_signed_on is null
    or new.lesson_date is null or a.mou_signed_on>new.lesson_date
    or (a.expires_on is not null and new.lesson_date>a.expires_on)
  then raise exception 'ACADEMY_UNAVAILABLE'; end if;

  if tg_op='INSERT' then
    insert into yata_private.booking_academies(booking_id,academy_id,name,address,public_phone,refund_policy)
    values(new.id,a.id,a.name,a.address,a.public_phone,a.refund_policy);
  elsif not exists (
    select 1 from yata_private.booking_academies b
    where b.booking_id=new.id and b.academy_id=a.id and b.refund_policy=a.refund_policy
      and b.name=a.name and b.address=a.address and b.public_phone=a.public_phone
  ) then raise exception 'ACADEMY_UNAVAILABLE'; end if;
  return new;
end $$;

create trigger booking_academy_confirm before update of status on public.bookings
for each row when (old.status='requested' and new.status='confirmed')
execute function yata_private.snapshot_booking_academy();

-- NULL is reserved for a visibility-only pause. Lock first to preserve the
-- actual latest insurance decision rather than a possibly stale client value.
create or replace function public.admin_review_instructor(
  target_instructor_id uuid, verified_insurance boolean, publish boolean
) returns void language plpgsql security definer set search_path='' as $$
declare
  i public.instructors;
  today date:=(now() at time zone 'Asia/Seoul')::date;
begin
  if auth.uid() is null or public.is_admin() is not true then raise exception 'ADMIN_REQUIRED'; end if;
  select * into i from public.instructors where id=target_instructor_id for update;
  if not found then raise exception 'INSTRUCTOR_NOT_FOUND'; end if;
  if publish is true then
    if i.insurance_verified is not true or verified_insurance is not true
      or i.dual_brake is not true or coalesce(cardinality(i.licenses),0)=0
      or coalesce(cardinality(i.specialties),0)=0 or coalesce(i.base_price_2h,0)<=0
    then raise exception 'INSTRUCTOR_NOT_BOOKABLE'; end if;
    perform 1 from yata_private.partner_academies a
      join yata_private.instructor_academies l on l.academy_id=a.id
      where l.instructor_id=i.id and a.status='active' and a.registration_checked and a.insurance_checked
        and a.mou_signed_on<=today and (a.expires_on is null or a.expires_on>=today)
      for share of a,l;
    if not found then raise exception 'ACADEMY_UNAVAILABLE'; end if;
  end if;
  update public.instructors set insurance_verified=coalesce(verified_insurance,i.insurance_verified),
    active=(publish is true) where id=i.id;
end $$;
revoke all on function public.admin_review_instructor(uuid,boolean,boolean) from public,anon;
grant execute on function public.admin_review_instructor(uuid,boolean,boolean) to authenticated;

-- A note can stand alone. Only explicitly assessed skills get a row.
create or replace function public.create_lesson_log(
  target_booking_id uuid, lesson_minutes integer, note_text text, next_goal_text text, skills jsonb
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  b public.bookings;
  log_id uuid;
  item jsonb;
  score_value numeric;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  select bk.* into b from public.bookings bk join public.instructors i on i.id=bk.instructor_id
    where bk.id=target_booking_id and i.user_id=auth.uid() and bk.status='completed' for update of bk;
  if not found then raise exception 'COMPLETED_LESSON_REQUIRED'; end if;
  if lesson_minutes is null or lesson_minutes not between 1 and 720
    or nullif(btrim(note_text),'') is null then raise exception 'INVALID_LESSON'; end if;
  if jsonb_typeof(skills) is distinct from 'array' then raise exception 'INVALID_SKILLS'; end if;
  if jsonb_array_length(skills)>6 or jsonb_array_length(skills)<>(
    select count(distinct s->>'skill_key') from jsonb_array_elements(skills) s
  ) then raise exception 'INVALID_SKILLS'; end if;
  if exists(select 1 from public.lesson_logs where booking_id=b.id)
    then raise exception '이미 이 수업의 Logbook이 저장되어 있습니다.'; end if;
  insert into public.lesson_logs(booking_id,learner_id,instructor_id,minutes,instructor_note,next_goal)
    values(b.id,b.learner_id,b.instructor_id,lesson_minutes,btrim(note_text),nullif(btrim(next_goal_text),''))
    returning id into log_id;
  for item in select * from jsonb_array_elements(skills) loop
    if coalesce(item->>'skill_key','') not in
      ('basic_control','lane_keeping','lane_change','parking','highway','night_driving')
      or jsonb_typeof(item->'score') is distinct from 'number' then raise exception 'INVALID_SKILLS'; end if;
    score_value:=(item->>'score')::numeric;
    if score_value not between 0 and 100 or score_value<>trunc(score_value)
      then raise exception 'INVALID_SKILLS'; end if;
    insert into public.skill_progress(lesson_log_id,skill_key,score)
      values(log_id,item->>'skill_key',score_value::integer);
  end loop;
  return log_id;
end $$;
revoke all on function public.create_lesson_log(uuid,integer,text,text,jsonb) from public,anon;
grant execute on function public.create_lesson_log(uuid,integer,text,text,jsonb) to authenticated;
