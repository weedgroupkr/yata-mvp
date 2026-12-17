-- Apply after first_lesson.sql. Preserve existing prices, bookings and profile editing.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '15s';

do $preflight$
begin
  if to_regprocedure('public.set_lesson_price(uuid,uuid,integer,integer)') is null
     or to_regprocedure('public.save_teaching_profile(uuid,jsonb)') is null
     or to_regclass('yata_private.signup_receipts') is null then
    raise exception 'FIRST_LESSON_REQUIRED';
  end if;
end $preflight$;

-- Price changes go through set_lesson_price and its school and admin checks.
revoke insert (base_price_2h), update (base_price_2h)
  on table public.instructors from authenticated;

do $verify$
begin
  if has_column_privilege('authenticated','public.instructors','base_price_2h','INSERT,UPDATE')
     or has_column_privilege('anon','public.instructors','base_price_2h','INSERT,UPDATE')
     or not has_function_privilege('authenticated','public.set_lesson_price(uuid,uuid,integer,integer)','EXECUTE')
     or not has_function_privilege('authenticated','public.save_teaching_profile(uuid,jsonb)','EXECUTE') then
    raise exception 'CHECK_LESSON_RATE_PERMISSIONS';
  end if;
end $verify$;
commit;
