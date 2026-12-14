BEGIN;
do $$
declare
  coach uuid:=gen_random_uuid(); learner uuid:=gen_random_uuid(); admin_id uuid:=gen_random_uuid();
  inst uuid; partner uuid; request_id uuid; log_id uuid; old_id uuid;
  today date:=(now() at time zone 'Asia/Seoul')::date;
  invalid jsonb;
begin
  assert current_setting('yata.fixture',true)='isolated';
  assert not has_function_privilege('anon','public.create_lesson_log(uuid,integer,text,text,jsonb)','execute');
  assert not has_function_privilege('anon','public.admin_review_instructor(uuid,boolean,boolean)','execute');
  insert into auth.users(id) values(coach),(learner),(admin_id);
  insert into public.admin_users(user_id) values(admin_id);
  insert into public.instructors(user_id,name,area,specialties,licenses,vehicle,dual_brake,insurance_verified,active,base_price_2h)
    values(coach,'QA','서울 강남구',array['주차'],array['2종 보통'],'Fixture',true,true,true,90000) returning id into inst;
  insert into public.instructor_availability(instructor_id,lesson_date,start_time,is_available)
    values(inst,today+2,'10:00',true);
  perform set_config('request.jwt.claim.sub',learner::text,true);
  begin perform public.create_booking_request(inst,'주차',today+2,'10:00',120,'Test');
    assert false,'unlinked booking'; exception when raise_exception then assert sqlerrm='ACADEMY_UNAVAILABLE'; end;
  begin perform public.admin_review_instructor(inst,true,true);
    assert false,'learner publishing'; exception when raise_exception then assert sqlerrm='ADMIN_REQUIRED'; end;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform public.admin_review_instructor(inst,null,false);
  assert (select not active and insurance_verified from public.instructors where id=inst);
  begin perform public.admin_review_instructor(inst,true,true);
    assert false,'unlinked publication'; exception when raise_exception then assert sqlerrm='ACADEMY_UNAVAILABLE'; end;
  insert into yata_private.partner_academies(name,mou_signed_on,registration_checked,insurance_checked,status,expires_on)
    values('Partner',today-3,true,true,'active',today+2) returning id into partner;
  perform public.admin_assign_academy(inst,partner);
  perform public.admin_review_instructor(inst,true,true);
  perform set_config('request.jwt.claim.sub',learner::text,true);
  begin perform public.create_booking_request(inst,'야간운전',today+2,'10:00',120,'Test');
    assert false,'topic mismatch'; exception when raise_exception then assert sqlerrm='INSTRUCTOR_NOT_BOOKABLE'; end;
  assert not exists(select 1 from public.bookings where instructor_id=inst);
  request_id:=public.create_booking_request(inst,'주차',today+2,'10:00',120,'Test');
  perform set_config('request.jwt.claim.sub',coach::text,true);
  update yata_private.partner_academies set expires_on=today+1 where id=partner;
  begin perform public.instructor_transition_booking(request_id,'confirmed');
    assert false,'expired on lesson day'; exception when raise_exception then assert sqlerrm='ACADEMY_UNAVAILABLE'; end;
  update yata_private.partner_academies set expires_on=today+2,refund_policy='Changed' where id=partner;
  begin perform public.instructor_transition_booking(request_id,'confirmed');
    assert false,'changed agreement'; exception when raise_exception then assert sqlerrm='ACADEMY_UNAVAILABLE'; end;
  update yata_private.partner_academies set refund_policy='' where id=partner;
  perform public.instructor_transition_booking(request_id,'confirmed');
  assert (select status='confirmed' from public.bookings where id=request_id);
  insert into public.bookings(learner_id,instructor_id,lesson_type,lesson_date,start_time,duration_minutes,pickup_text,amount,status)
    values(learner,inst,'주차',today-1,'12:00',120,'Test',90000,'completed') returning id into old_id;
  perform set_config('request.jwt.claim.sub',learner::text,true);
  begin perform public.create_lesson_log(old_id,120,'Note','','[]');
    assert false,'wrong teacher'; exception when raise_exception then assert sqlerrm='COMPLETED_LESSON_REQUIRED'; end;
  perform set_config('request.jwt.claim.sub',coach::text,true);
  for invalid in select value from jsonb_array_elements('[
    [{"skill_key":"parking","score":50},{"skill_key":"parking","score":60}],
    [{"skill_key":"unknown","score":80}],[{"skill_key":"parking","score":null}],
    [{"skill_key":"parking","score":101}],[{"skill_key":"parking","score":50.5}],
    [{"skill_key":"parking","score":"50"}],{}
  ]') loop
    begin perform public.create_lesson_log(old_id,120,'Note','',invalid);
      assert false,'invalid score accepted'; exception when raise_exception then assert sqlerrm='INVALID_SKILLS'; end;
  end loop;
  log_id:=public.create_lesson_log(old_id,120,'Note','','[{"skill_key":"parking","score":0}]');
  assert (select count(*)=1 and max(score)=0 from public.skill_progress where lesson_log_id=log_id);
  begin perform public.create_lesson_log(old_id,120,'Again','','[]');
    assert false,'duplicate log'; exception when raise_exception then assert sqlerrm like '이미 이 수업%'; end;
  insert into public.bookings(learner_id,instructor_id,lesson_type,lesson_date,start_time,duration_minutes,pickup_text,amount,status)
    values(learner,inst,'주차',today-2,'12:00',120,'Test',90000,'completed') returning id into old_id;
  log_id:=public.create_lesson_log(old_id,120,'Note only','','[]');
  assert not exists(select 1 from public.skill_progress where lesson_log_id=log_id);
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform public.admin_review_instructor(inst,false,false);
  assert (select not active and not insurance_verified from public.instructors where id=inst);
end $$;
ROLLBACK;
