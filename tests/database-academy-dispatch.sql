BEGIN;
-- Test-only synthetic accounts. Never run the fixture on a production database.
do $$
declare
  manager uuid:=gen_random_uuid(); clerk uuid:=gen_random_uuid(); learner uuid:=gen_random_uuid();
  admin_id uuid:=gen_random_uuid(); coach uuid:=gen_random_uuid(); coach2 uuid:=gen_random_uuid();
  ia uuid; ib uuid; other uuid; school uuid; a uuid; b uuid; c uuid; d uuid;
  tomorrow date:=(now() at time zone 'Asia/Seoul')::date+1;
begin
  if current_setting('yata.fixture',true) is distinct from 'isolated' then raise exception 'Fixture only'; end if;
  assert not has_table_privilege('authenticated','yata_private.academy_dispatch','select');
  insert into auth.users(id,email_confirmed_at) values(manager,now()),(clerk,now()),(admin_id,now()),(learner,null),(coach,now()),(coach2,now());
  insert into public.admin_users(user_id) values(admin_id);
  insert into yata_private.partner_academies(name,status,registration_checked,insurance_checked,mou_signed_on)
    values('A','active',true,true,tomorrow-3) returning id into school;
  insert into yata_private.partner_academies(name,status,registration_checked,insurance_checked,mou_signed_on)
    values('B','active',true,true,tomorrow-3) returning id into other;
  insert into public.instructors(user_id,name,area,specialties,licenses,vehicle,dual_brake,insurance_verified,active,base_price_2h)
    values(coach,'A','Seoul',array['주차'],array['2종'],'Car',true,true,true,70000) returning id into ia;
  insert into public.instructors(user_id,name,area,specialties,licenses,vehicle,dual_brake,insurance_verified,active,base_price_2h)
    values(coach2,'B','Seoul',array['주차'],array['2종'],'Car',true,true,true,70000) returning id into ib;
  insert into yata_private.instructor_academies(instructor_id,academy_id) values(ia,school),(ib,school);
  perform set_config('request.jwt.claim.sub',learner::text,true);
  insert into public.bookings(learner_id,instructor_id,lesson_type,lesson_date,start_time,duration_minutes,pickup_text,amount,status)
    values(learner,ia,'주차',tomorrow,'10:00',120,'Do not disclose',70000,'requested') returning id into a;
  insert into public.bookings(learner_id,instructor_id,lesson_type,lesson_date,start_time,duration_minutes,pickup_text,amount,status)
    values(learner,ib,'주차',tomorrow,'12:00',120,'Do not disclose',70000,'requested') returning id into b;
  insert into public.bookings(learner_id,instructor_id,lesson_type,lesson_date,start_time,duration_minutes,pickup_text,amount,status)
    values(learner,ia,'주차',tomorrow,'12:20',120,'Do not disclose',70000,'requested') returning id into c;
  insert into public.bookings(learner_id,instructor_id,lesson_type,lesson_date,start_time,duration_minutes,pickup_text,amount,status)
    values(learner,ib,'주차',tomorrow+7,'10:00',120,'Do not disclose',70000,'requested') returning id into d;
  perform set_config('yata.dispatch',jsonb_build_object('admin',admin_id,'clerk',clerk,'manager',manager,
    'learner',learner,'coach',coach,'coach2',coach2,'school',school,'other',other,'a',a,'b',b,'c',c)::text,true);
end $$;
set local role authenticated;
do $$
declare t jsonb:=current_setting('yata.dispatch')::jsonb;
  manager uuid:=(t->>'manager')::uuid; clerk uuid:=(t->>'clerk')::uuid; learner uuid:=(t->>'learner')::uuid;
  school uuid:=(t->>'school')::uuid; other uuid:=(t->>'other')::uuid;
  a uuid:=(t->>'a')::uuid; b uuid:=(t->>'b')::uuid; c uuid:=(t->>'c')::uuid;
  tomorrow date:=(now() at time zone 'Asia/Seoul')::date+1;
  board jsonb; car integer; other_car integer; rev uuid; member_rev uuid;
begin

  assert not has_function_privilege('anon','public.dispatch_schools()','execute');
  assert not has_function_privilege('anon','public.dispatch_week(uuid,date)','execute');
  assert not has_schema_privilege('authenticated','yata_private','usage');
  perform set_config('request.jwt.claim.sub',t->>'admin',true);
  assert jsonb_array_length(public.dispatch_schools()->'schools')=2;
  begin perform public.dispatch_member(school,learner,'manager',null); assert false;
    exception when raise_exception then assert sqlerrm='VERIFIED_ACCOUNT_REQUIRED'; end;
  perform public.dispatch_member(school,manager,'manager',null);
  perform public.dispatch_member(school,clerk,'dispatcher',null);
  select (m->>'revision')::uuid into member_rev from jsonb_array_elements(public.dispatch_week(school,tomorrow)->'members') m
    where m->>'id'=clerk::text;
  perform set_config('request.jwt.claim.sub',manager::text,true);
  assert jsonb_array_length(public.dispatch_schools()->'schools')=1;
  begin perform public.dispatch_week(other,tomorrow); assert false;
    exception when raise_exception then assert sqlerrm='SCHOOL_ACCESS_DENIED'; end;
  begin perform public.dispatch_member(other,manager,'manager',null); assert false;
    exception when raise_exception then assert sqlerrm='ADMIN_REQUIRED'; end;
  perform public.dispatch_vehicle(school,null,'01','Car',20,true,null);
  perform public.dispatch_vehicle(school,null,'02','Car',0,true,null);
  board:=public.dispatch_week(school,tomorrow);
  assert not (board?'members') and jsonb_array_length(board->'lessons')=3;
  assert position('Do not disclose' in board::text)=0 and position(learner::text in board::text)=0;
  car:=(board#>>'{vehicles,0,id}')::integer;
  other_car:=(board#>>'{vehicles,1,id}')::integer;
  perform set_config('request.jwt.claim.sub',t->>'coach',true);
  begin perform public.instructor_transition_booking(a,'confirmed'); assert false;
    exception when raise_exception then assert sqlerrm='DISPATCH_REQUIRED'; end;
  perform set_config('request.jwt.claim.sub',clerk::text,true);
  begin perform public.dispatch_vehicle(school,null,'03','Car',0,true,null); assert false;
    exception when raise_exception then assert sqlerrm='MANAGER_REQUIRED'; end;
  begin perform public.dispatch_assign(other,a,car,null,'requested'); assert false;
    exception when raise_exception then assert sqlerrm='SCHOOL_ACCESS_DENIED'; end;
  perform public.dispatch_assign(school,a,car,null,'requested');
  begin perform public.dispatch_assign(school,a,other_car,null,'requested'); assert false;
    exception when raise_exception then assert sqlerrm='DISPATCH_STALE'; end;
  begin perform public.dispatch_assign(school,b,car,null,'requested'); assert false;
    exception when raise_exception then assert sqlerrm='VEHICLE_CONFLICT'; end;
  perform public.dispatch_assign(school,c,car,null,'requested');
  perform public.dispatch_assign(school,b,other_car,null,'requested');
  rev:=(public.dispatch_week(school,tomorrow)#>>'{lessons,1,revision}')::uuid;
  begin perform public.dispatch_assign(school,b,car,rev,'requested'); assert false;
    exception when raise_exception then assert sqlerrm='VEHICLE_CONFLICT'; end;
  assert (public.dispatch_week(school,tomorrow)#>>'{lessons,1,vehicle}')::integer=other_car;
  perform public.dispatch_assign(school,b,null,rev,'requested');
  perform set_config('request.jwt.claim.sub',manager::text,true);
  begin perform public.dispatch_vehicle(school,car,null,null,null,false,(board#>>'{vehicles,0,revision}')::uuid); assert false;
    exception when raise_exception then assert sqlerrm='VEHICLE_IN_USE'; end;
  perform set_config('request.jwt.claim.sub',t->>'coach',true);
  perform public.instructor_transition_booking(a,'confirmed');
  assert jsonb_array_length(public.dispatch_for_coach())=2;
  perform public.instructor_transition_booking(a,'cancelled');
  assert jsonb_array_length(public.dispatch_for_coach())=1;
  perform set_config('request.jwt.claim.sub',t->>'coach2',true);
  assert public.dispatch_for_coach()='[]'::jsonb;
  perform set_config('request.jwt.claim.sub',t->>'admin',true);
  perform public.dispatch_member(school,clerk,'revoke',member_rev);
  perform set_config('request.jwt.claim.sub',clerk::text,true);
  assert public.dispatch_schools()->'schools'='[]'::jsonb;
  begin perform public.dispatch_week(school,tomorrow); assert false;
    exception when raise_exception then assert sqlerrm='SCHOOL_ACCESS_DENIED'; end;
end $$;
reset role;
do $$
declare t jsonb:=current_setting('yata.dispatch')::jsonb;
begin
  update yata_private.partner_academies set status='paused' where id=(t->>'school')::uuid;
  perform set_config('request.jwt.claim.sub',t->>'manager',true);
  assert public.dispatch_schools()->'schools'='[]'::jsonb;
  begin perform public.dispatch_week((t->>'school')::uuid,current_date); assert false;
    exception when raise_exception then assert sqlerrm='SCHOOL_ACCESS_DENIED'; end;
end $$;
ROLLBACK;
