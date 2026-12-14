-- Runs inside the source cluster's test transaction.
do $$
declare
  learner uuid := gen_random_uuid();
  coach uuid := gen_random_uuid();
  admin_id uuid := gen_random_uuid();
  teacher uuid;
  academy uuid;
  booking uuid;
  lesson uuid := gen_random_uuid();
  yesterday date := (now() at time zone 'Asia/Seoul')::date - 1;
begin
  if current_setting('yata.fixture', true) is distinct from 'isolated'
     or current_setting('listen_addresses') <> '' then raise exception 'Test cluster required'; end if;

  insert into auth.users(id,email) values (learner,'learner@restore.invalid'), (coach,'coach@restore.invalid'),
    (admin_id,'admin@restore.invalid'), (gen_random_uuid(),'other@restore.invalid');
  insert into public.admin_users(user_id) values (admin_id);
  insert into public.instructors(user_id,name,area,active,dual_brake,insurance_verified,licenses,specialties,base_price_2h)
    values (coach,'복원 교관','서울 강남구',true,true,true,array['2종 보통'],array['주차'],90000) returning id into teacher;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  academy := public.admin_save_academy(jsonb_build_object(
    'name','복원 학원','address','테스트 주소','public_phone','000','refund_policy','테스트 정책',
    'business_number','TEST','mou_signed_on',yesterday,'registration_checked',true,'insurance_checked',true,'status','active'));
  perform public.admin_assign_academy(teacher,academy);
  perform set_config('request.jwt.claim.sub',learner::text,true);
  insert into public.bookings(learner_id,instructor_id,lesson_type,lesson_date,start_time,duration_minutes,pickup_text,amount,status)
    values (learner,teacher,'주차',yesterday,'10:00',120,'테스트 장소',90000,'confirmed') returning id into booking;
  perform set_config('request.jwt.claim.sub',coach::text,true);
  perform public.instructor_transition_booking(booking,'completed');
  insert into public.lesson_logs(id,booking_id,learner_id,instructor_id,minutes,instructor_note,next_goal)
    values (lesson,booking,learner,teacher,120,'후진 주차 연습','다음 수업 경사로');
  insert into public.skill_progress(id,lesson_log_id,skill_key,score,note)
    values (gen_random_uuid(),lesson,'parking',4,'테스트 진도');
end $$;
