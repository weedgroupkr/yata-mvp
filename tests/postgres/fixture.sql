-- This is a minimal test double for missing historical tables and Supabase Auth.
-- Only tests/postgres-regressions.cjs creates the marker in its disposable cluster.
do $$ begin
  if current_setting('yata.fixture', true) is distinct from 'isolated'
    or exists(select 1 from pg_namespace where nspname in ('auth','yata_private'))
    or exists(select 1 from pg_class where relnamespace = 'public'::regnamespace)
  then raise exception 'Expected an empty disposable YATA database'; end if;
end $$;

create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create schema yata_private;
grant usage on schema auth to anon, authenticated;
create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create table public.profiles(
  id uuid primary key references auth.users(id), role text, display_name text,
  phone text, avatar_url text, home_area text, created_at timestamptz default now()
);
create function public.handle_new_user() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into public.profiles(id,role,display_name)
  values (new.id, 'learner', coalesce(new.raw_user_meta_data->>'display_name','Test'));
  return new;
end $$;
create trigger fixture_profile after insert on auth.users for each row execute function public.handle_new_user();
create table public.admin_users(user_id uuid primary key references auth.users(id));
create function public.is_admin() returns boolean
language sql security definer stable set search_path = '' as $$
  select exists(select 1 from public.admin_users where user_id = auth.uid())
$$;
create table public.instructors(
  id uuid primary key default gen_random_uuid(), user_id uuid unique references auth.users(id),
  name text, area text, vehicle text, vehicle_year integer, transmission text, intro text,
  licenses text[], specialties text[], dual_brake boolean, insurance_verified boolean default false,
  active boolean default false, base_price_2h integer
);
create table public.instructor_availability(
  id uuid primary key default gen_random_uuid(), instructor_id uuid references public.instructors(id),
  lesson_date date, start_time text, is_available boolean,
  unique(instructor_id,lesson_date,start_time)
);
create table public.instructor_service_regions(
  instructor_id uuid references public.instructors(id), region_name text, active boolean,
  unique(instructor_id,region_name)
);
create table public.bookings(
  id uuid primary key default gen_random_uuid(), instructor_id uuid references public.instructors(id),
  learner_id uuid references auth.users(id), lesson_type text, lesson_date date, start_time text,
  duration_minutes integer, pickup_text text, amount integer, status text, created_at timestamptz default now()
);
create index fixture_bookings_instructor on public.bookings(instructor_id,lesson_date);
create index fixture_bookings_learner on public.bookings(learner_id,lesson_date);
create table yata_private.instructor_credentials(
  instructor_id uuid primary key,owner_id uuid,license_number text,updated_at timestamptz
);
create table public.lesson_logs(
  id uuid primary key default gen_random_uuid(), booking_id uuid references public.bookings(id),
  learner_id uuid references auth.users(id), instructor_id uuid references public.instructors(id),
  minutes integer, instructor_note text, next_goal text, created_at timestamptz default now()
);
create table public.skill_progress(
  id uuid primary key default gen_random_uuid(), lesson_log_id uuid references public.lesson_logs(id),
  skill_key text, score integer, note text
);
create table public.reviews(id uuid primary key);
alter table public.profiles enable row level security;
alter table public.admin_users enable row level security;
alter table public.instructors enable row level security;
alter table public.instructor_availability enable row level security;
alter table public.instructor_service_regions enable row level security;
alter table public.bookings enable row level security;
alter table public.lesson_logs enable row level security;
alter table public.skill_progress enable row level security;
alter table public.reviews enable row level security;
alter table yata_private.instructor_credentials enable row level security;

grant select on public.instructors, public.instructor_service_regions, public.instructor_availability to anon,authenticated;
grant select on public.bookings to authenticated;
create policy fixture_instructors on public.instructors for select to anon,authenticated using(active or user_id=(select auth.uid()));
create policy fixture_bookings on public.bookings for select to authenticated using(
  learner_id=(select auth.uid()) or exists(select 1 from public.instructors i
    where i.id=bookings.instructor_id and i.user_id=(select auth.uid()))
);
-- Private-by-default functions emulate the pre-existing project's grants.
alter default privileges revoke execute on functions from public;
