BEGIN;
DO $$
declare u uuid:=gen_random_uuid();ad uuid:=gen_random_uuid();other_user uuid:=gen_random_uuid();
begin
 insert into auth.users(id,email,raw_user_meta_data) values(u,u||'@example.invalid','{}'),(ad,ad||'@example.invalid','{}'),(other_user,other_user||'@example.invalid','{}');
 insert into public.admin_users(user_id) values(ad);
 perform set_config('yata.test.u',u::text,true);perform set_config('yata.test.ad',ad::text,true);perform set_config('yata.test.other',other_user::text,true);
end $$;
SET LOCAL ROLE authenticated;
DO $$
declare a uuid;p uuid;b uuid;k uuid:=gen_random_uuid();denied boolean;payload jsonb;d date:=(now() at time zone 'Asia/Seoul')::date+2;
begin
 assert not has_schema_privilege('authenticated','yata_private','USAGE');
 assert not has_function_privilege('anon','public.request_indoor_booking(uuid,date,time,text,uuid,integer,integer)','EXECUTE');
 perform set_config('request.jwt.claim.sub',current_setting('yata.test.u'),true);
 denied:=false;begin perform public.admin_indoor_programs();exception when others then assert SQLERRM='ADMIN_REQUIRED';denied:=true;end;assert denied;
 denied:=false;begin perform public.admin_save_indoor_program('{}');exception when others then assert SQLERRM='ADMIN_REQUIRED';denied:=true;end;assert denied;
 denied:=false;begin perform public.admin_indoor_bookings(date_trunc('month',d)::date);exception when others then assert SQLERRM='ADMIN_REQUIRED';denied:=true;end;assert denied;
 perform set_config('request.jwt.claim.sub',current_setting('yata.test.ad'),true);
 payload:=jsonb_build_object('service_type','indoor','name','Test indoor','address','Seoul','public_phone','02-000-0000','refund_policy','Original policy','business_number','000-00-00000','contact_email','PRIVATE@example.invalid','notes','PRIVATE','mou_signed_on',d-3,'expires_on',d+30,'registration_checked',true,'insurance_checked',true,'status','active');
 a:=public.admin_save_academy(payload);
 p:=public.admin_save_indoor_program(jsonb_build_object('academy_id',a,'title','Test simulator','duration_minutes',60,'price',30000,'active',true));
 assert exists(select 1 from jsonb_array_elements(public.indoor_catalog()) x where x->>'id'=p::text and not(x?'contact_email') and not(x?'notes'));
 perform set_config('request.jwt.claim.sub',current_setting('yata.test.u'),true);
 denied:=false;begin perform public.request_indoor_booking(p,d,'10:00','010-0000-0000',k,1,60);exception when others then assert SQLERRM='PROGRAM_CHANGED';denied:=true;end;assert denied;
 b:=public.request_indoor_booking(p,d,'10:00','010-0000-0000',k,30000,60);
 assert b=public.request_indoor_booking(p,d,'10:00','010-0000-0000',k,30000,60),'request retry is idempotent';
 assert jsonb_array_length(public.my_indoor_bookings())=1;
 denied:=false;begin perform public.request_indoor_booking(p,d,'10:00','010-0000-0000',gen_random_uuid(),30000,60);exception when unique_violation then denied:=true;end;assert denied,'same slot duplicate blocked';
 perform set_config('request.jwt.claim.sub',current_setting('yata.test.other'),true);
 assert jsonb_array_length(public.my_indoor_bookings())=0;
 denied:=false;begin perform public.cancel_indoor_booking(b);exception when others then assert SQLERRM='BOOKING_ACCESS_DENIED';denied:=true;end;assert denied;
 denied:=false;begin perform public.review_indoor_booking(b,5,'A sufficiently long review');exception when others then assert SQLERRM='BOOKING_ACCESS_DENIED';denied:=true;end;assert denied;
 denied:=false;begin perform public.admin_update_indoor_booking(b,'confirmed','');exception when others then assert SQLERRM='ADMIN_REQUIRED';denied:=true;end;assert denied;
 perform set_config('request.jwt.claim.sub',current_setting('yata.test.ad'),true);
 perform public.admin_update_indoor_booking(b,'confirmed','Confirmed with branch');
 denied:=false;begin perform public.admin_update_indoor_booking(b,'completed','');exception when others then assert SQLERRM='COMPLETION_NOT_ALLOWED';denied:=true;end;assert denied,'early completion blocked';
 perform public.admin_save_indoor_program(jsonb_build_object('academy_id',a,'title','Changed title','duration_minutes',90,'price',40000,'active',true),p);
 perform public.admin_save_academy(payload||'{"status":"paused","name":"Changed branch","refund_policy":"Changed policy"}',a);
 assert not exists(select 1 from jsonb_array_elements(public.indoor_catalog()) x where x->>'id'=p::text),'paused hidden';
 perform set_config('request.jwt.claim.sub',current_setting('yata.test.u'),true);
 assert public.my_indoor_bookings()->0->>'program_title'='Test simulator';
 assert (public.my_indoor_bookings()->0->>'amount')::integer=30000;
 assert public.my_indoor_bookings()->0->>'refund_policy'='Original policy';
 denied:=false;begin perform public.request_indoor_booking(p,d,'12:00','010-0000-0000',gen_random_uuid(),40000,90);exception when others then assert SQLERRM='ACADEMY_UNAVAILABLE';denied:=true;end;assert denied;
 perform public.cancel_indoor_booking(b);
 assert public.my_indoor_bookings()->0->>'status'='confirmed' and (public.my_indoor_bookings()->0->>'cancellation_requested')::boolean;
 perform set_config('request.jwt.claim.sub',current_setting('yata.test.ad'),true);
 denied:=false;begin perform public.admin_update_indoor_booking(b,'cancelled','');exception when others then assert SQLERRM='NOTE_REQUIRED';denied:=true;end;assert denied;
 perform public.admin_update_indoor_booking(b,'cancelled','Cancellation agreed');
 perform public.admin_save_academy(payload||jsonb_build_object('expires_on',d-1),a);
 perform set_config('request.jwt.claim.sub',current_setting('yata.test.u'),true);
 denied:=false;begin perform public.request_indoor_booking(p,d,'12:00','010-0000-0000',gen_random_uuid(),40000,90);exception when others then assert SQLERRM='ACADEMY_UNAVAILABLE';denied:=true;end;assert denied;
 perform set_config('request.jwt.claim.sub',current_setting('yata.test.ad'),true);
 perform public.admin_save_academy(payload,a);
 perform set_config('request.jwt.claim.sub',current_setting('yata.test.u'),true);
 b:=public.request_indoor_booking(p,d,'12:00','010-0000-0000',gen_random_uuid(),40000,90);perform public.cancel_indoor_booking(b);
 assert exists(select 1 from jsonb_array_elements(public.my_indoor_bookings()) x where x->>'id'=b::text and x->>'status'='cancelled');
 b:=public.request_indoor_booking(p,d,'13:00','010-0000-0000',gen_random_uuid(),40000,90);
 perform set_config('request.jwt.claim.sub',current_setting('yata.test.ad'),true);perform public.admin_update_indoor_booking(b,'confirmed','');
 perform set_config('yata.test.booking',b::text,true);
end $$;
RESET ROLE;
-- Fixture-only clock move to exercise completion; the transaction always rolls back.
update yata_private.indoor_bookings set lesson_date=(now() at time zone 'Asia/Seoul')::date-1 where id=current_setting('yata.test.booking')::uuid;
SET LOCAL ROLE authenticated;
DO $$
declare b uuid:=current_setting('yata.test.booking')::uuid;denied boolean;
begin
 perform set_config('request.jwt.claim.sub',current_setting('yata.test.ad'),true);perform public.admin_update_indoor_booking(b,'completed','Visited');
 perform set_config('request.jwt.claim.sub',current_setting('yata.test.u'),true);perform public.review_indoor_booking(b,5,'Very good indoor simulator experience');
 denied:=false;begin perform public.review_indoor_booking(b,1,'Duplicate attempt should fail');exception when others then assert SQLERRM='REVIEW_NOT_ALLOWED';denied:=true;end;assert denied;
 assert exists(select 1 from jsonb_array_elements(public.my_indoor_bookings()) x where x->>'id'=b::text and x->>'review_rating'='5');
end $$;
RESET ROLE;
ROLLBACK;
