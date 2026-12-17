BEGIN;
do $test$
declare
  admin_id uuid:=gen_random_uuid(); learner uuid:=gen_random_uuid(); coach uuid:=gen_random_uuid();
  i uuid; school uuid; b uuid; past uuid; v integer; quote jsonb; wrong jsonb;
  today date:=timezone('Asia/Seoul',now())::date;
begin
  assert current_setting('yata.fixture',true)='isolated';
  assert not has_function_privilege('authenticated','public.create_booking_request(uuid,text,date,text,integer,text)','execute');
  assert not has_function_privilege('anon','public.request_priced_lesson(uuid,text,date,text,integer,text,integer,jsonb,text,text)','execute');
  assert has_function_privilege('anon','public.bookable_lesson_times()','execute');
  insert into auth.users(id,email_confirmed_at) values(admin_id,now()),(learner,now()),(coach,now());
  assert not exists(select 1 from yata_private.signup_receipts where account_id=learner);
  insert into auth.users(id,raw_user_meta_data) values(gen_random_uuid(),'{"terms_accepted":"2026-12-17","privacy_read":"2026-12-17"}'::jsonb);
  assert (select count(*)=1 from yata_private.signup_receipts);
  assert not has_table_privilege('authenticated','yata_private.signup_receipts','select');
  insert into public.admin_users(user_id) values(admin_id);
  insert into public.instructors(user_id,name,area,active,insurance_verified,dual_brake,specialties,licenses,vehicle)
    values(coach,'Coach','Test',false,true,true,array['주차'],array['2종'],'Model') returning id into i;
  assert (select base_price_2h=0 from public.instructors where id=i);
  insert into yata_private.partner_academies(name,address,public_phone,refund_policy,status,
    registration_checked,insurance_checked,mou_signed_on,expires_on)
    values ('Test','QA','000','A','active',true,true,today-5,today+2) returning id into school;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform public.admin_assign_academy(i,school);
  begin perform public.admin_review_instructor(i,true,true); assert false,'no agreed rate';
    exception when raise_exception then assert sqlerrm='INSTRUCTOR_NOT_BOOKABLE'; end;
  perform set_config('request.jwt.claim.sub',learner::text,true);
  begin perform public.set_lesson_price(school,i,0,80000); assert false,'learner cannot price';
    exception when raise_exception then assert sqlerrm='ADMIN_REQUIRED'; end;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform public.set_lesson_price(school,i,0,90000);
  begin perform public.set_lesson_price(school,i,0,99000); assert false,'stale editor';
    exception when raise_exception then assert sqlerrm='PRICE_STALE'; end;
  perform public.admin_review_instructor(i,true,true);
  insert into yata_private.instructor_credentials(instructor_id,owner_id,license_number) values(i,coach,'EXISTING');
  perform set_config('request.jwt.claim.sub',coach::text,true);
  perform public.save_teaching_profile(i,'{"name":"Coach","area":"Test","vehicle":"Model","specialties":["주차"],"licenses":["2종"],"dual_brake":true}'::jsonb);
  assert (select license_number='EXISTING' from yata_private.instructor_credentials where instructor_id=i);
  assert (select active and insurance_verified from public.instructors where id=i);
  insert into public.instructor_availability(instructor_id,lesson_date,start_time,is_available)
    values(i,today+2,'10:00',true),(i,today+3,'10:00',true);
  insert into public.bookings(learner_id,instructor_id,lesson_type,lesson_date,start_time,duration_minutes,pickup_text,amount,status)
    values(learner,i,'주차',today+1,'10:00',120,'Test',90000,'requested') returning id into b;
  perform set_config('request.jwt.claim.sub',coach::text,true);
  begin perform public.instructor_transition_booking(b,'confirmed'); assert false,'empty fleet';
    exception when raise_exception then assert sqlerrm='DISPATCH_REQUIRED'; end;
  assert not exists(select 1 from public.bookable_lesson_times() where instructor_id=i);
  perform public.instructor_transition_booking(b,'cancelled');
  insert into public.bookings(learner_id,instructor_id,lesson_type,lesson_date,start_time,duration_minutes,pickup_text,amount,status)
    values(learner,i,'주차',today-1,'14:00',120,'Test',90000,'requested') returning id into past;
  begin perform public.instructor_transition_booking(past,'confirmed'); assert false,'late confirmation';
    exception when raise_exception then assert sqlerrm='LESSON_STARTED'; end;
  perform public.instructor_transition_booking(past,'cancelled');
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform public.dispatch_vehicle(school,null,'01','Model',20,true,null);
  select id into v from yata_private.academy_vehicles where academy_id=school;
  perform public.dispatch_vehicle(school,v,null,null,null,false,(select revision from yata_private.academy_vehicles where id=v));
  assert not exists(select 1 from public.bookable_lesson_times() where instructor_id=i);
  perform public.dispatch_vehicle(school,v,null,null,null,true,(select revision from yata_private.academy_vehicles where id=v));
  assert (select count(*)=1 from public.bookable_lesson_times() where instructor_id=i);
  assert (select lesson_date=today+2 from public.bookable_lesson_times() where instructor_id=i);
  perform set_config('request.jwt.claim.sub',learner::text,true);
  quote:=public.get_booking_academy(i,null);
  begin perform public.request_priced_lesson(i,'주차',today+2,'10:00',120,'Test',90000,quote,'Model',null); assert false;
    exception when raise_exception then assert sqlerrm='DISCLOSURE_REQUIRED'; end;
  wrong:=quote||'{"refund_policy":"OLD"}'::jsonb;
  begin perform public.request_priced_lesson(i,'주차',today+2,'10:00',120,'Test',80000,quote,'Model','2026-12-17'); assert false;
    exception when raise_exception then assert sqlerrm='OFFER_CHANGED'; end;
  begin perform public.request_priced_lesson(i,'주차',today+2,'10:00',120,'Test',90000,wrong,'Model','2026-12-17'); assert false;
    exception when raise_exception then assert sqlerrm='OFFER_CHANGED'; end;
  begin perform public.request_priced_lesson(i,'주차',today+3,'10:00',120,'Test',90000,quote,'Model','2026-12-17'); assert false;
    exception when raise_exception then assert sqlerrm='SLOT_UNAVAILABLE'; end;
  b:=public.request_priced_lesson(i,'주차',today+2,'10:00',120,'Test',90000,quote,'Model','2026-12-17');
  assert not exists(select 1 from public.bookable_lesson_times() where instructor_id=i);
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  begin perform public.set_lesson_price(school,i,90000,99000); assert false;
    exception when raise_exception then assert sqlerrm='PENDING_REQUESTS'; end;
  assert (select disclosure_version='2026-12-17' and disclosed_at is not null from yata_private.booking_academies where booking_id=b);
  perform public.dispatch_assign(school,b,v,null,'requested');
  perform set_config('request.jwt.claim.sub',coach::text,true);
  perform public.instructor_transition_booking(b,'confirmed');
  assert (select status='confirmed' and amount=90000 from public.bookings where id=b);
  perform public.instructor_transition_booking(b,'cancelled');
  assert (select released_at is not null from yata_private.academy_dispatch where booking_id=b);
  insert into public.bookings(learner_id,instructor_id,lesson_type,lesson_date,start_time,duration_minutes,pickup_text,amount,status)
    values(learner,i,'주차',today-1,'09:00',120,'QA',90000,'completed') returning id into past;
  begin perform public.create_lesson_log(past,121,'Notes',null,'[]'); assert false;
    exception when raise_exception then assert sqlerrm='INVALID_TEACHING_MINUTES'; end;
  perform public.create_lesson_log(past,100,'Notes',null,'[]');
  assert (select minutes=100 from public.lesson_logs where booking_id=past);
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform public.admin_assign_academy(i,null);
  assert (select not active and insurance_verified and base_price_2h=0 from public.instructors where id=i);
end $test$;
set local role anon;
select count(*) from public.bookable_lesson_times();
reset role;
ROLLBACK;
