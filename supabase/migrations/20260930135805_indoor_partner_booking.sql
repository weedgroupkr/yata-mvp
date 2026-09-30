alter table yata_private.partner_academies add column service_type text not null default 'road' check(service_type in ('road','indoor'));
create or replace function public.admin_save_academy(academy_data jsonb, target_academy_id uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare a yata_private.partner_academies; result_id uuid;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 a.service_type:=coalesce(academy_data->>'service_type','road');
 if a.service_type not in ('road','indoor') then raise exception 'INVALID_SERVICE_TYPE'; end if;
 if target_academy_id is not null and exists(select 1 from yata_private.partner_academies where id=target_academy_id and service_type<>a.service_type) then raise exception 'SERVICE_TYPE_IMMUTABLE'; end if;
 a.name:=btrim(coalesce(academy_data->>'name','')); a.address:=btrim(coalesce(academy_data->>'address',''));
 a.public_phone:=btrim(coalesce(academy_data->>'public_phone','')); a.refund_policy:=btrim(coalesce(academy_data->>'refund_policy',''));
 a.contact_email:=btrim(coalesce(academy_data->>'contact_email','')); a.business_number:=btrim(coalesce(academy_data->>'business_number',''));
 a.notes:=coalesce(academy_data->>'notes',''); a.mou_signed_on:=nullif(academy_data->>'mou_signed_on','')::date;
 a.expires_on:=nullif(academy_data->>'expires_on','')::date; a.registration_checked:=coalesce((academy_data->>'registration_checked')::boolean,false);
 a.insurance_checked:=coalesce((academy_data->>'insurance_checked')::boolean,false); a.status:=coalesce(academy_data->>'status','draft');
 if length(a.name) not between 1 and 120 or length(a.address)>500 or length(a.refund_policy)>4000 or length(a.notes)>4000 or length(a.contact_email)>200 or length(a.public_phone)>50 or length(a.business_number)>30 then raise exception 'INVALID_ACADEMY'; end if;
 if a.status='active' and (a.mou_signed_on is null or a.mou_signed_on>(now() at time zone 'Asia/Seoul')::date or not a.registration_checked or not a.insurance_checked or a.address='' or a.public_phone='' or a.refund_policy='' or a.business_number='' or (a.expires_on is not null and a.expires_on<(now() at time zone 'Asia/Seoul')::date)) then raise exception 'ACADEMY_CHECKS_REQUIRED'; end if;
 if target_academy_id is null then
  insert into yata_private.partner_academies(service_type,name,address,public_phone,refund_policy,contact_email,business_number,notes,mou_signed_on,expires_on,registration_checked,insurance_checked,status,updated_by)
  values(a.service_type,a.name,a.address,a.public_phone,a.refund_policy,a.contact_email,a.business_number,a.notes,a.mou_signed_on,a.expires_on,a.registration_checked,a.insurance_checked,a.status,auth.uid()) returning id into result_id;
 else
  update yata_private.partner_academies set name=a.name,address=a.address,public_phone=a.public_phone,refund_policy=a.refund_policy,contact_email=a.contact_email,business_number=a.business_number,notes=a.notes,mou_signed_on=a.mou_signed_on,expires_on=a.expires_on,registration_checked=a.registration_checked,insurance_checked=a.insurance_checked,status=a.status,updated_at=now(),updated_by=auth.uid() where id=target_academy_id returning id into result_id;
  if result_id is null then raise exception 'ACADEMY_NOT_FOUND'; end if;
 end if;
 return result_id;
end $$;
create or replace function public.admin_assign_academy(target_instructor_id uuid,target_academy_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 perform 1 from public.instructors where id=target_instructor_id for update;
 if not found then raise exception 'INSTRUCTOR_NOT_FOUND'; end if;
 if target_academy_id is null then
  delete from yata_private.instructor_academies where instructor_id=target_instructor_id;
 else
  perform 1 from yata_private.partner_academies where id=target_academy_id and service_type='road';
  if not found then raise exception 'ACADEMY_NOT_FOUND'; end if;
  insert into yata_private.instructor_academies(instructor_id,academy_id,updated_by) values(target_instructor_id,target_academy_id,auth.uid())
  on conflict(instructor_id) do update set academy_id=excluded.academy_id,updated_by=auth.uid(),updated_at=now();
 end if;
end $$;
create table yata_private.indoor_programs (
 id uuid primary key default gen_random_uuid(), academy_id uuid not null references yata_private.partner_academies(id),
 title text not null check(length(title) between 1 and 120), description text not null default '' check(length(description)<=2000),
 duration_minutes integer not null check(duration_minutes between 15 and 480), price integer not null check(price between 0 and 10000000),
 active boolean not null default false, updated_at timestamptz not null default now()
);
create index indoor_program_academy_idx on yata_private.indoor_programs(academy_id);
create table yata_private.indoor_bookings (
 id uuid primary key default gen_random_uuid(), learner_id uuid not null references auth.users(id),
 program_id uuid not null references yata_private.indoor_programs(id), academy_id uuid not null references yata_private.partner_academies(id),
 request_key uuid not null, requested_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 lesson_date date not null, start_time time not null, duration_minutes integer not null, amount integer not null,
 program_title text not null, academy_name text not null, address text not null, public_phone text not null, refund_policy text not null,
 contact_phone text not null, status text not null default 'requested' check(status in ('requested','confirmed','completed','cancelled')),
 cancellation_requested boolean not null default false, resolution_note text not null default '',
 review_rating integer check(review_rating between 1 and 5), review_comment text check(length(review_comment) between 10 and 1000), reviewed_at timestamptz,
 unique(learner_id,request_key)
);
create index indoor_booking_program_idx on yata_private.indoor_bookings(program_id);
create index indoor_booking_academy_date_idx on yata_private.indoor_bookings(academy_id,lesson_date);
create unique index indoor_booking_duplicate_idx on yata_private.indoor_bookings(learner_id,program_id,lesson_date,start_time) where status in ('requested','confirmed');
alter table yata_private.indoor_programs enable row level security;
alter table yata_private.indoor_bookings enable row level security;
revoke all on yata_private.indoor_programs,yata_private.indoor_bookings from public,anon,authenticated;

create function public.indoor_catalog() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'academy_id',a.id,'academy_name',a.name,'address',a.address,'public_phone',a.public_phone,'refund_policy',a.refund_policy,'title',p.title,'description',p.description,'duration_minutes',p.duration_minutes,'price',p.price,'review_count',(select count(*) from yata_private.indoor_bookings b where b.program_id=p.id and b.review_rating is not null),'rating',(select round(avg(b.review_rating),1) from yata_private.indoor_bookings b where b.program_id=p.id)) order by a.name,p.title),'[]'::jsonb)
 from yata_private.indoor_programs p join yata_private.partner_academies a on a.id=p.academy_id
 where p.active and a.service_type='indoor' and a.status='active' and (a.expires_on is null or a.expires_on>=(now() at time zone 'Asia/Seoul')::date);
$$;
create function public.admin_indoor_programs() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(p) order by p.updated_at desc),'[]'::jsonb) from yata_private.indoor_programs p);
end $$;
create function public.admin_save_indoor_program(program_data jsonb,target_program_id uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare p yata_private.indoor_programs; result uuid;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 p.academy_id:=(program_data->>'academy_id')::uuid;p.title:=btrim(program_data->>'title');p.description:=coalesce(program_data->>'description','');p.duration_minutes:=(program_data->>'duration_minutes')::integer;p.price:=(program_data->>'price')::integer;p.active:=coalesce((program_data->>'active')::boolean,false);
 perform 1 from yata_private.partner_academies where id=p.academy_id and service_type='indoor' for share;
 if not found then raise exception 'INDOOR_ACADEMY_REQUIRED'; end if;
 if target_program_id is null then
 insert into yata_private.indoor_programs(academy_id,title,description,duration_minutes,price,active) values(p.academy_id,p.title,p.description,p.duration_minutes,p.price,p.active) returning id into result;
 else
 update yata_private.indoor_programs set title=p.title,description=p.description,duration_minutes=p.duration_minutes,price=p.price,active=p.active,updated_at=now() where id=target_program_id and academy_id=p.academy_id returning id into result;
 if result is null then raise exception 'PROGRAM_NOT_FOUND'; end if;
 end if;return result;
end $$;
create function public.request_indoor_booking(p_program_id uuid,p_date date,p_time time,p_phone text,p_request_key uuid,p_expected_price integer,p_expected_duration integer) returns uuid language plpgsql security definer set search_path='' as $$
declare p yata_private.indoor_programs;a yata_private.partner_academies;result uuid;
begin
 if auth.uid() is null then raise exception 'LOGIN_REQUIRED'; end if;
 -- Serialize a customer's requests; retries reuse the same UUID and cannot create duplicates.
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,431));
 select id into result from yata_private.indoor_bookings where learner_id=auth.uid() and request_key=p_request_key;
 if found then return result; end if;
 if p_request_key is null or p_date is null or p_time is null or p_date>(now() at time zone 'Asia/Seoul')::date+90 or (p_date+p_time) at time zone 'Asia/Seoul'<=now() or extract(second from p_time)<>0 or p_phone is null or p_phone !~ '^[0-9+ ()-]{8,30}$' then raise exception 'INVALID_REQUEST'; end if;
 if (select count(*) from yata_private.indoor_bookings where learner_id=auth.uid() and (status in ('requested','confirmed') or requested_at>now()-interval '1 day'))>=20 then raise exception 'REQUEST_LIMIT'; end if;
 select * into p from yata_private.indoor_programs where id=p_program_id for share;
 if not found or not p.active then raise exception 'PROGRAM_UNAVAILABLE'; end if;
 if p_expected_price is distinct from p.price or p_expected_duration is distinct from p.duration_minutes then raise exception 'PROGRAM_CHANGED';end if;
 select * into a from yata_private.partner_academies where id=p.academy_id for share;
 if a.status<>'active' or a.service_type<>'indoor' or (a.expires_on is not null and p_date>a.expires_on) then raise exception 'ACADEMY_UNAVAILABLE'; end if;
 insert into yata_private.indoor_bookings(learner_id,program_id,academy_id,request_key,lesson_date,start_time,duration_minutes,amount,program_title,academy_name,address,public_phone,refund_policy,contact_phone)
 values(auth.uid(),p.id,a.id,p_request_key,p_date,p_time,p.duration_minutes,p.price,p.title,a.name,a.address,a.public_phone,a.refund_policy,btrim(p_phone)) returning id into result;
 return result;
end $$;
create function public.my_indoor_bookings() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'LOGIN_REQUIRED'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(b) order by b.requested_at desc),'[]'::jsonb) from yata_private.indoor_bookings b where learner_id=auth.uid());
end $$;
create function public.admin_indoor_bookings(p_month date) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 if p_month is null or p_month<>date_trunc('month',p_month)::date then raise exception 'INVALID_MONTH'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(b) order by b.cancellation_requested desc,b.requested_at desc),'[]'::jsonb) from yata_private.indoor_bookings b where b.lesson_date>=p_month and b.lesson_date<p_month+interval '1 month');
end $$;
create function public.cancel_indoor_booking(target_booking_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare b yata_private.indoor_bookings;
begin
 if auth.uid() is null then raise exception 'LOGIN_REQUIRED'; end if;
 select * into b from yata_private.indoor_bookings where id=target_booking_id and learner_id=auth.uid() for update;
 if not found then raise exception 'BOOKING_ACCESS_DENIED'; end if;
 if b.status='cancelled' or b.cancellation_requested then return;end if;
 if b.status not in ('requested','confirmed') then raise exception 'INVALID_TRANSITION';end if;
 update yata_private.indoor_bookings set status=case when b.status='requested' then 'cancelled' else status end,cancellation_requested=b.status='confirmed',updated_at=now() where id=b.id;
end $$;
create function public.admin_update_indoor_booking(target_booking_id uuid,p_status text,p_note text default '') returns void language plpgsql security definer set search_path='' as $$
declare b yata_private.indoor_bookings;a yata_private.partner_academies;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 select * into b from yata_private.indoor_bookings where id=target_booking_id for update;
 if not found then raise exception 'BOOKING_NOT_FOUND';end if;
 if p_status=b.status then return;end if;
 if p_status is null or not ((b.status='requested' and p_status in ('confirmed','cancelled')) or (b.status='confirmed' and p_status in ('completed','cancelled'))) then raise exception 'INVALID_TRANSITION'; end if;
 if p_note is null or length(p_note)>1000 or (p_status='cancelled' and length(btrim(p_note))<2) then raise exception 'NOTE_REQUIRED';end if;
 if p_status='confirmed' then
 select * into a from yata_private.partner_academies where id=b.academy_id for share;
 if a.status<>'active' or (a.expires_on is not null and b.lesson_date>a.expires_on) then raise exception 'ACADEMY_UNAVAILABLE';end if;
 if (b.lesson_date+b.start_time) at time zone 'Asia/Seoul'<=now() then raise exception 'PAST_SLOT';end if;
 end if;
 if p_status='completed' and (b.cancellation_requested or ((b.lesson_date+b.start_time) at time zone 'Asia/Seoul')+make_interval(mins=>b.duration_minutes)>now()) then raise exception 'COMPLETION_NOT_ALLOWED';end if;
 update yata_private.indoor_bookings set status=p_status,resolution_note=btrim(p_note),cancellation_requested=false,updated_at=now() where id=b.id;
end $$;
create function public.review_indoor_booking(target_booking_id uuid,p_rating integer,p_comment text) returns void language plpgsql security definer set search_path='' as $$
declare b yata_private.indoor_bookings;
begin
 if auth.uid() is null then raise exception 'LOGIN_REQUIRED';end if;
 select * into b from yata_private.indoor_bookings where id=target_booking_id and learner_id=auth.uid() for update;
 if not found then raise exception 'BOOKING_ACCESS_DENIED';end if;
 if b.status<>'completed' or b.review_rating is not null then raise exception 'REVIEW_NOT_ALLOWED';end if;
 if p_rating is null or p_rating not between 1 and 5 or p_comment is null or length(btrim(p_comment)) not between 10 and 1000 then raise exception 'INVALID_REVIEW';end if;
 update yata_private.indoor_bookings set review_rating=p_rating,review_comment=btrim(p_comment),reviewed_at=now() where id=b.id;
end $$;
revoke all on function public.indoor_catalog(),public.admin_indoor_programs(),public.admin_save_indoor_program(jsonb,uuid),public.request_indoor_booking(uuid,date,time,text,uuid,integer,integer),public.my_indoor_bookings(),public.admin_indoor_bookings(date),public.cancel_indoor_booking(uuid),public.admin_update_indoor_booking(uuid,text,text),public.review_indoor_booking(uuid,integer,text) from public,anon,authenticated;
grant execute on function public.indoor_catalog() to anon,authenticated;
grant execute on function public.admin_indoor_programs(),public.admin_save_indoor_program(jsonb,uuid),public.request_indoor_booking(uuid,date,time,text,uuid,integer,integer),public.my_indoor_bookings(),public.admin_indoor_bookings(date),public.cancel_indoor_booking(uuid),public.admin_update_indoor_booking(uuid,text,text),public.review_indoor_booking(uuid,integer,text) to authenticated;
