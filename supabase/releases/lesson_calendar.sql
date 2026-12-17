-- Install after lesson_rate_access.sql. New priced requests only.
begin;
set local lock_timeout='4s';
set local statement_timeout='25s';
do $check$
begin
  perform p.created_at from public.profiles p where false;
  perform b.created_at from public.bookings b where false;
  if to_regclass('yata_private.signup_receipts') is null
    or has_schema_privilege('authenticated','yata_private','usage')
    or has_schema_privilege('anon','yata_private','usage')
    or has_column_privilege('authenticated','public.instructors','base_price_2h','INSERT,UPDATE')
  then raise exception 'FIRST_LESSON_REQUIRED'; end if;
end $check$;

-- One physical vehicle per request, independent of school staff confirmation.
-- GiST covers concurrent desk entries and holds, including the drive to the next lesson.
create table yata_private.lesson_calendar (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null,
  vehicle_id integer not null,
  teacher_id uuid references public.instructors(id),
  booking_id uuid unique references public.bookings(id) on delete cascade,
  source text not null check(source in ('yata','phone','visit','maintenance')),
  occupied tsrange not null check(not isempty(occupied) and not lower_inf(occupied) and not upper_inf(occupied)),
  minutes int not null check(minutes between 1 and 1440),
  released_at timestamptz,
  foreign key (academy_id,vehicle_id) references yata_private.academy_vehicles(academy_id,id),
  check ((source='yata')=(booking_id is not null)),
  check ((source='maintenance')=(teacher_id is null)),
  exclude using gist (int4range(vehicle_id,vehicle_id,'[]') with &&, occupied with &&)
    where (released_at is null)
);
alter table yata_private.lesson_calendar enable row level security;
revoke all on yata_private.lesson_calendar from public,anon,authenticated;
create index calendar_school on yata_private.lesson_calendar(academy_id,vehicle_id);
create index calendar_teacher on yata_private.lesson_calendar(teacher_id);

-- Existing dispatch rows remain authoritative, including rows predating the calendar.
create function yata_private.car_free(car integer, period tsrange) returns boolean
language sql stable set search_path='' as $$
  select not exists(select 1 from yata_private.lesson_calendar c
    where c.vehicle_id=car and c.released_at is null and c.occupied && period)
    and not exists(select 1 from yata_private.academy_dispatch d
      where d.vehicle_id=car and d.released_at is null and d.occupied && period)
$$;

create function yata_private.reserve_lesson_car() returns trigger
language plpgsql security definer set search_path='' as $$
declare b public.bookings; model_name text; t timestamp; r tsrange; v yata_private.academy_vehicles;
begin
  select * into strict b from public.bookings where id=new.booking_id;
  if b.status<>'requested' then raise exception 'DISPATCH_STALE'; end if;
  select btrim(vehicle) into model_name from public.instructors where id=b.instructor_id for share;
  t:=b.lesson_date+b.start_time::time;
  if t<=timezone('Asia/Seoul',clock_timestamp()) then raise exception 'PAST_TIME'; end if;
  if exists(select 1 from yata_private.lesson_calendar where teacher_id=b.instructor_id and released_at is null
    and occupied && tsrange(t,t+make_interval(mins=>b.duration_minutes),'[)')) then raise exception 'SLOT_UNAVAILABLE'; end if;
  for v in select * from yata_private.academy_vehicles
    where academy_id=new.academy_id and model=model_name and active order by buffer_minutes,id for update
  loop
    r:=tsrange(t,t+make_interval(mins=>b.duration_minutes+v.buffer_minutes),'[)');
    if not yata_private.car_free(v.id,r) or exists(select 1 from yata_private.lesson_calendar x
        where x.teacher_id=b.instructor_id and x.released_at is null and x.occupied && r)
      then continue; end if;
    begin
      insert into yata_private.lesson_calendar(academy_id,vehicle_id,teacher_id,booking_id,source,occupied,minutes)
      values(new.academy_id,v.id,b.instructor_id,b.id,'yata',r,b.duration_minutes);
      return new;
    exception when exclusion_violation then
      -- A desk in another transaction obtained the car first. Try the next matching car.
      null;
    end;
  end loop;
  raise exception 'SLOT_UNAVAILABLE';
end $$;
create trigger reserve_lesson_car after update of disclosed_at on yata_private.booking_academies
  for each row when(old.disclosed_at is null and new.disclosed_at is not null)
  execute function yata_private.reserve_lesson_car();

-- The calendar follows assignment changes. Unassigning a pending request still holds capacity.
create function yata_private.follow_assignment() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.released_at is not null then return new; end if;
  if exists(select 1 from public.bookings b join yata_private.lesson_calendar x on x.teacher_id=b.instructor_id
    where b.id=new.booking_id and x.booking_id is distinct from b.id and x.released_at is null and x.occupied && new.occupied)
    then raise exception 'TEACHER_CONFLICT'; end if;
  insert into yata_private.lesson_calendar(academy_id,vehicle_id,teacher_id,booking_id,source,occupied,minutes)
    select new.academy_id,new.vehicle_id,b.instructor_id,b.id,'yata',new.occupied,b.duration_minutes
      from public.bookings b where b.id=new.booking_id
    on conflict (booking_id) do update set vehicle_id=excluded.vehicle_id,occupied=excluded.occupied;
  return new;
end $$;
create trigger follow_assignment after insert or update of vehicle_id,occupied,released_at on yata_private.academy_dispatch
  for each row execute function yata_private.follow_assignment();

create function yata_private.calendar_vehicle_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from yata_private.lesson_calendar where vehicle_id=new.id and released_at is null
    and upper(occupied)>timezone('Asia/Seoul',clock_timestamp())) then raise exception 'VEHICLE_IN_USE'; end if;
  return new;
end $$;
create trigger calendar_vehicle_guard before update of active on yata_private.academy_vehicles
  for each row when (old.active and not new.active) execute function yata_private.calendar_vehicle_guard();

create function yata_private.calendar_status() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.status='cancelled' then
    update yata_private.lesson_calendar set released_at=clock_timestamp()
      where booking_id=new.id and released_at is null;
  end if;
  return new;
end $$;
create trigger calendar_status before update of status on public.bookings
  for each row when(old.status is distinct from new.status) execute function yata_private.calendar_status();

revoke all on function yata_private.car_free(integer,tsrange),yata_private.reserve_lesson_car(),
  yata_private.follow_assignment(),yata_private.calendar_status(),yata_private.calendar_vehicle_guard()
  from public,anon,authenticated;

-- An advisory threshold only. A late request never changes booking or vehicle state.
create function yata_private.needs_reply(state text, received timestamptz, starts timestamp) returns boolean
language sql stable security invoker set search_path='' as $$
  select state='requested' and (received<=now()-interval '24 hours' or starts<=timezone('Asia/Seoul',now())+interval '2 hours')
$$;
revoke all on function yata_private.needs_reply(text,timestamptz,timestamp) from public,anon,authenticated;
create or replace function yata_private.bookable_lesson_times()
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
      and not exists(select 1 from yata_private.lesson_calendar x where x.teacher_id=i.id
        and x.released_at is null and x.occupied && tsrange(t.begins,t.begins+interval '2 hours','[)'))
      and exists(select 1 from yata_private.academy_vehicles v where v.academy_id=a.id and v.active
        and v.model=btrim(i.vehicle)
        and not exists(select 1 from yata_private.lesson_calendar x where x.teacher_id=i.id and x.released_at is null
          and x.occupied && tsrange(t.begins,t.begins+make_interval(mins=>120+v.buffer_minutes),'[)'))
        and yata_private.car_free(v.id,
          tsrange(t.begins,t.begins+make_interval(mins=>120+v.buffer_minutes),'[)')))
$$;

create or replace function yata_private.dispatch_week(school uuid, first_day date) returns jsonb
language plpgsql security definer set search_path='' as $$
declare access_level text:=yata_private.dispatch_role(school); info jsonb;
begin
  if first_day is null or not isfinite(first_day) then raise exception 'INVALID_WEEK'; end if;
  -- Deliberate projection: no learner ID, contact, pickup, private notes or contract data.
  select jsonb_build_object('duty',access_level,
    'teachers',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'model',btrim(i.vehicle)) order by i.name,i.id)
      from public.instructors i join yata_private.instructor_academies ia on ia.instructor_id=i.id
      where ia.academy_id=school),'[]'::jsonb),
    'blocks',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'source',c.source,'vehicle',c.vehicle_id,
      'teacherId',c.teacher_id,'day',to_char(lower(c.occupied),'YYYY-MM-DD'),'start',to_char(lower(c.occupied),'HH24:MI'),
      'minutes',c.minutes,'availableAt',to_char(upper(c.occupied),'YYYY-MM-DD HH24:MI')) order by lower(c.occupied),c.id)
      from yata_private.lesson_calendar c where c.academy_id=school and c.source<>'yata' and c.released_at is null
        and c.occupied && tsrange(first_day::timestamp,(first_day+7)::timestamp,'[)')),'[]'::jsonb),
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
      'held',case when d.vehicle_id is null and c.released_at is null then c.vehicle_id end,
      'delayed',yata_private.needs_reply(b.status::text,b.created_at,b.lesson_date+b.start_time::time),
      'availableAt',to_char(upper(coalesce(d.occupied,c.occupied)),'YYYY-MM-DD HH24:MI'))
      order by b.lesson_date,b.start_time,i.name,b.id)
      from yata_private.booking_academies ba join public.bookings b on b.id=ba.booking_id
      join public.instructors i on i.id=b.instructor_id
      left join yata_private.academy_dispatch d on d.booking_id=b.id and d.academy_id=school and d.released_at is null
      left join yata_private.lesson_calendar c on c.booking_id=b.id and c.academy_id=school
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


-- External appointments do not collect a name, phone number, pickup or payment.
create function yata_private.desk_block(school uuid, car integer, teacher uuid, service_day date,
  start_label text, length_minutes integer, channel text) returns void
language plpgsql security definer set search_path='' as $$
declare v yata_private.academy_vehicles; t timestamp; r tsrange; vehicle_model text;
begin
  perform yata_private.dispatch_role(school);
  if service_day is null or not isfinite(service_day) or start_label is null or start_label !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
     or length_minutes is null or length_minutes not between 1 and 1440
     or channel is null or channel not in ('phone','visit','maintenance')
     or ((channel='maintenance')<>(teacher is null)) then raise exception 'INVALID_BLOCK'; end if;
  t:=service_day+start_label::time;
  if t<date_trunc('minute',timezone('Asia/Seoul',clock_timestamp()))
    or t+make_interval(mins=>length_minutes)>(service_day+1)::timestamp then raise exception 'INVALID_BLOCK'; end if;
  perform 1 from yata_private.partner_academies a where a.id=school and a.status='active' and a.insurance_checked
    and a.registration_checked and a.mou_signed_on<=timezone('Asia/Seoul',now())::date
    and (a.expires_on is null or a.expires_on>=service_day) for share;
  if not found then raise exception 'ACADEMY_UNAVAILABLE'; end if;
  if teacher is not null then
    select btrim(i.vehicle) into vehicle_model from public.instructors i join yata_private.instructor_academies ia on ia.instructor_id=i.id
      where ia.academy_id=school and ia.instructor_id=teacher for update of i for share of ia;
    if not found then raise exception 'SCHOOL_ACCESS_DENIED'; end if;
  end if;
  select * into v from yata_private.academy_vehicles where id=car and academy_id=school and active for update;
  if not found or (teacher is not null and vehicle_model is distinct from v.model) then raise exception 'VEHICLE_MODEL_MISMATCH'; end if;
  r:=tsrange(t,t+make_interval(mins=>length_minutes+case when channel='maintenance' then 0 else v.buffer_minutes end),'[)');
  if not yata_private.car_free(car,r) then raise exception 'VEHICLE_CONFLICT'; end if;
  if teacher is not null and (exists(select 1 from public.bookings b where b.instructor_id=teacher and b.status in ('requested','confirmed')
    and tsrange(b.lesson_date+b.start_time::time,b.lesson_date+b.start_time::time+make_interval(mins=>b.duration_minutes),'[)') && r)
    or exists(select 1 from yata_private.lesson_calendar where teacher_id=teacher and released_at is null and occupied && r))
    then raise exception 'TEACHER_CONFLICT'; end if;
  insert into yata_private.lesson_calendar(academy_id,vehicle_id,teacher_id,source,occupied,minutes)
    values(school,car,teacher,channel,r,length_minutes);
exception when exclusion_violation then raise exception 'VEHICLE_CONFLICT';
end $$;

create function yata_private.release_desk_block(school uuid, entry uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform yata_private.dispatch_role(school);
  update yata_private.lesson_calendar set released_at=clock_timestamp()
    where id=entry and academy_id=school and source<>'yata' and released_at is null
      and upper(occupied)>timezone('Asia/Seoul',clock_timestamp());
  if not found then raise exception 'DISPATCH_STALE'; end if;
end $$;

create function public.desk_block(school uuid, car integer, teacher uuid, service_day date, start_label text, length_minutes integer, channel text) returns void
language sql security invoker set search_path='' begin atomic
  select yata_private.desk_block(school,car,teacher,service_day,start_label,length_minutes,channel);
end;
revoke all on function public.desk_block(uuid,integer,uuid,date,text,integer,text),yata_private.desk_block(uuid,integer,uuid,date,text,integer,text) from public,anon,authenticated;
grant execute on function public.desk_block(uuid,integer,uuid,date,text,integer,text),yata_private.desk_block(uuid,integer,uuid,date,text,integer,text) to authenticated;

create function public.release_desk_block(school uuid, entry uuid) returns void
language sql security invoker set search_path='' begin atomic
  select yata_private.release_desk_block(school,entry);
end;
revoke all on function public.release_desk_block(uuid,uuid),yata_private.release_desk_block(uuid,uuid) from public,anon,authenticated;
grant execute on function public.release_desk_block(uuid,uuid),yata_private.release_desk_block(uuid,uuid) to authenticated;

-- One optional district preference per account. No pickup or outbound message.
create table yata_private.lesson_interest (
  account_id uuid primary key references auth.users(id) on delete cascade,
  region text not null, topic text not null, period text not null,
  consent_version text not null default '2026-12-17.2',
  updated_at timestamptz not null default now()
);
create table yata_private.privacy_queue (
  id uuid primary key default gen_random_uuid(), account_id uuid references auth.users(id) on delete cascade not null,
  request_kind text not null check(request_kind in ('closure','erasure','access')),
  received_at timestamptz not null default now(), reviewed_at timestamptz, finished_at timestamptz,
  outcome text check(outcome in ('processed','retained')),
  check((finished_at is not null)=(outcome is not null))
);
create unique index privacy_one_open on yata_private.privacy_queue(account_id) where finished_at is null;
create index privacy_queue_account on yata_private.privacy_queue(account_id,received_at desc);
alter table yata_private.lesson_interest enable row level security;
alter table yata_private.privacy_queue enable row level security;
revoke all on yata_private.lesson_interest,yata_private.privacy_queue from public,anon,authenticated;

create function yata_private.set_lesson_interest(area text, purpose text, window_name text) returns void
language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid();
begin
  if who is null then raise exception 'AUTH_REQUIRED'; end if;
  if area is null and purpose is null and window_name is null then
    delete from yata_private.lesson_interest where account_id=who;
    return;
  end if;
  if area is null or length(area)>36 or area !~ '^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주) [가-힣]{1,10}[시군구]( [가-힣]{1,10}구)?$'
    or purpose is null or purpose not in ('장롱면허','초보운전','주차','차선변경','고속도로','야간운전')
    or window_name is null or window_name not in ('any','weekday_am','weekday_pm','weekend')
    then raise exception 'INVALID_INTEREST'; end if;
  insert into yata_private.lesson_interest(account_id,region,topic,period)
    values(who,area,purpose,window_name) on conflict(account_id) do update
      set region=excluded.region,topic=excluded.topic,period=excluded.period,consent_version=excluded.consent_version,updated_at=now();
end $$;

create function yata_private.submit_privacy_request(kind text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if kind is null or kind not in ('closure','erasure','access') then raise exception 'INVALID_KIND'; end if;
  insert into yata_private.privacy_queue(account_id,request_kind) values(auth.uid(),kind);
exception when unique_violation then raise exception 'ALREADY_PENDING';
end $$;

-- Record only manual review progress. This function never edits accounts or history.
create function yata_private.review_privacy_request(ticket uuid, step text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or public.is_admin() is not true then raise exception 'ADMIN_REQUIRED'; end if;
  if step='review' then
    update yata_private.privacy_queue set reviewed_at=now() where id=ticket and reviewed_at is null and finished_at is null;
  elsif step in ('processed','retained') then
    update yata_private.privacy_queue set outcome=step,finished_at=now() where id=ticket and reviewed_at is not null and finished_at is null;
  else raise exception 'INVALID_STEP'; end if;
  if not found then raise exception 'STALE_TICKET'; end if;
end $$;

-- A live personal inbox derived from the booking owner's data. No background mail or SMS.
create function yata_private.my_lesson_updates() returns jsonb
language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); interest yata_private.lesson_interest; matches jsonb:='[]'; result jsonb;
begin
  if who is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into interest from yata_private.lesson_interest where account_id=who;
  if found then
    select coalesce(jsonb_agg(x order by x.day,x.starts),'[]'::jsonb) into matches from (
      select i.id,i.name,i.area,t.lesson_date as day,t.start_time as starts
      from public.bookable_lesson_times() t join public.instructors i on i.id=t.instructor_id
      where exists(select 1 from unnest(i.specialties) skill where position(interest.topic in skill)>0 or position(skill in interest.topic)>0)
        and case interest.period when 'weekend' then extract(isodow from t.lesson_date)>=6
          when 'weekday_am' then extract(isodow from t.lesson_date)<=5 and t.start_time::time<time '12:00'
          when 'weekday_pm' then extract(isodow from t.lesson_date)<=5 and t.start_time::time>=time '12:00'
          else true end
        and exists(select 1 from public.instructor_service_regions r where r.instructor_id=i.id and r.active
          and split_part(r.region_name,' ',1) in (split_part(interest.region,' ',1),
            split_part(interest.region,' ',1)||'시',split_part(interest.region,' ',1)||'도',
            split_part(interest.region,' ',1)||'광역시',split_part(interest.region,' ',1)||'특별시',
            case split_part(interest.region,' ',1)
              when '충북' then '충청북도' when '충남' then '충청남도' when '전남' then '전라남도'
              when '전북' then '전북특별자치도' when '경남' then '경상남도' when '경북' then '경상북도'
              when '강원' then '강원특별자치도' when '제주' then '제주특별자치도' when '세종' then '세종특별자치시' end)
          and not exists(select 1 from unnest((string_to_array(trim(r.region_name),' '))[2:]) part
            where not exists(select 1 from unnest((string_to_array(interest.region,' '))[2:]) city
              where part=city or (length(city)>2 and part=left(city,-1)))))
      order by t.lesson_date,t.start_time,i.id limit 3
    ) x;
  end if;
  select jsonb_build_object('interest',case when interest.account_id is not null then to_jsonb(interest)-'account_id' end,
    'matches',matches,'privacy',(select to_jsonb(q)-'account_id'-'id' from yata_private.privacy_queue q
      where q.account_id=who order by q.received_at desc limit 1),
    'notices',coalesce((select jsonb_agg(z order by z.changed desc) from (
      select b.id,b.status,b.lesson_date as day,b.start_time as starts,b.lesson_type as topic,
        case when b.learner_id=who then 'learner' else 'teacher' end as audience,
        yata_private.needs_reply(b.status::text,b.created_at,b.lesson_date+b.start_time::time) as delayed,d.booking_id is not null as assigned,
        b.status='confirmed' and b.lesson_date+b.start_time::time>timezone('Asia/Seoul',now())
          and b.lesson_date+b.start_time::time<=timezone('Asia/Seoul',now())+interval '24 hours' as soon,
        greatest(b.created_at,d.assigned_at,(select max(e.occurred_at) from yata_private.booking_events e
          where e.booking_id=b.id and e.event_type='status_changed')) as changed
      from public.bookings b join public.instructors i on i.id=b.instructor_id
        join yata_private.lesson_calendar c on c.booking_id=b.id
        left join yata_private.academy_dispatch d on d.booking_id=b.id and d.released_at is null
      where b.learner_id=who or i.user_id=who
      order by changed desc,b.id limit 40
    ) z),'[]'::jsonb)) into result;
  return result;
end $$;

create function yata_private.ops_overview() returns jsonb
language plpgsql security definer set search_path='' as $$
declare today date:=timezone('Asia/Seoul',now())::date;
  cutoff timestamptz:=((today-29)::timestamp at time zone 'Asia/Seoul');
begin
  if auth.uid() is null or public.is_admin() is not true then raise exception 'ADMIN_REQUIRED'; end if;
  return jsonb_build_object(
    'members',(select count(*) from public.profiles),
    'newMembers',(select count(*) from public.profiles where created_at>=cutoff),
    'available',(select count(*) from public.bookable_lesson_times()),
    'upcoming',(select count(*) from public.bookings where lesson_date=today and status='confirmed'),
    'unassigned',(select count(*) from public.bookings b where status='requested' and b.lesson_date+b.start_time::time>timezone('Asia/Seoul',now())
      and not exists(select 1 from yata_private.academy_dispatch d where d.booking_id=b.id and d.released_at is null)),
    'urgent',(select count(*) from public.bookings b where yata_private.needs_reply(b.status::text,b.created_at,b.lesson_date+b.start_time::time)),
    'unresolved',(select count(*) from public.bookings where status in ('requested','confirmed')
      and lesson_date+start_time::time+make_interval(mins=>duration_minutes)<=timezone('Asia/Seoul',now())),
    'sales',(select jsonb_build_object('all',count(*),'confirmed',count(*) filter(where status in ('completed','confirmed')),
      'complete',count(*) filter(where status='completed'),'cancelled',count(*) filter(where status='cancelled'),
      
      'amount',coalesce(sum(amount) filter(where status='completed'),0)) from public.bookings b where b.created_at>=cutoff),
    'demand',coalesce((select jsonb_agg(d order by d.total desc,d.region,d.topic,d.period)
      from (select region,topic,period,count(*) total from yata_private.lesson_interest group by region,topic,period) d),'[]'::jsonb),
    'schools',coalesce((select jsonb_agg(s order by s.counts desc,s.name) from (
      select a.name,a.expires_on,a.status,count(b.id) counts,count(b.id) filter(where b.status='completed') as complete,
        coalesce(sum(b.amount) filter(where b.status='completed'),0) as amount
      from yata_private.partner_academies a left join yata_private.booking_academies ba on ba.academy_id=a.id
        left join public.bookings b on b.id=ba.booking_id and b.created_at>=cutoff
      group by a.id,a.name,a.expires_on,a.status) s),'[]'::jsonb),
    'pendingPrivacy',(select count(*) from yata_private.privacy_queue where finished_at is null),
    'requests',coalesce((select jsonb_agg(p order by p.received_at) from (
      select q.id,q.received_at,q.request_kind,q.reviewed_at,u.email from yata_private.privacy_queue q
        join auth.users u on u.id=q.account_id where q.finished_at is null order by q.received_at limit 50) p),'[]'::jsonb)
  );
end $$;

create function public.set_lesson_interest(area text, purpose text, window_name text) returns void
language sql security invoker set search_path='' begin atomic
  select yata_private.set_lesson_interest(area,purpose,window_name);
end;
revoke all on function public.set_lesson_interest(text,text,text),yata_private.set_lesson_interest(text,text,text) from public,anon,authenticated;
grant execute on function public.set_lesson_interest(text,text,text),yata_private.set_lesson_interest(text,text,text) to authenticated;

create function public.submit_privacy_request(kind text) returns void
language sql security invoker set search_path='' begin atomic
  select yata_private.submit_privacy_request(kind);
end;
revoke all on function public.submit_privacy_request(text),yata_private.submit_privacy_request(text) from public,anon,authenticated;
grant execute on function public.submit_privacy_request(text),yata_private.submit_privacy_request(text) to authenticated;

create function public.review_privacy_request(ticket uuid, step text) returns void
language sql security invoker set search_path='' begin atomic
  select yata_private.review_privacy_request(ticket,step);
end;
revoke all on function public.review_privacy_request(uuid,text),yata_private.review_privacy_request(uuid,text) from public,anon,authenticated;
grant execute on function public.review_privacy_request(uuid,text),yata_private.review_privacy_request(uuid,text) to authenticated;

create function public.my_lesson_updates() returns jsonb
language sql security invoker set search_path='' begin atomic
  select yata_private.my_lesson_updates();
end;
revoke all on function public.my_lesson_updates(),yata_private.my_lesson_updates() from public,anon,authenticated;
grant execute on function public.my_lesson_updates(),yata_private.my_lesson_updates() to authenticated;

create function public.ops_overview() returns jsonb
language sql security invoker set search_path='' begin atomic
  select yata_private.ops_overview();
end;
revoke all on function public.ops_overview(),yata_private.ops_overview() from public,anon,authenticated;
grant execute on function public.ops_overview(),yata_private.ops_overview() to authenticated;

create or replace function yata_private.capture_signup_notice() returns trigger
language plpgsql security definer set search_path='' as $notice$
begin
  insert into yata_private.signup_receipts(account_id,terms_version,privacy_version)
    select u.id,u.raw_user_meta_data->>'terms_accepted',u.raw_user_meta_data->>'privacy_read'
    from auth.users u where u.id=new.id and u.raw_user_meta_data->>'terms_accepted'='2026-12-17'
      and u.raw_user_meta_data->>'privacy_read' in ('2026-12-17','2026-12-17.2')
    on conflict(account_id) do nothing;
  return null;
end $notice$;

notify pgrst, 'reload schema';
commit;
