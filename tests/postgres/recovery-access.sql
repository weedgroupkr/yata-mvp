-- Check behavior against restored objects before rolling back the contact test.
do $$
begin
  if current_setting('yata.fixture', true) is distinct from 'isolated'
     or current_setting('listen_addresses') <> '' then raise exception 'Test cluster required'; end if;
  perform set_config('yata.restore.learner',(select id::text from auth.users where email='learner@restore.invalid'),true);
  perform set_config('yata.restore.admin',(select id::text from auth.users where email='admin@restore.invalid'),true);
  perform set_config('yata.restore.other',(select id::text from auth.users where email='other@restore.invalid'),true);
  perform set_config('yata.restore.booking',(select id::text from public.bookings
    where learner_id=current_setting('yata.restore.learner')::uuid),true);
  perform set_config('yata.restore.last_event',(select max(id)::text from yata_private.booking_events),true);
end $$;

set local role authenticated;
do $$
declare
  booking uuid := current_setting('yata.restore.booking')::uuid;
  event_id bigint;
begin
  assert not has_schema_privilege(current_user,'yata_private','usage'), 'private schema stays private';
  assert not has_function_privilege('anon','public.admin_list_bookings(text,integer,integer)','execute'), 'anonymous admin access';
  perform set_config('request.jwt.claim.sub',current_setting('yata.restore.learner'),true);
  assert not public.is_admin(), 'learner must remain a learner';
  assert exists(select 1 from public.bookings where id=booking and status='completed'), 'learner sees own booking';
  assert public.get_booking_academy(null,booking)->>'name' = '복원 학원', 'booking has its academy snapshot';
  assert (select count(*)=2 from public.get_booking_history(booking)), 'creation and completion history';
  perform set_config('request.jwt.claim.sub',current_setting('yata.restore.other'),true);
  assert not exists(select 1 from public.bookings where id=booking), 'unrelated learner sees no booking';

  perform set_config('request.jwt.claim.sub',current_setting('yata.restore.admin'),true);
  assert public.is_admin(), 'restored admin membership';
  select status_event_id into strict event_id from public.admin_list_bookings('completed',100,0) where id=booking;
  perform public.admin_record_booking_contact(booking,event_id,'learner');
  assert exists(select 1 from public.get_booking_history(booking)
    where event_type='contact_recorded' and recipient_role='learner' and id>current_setting('yata.restore.last_event')::bigint),
    'new history must advance past the restored identity sequence';
end $$;
