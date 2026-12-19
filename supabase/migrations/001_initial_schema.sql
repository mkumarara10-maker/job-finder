-- ============================================================================
-- VITGETJOB — Initial PostgreSQL Schema, Relationships, Indexes, Storage & RLS
-- ============================================================================
-- Run this script in your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/eezvqorxijizvlrquixv/sql/new
-- This migration is designed to be idempotent and safe to re-run.

-- 1. Extensions
create extension if not exists "pgcrypto";
create extension if not exists "pg_trgm";

-- Uncomment when enabling pgvector for semantic AI job recommendations:
-- create extension if not exists "vector";

-- 2. Custom Enums (created safely if they do not exist)
do $$ begin
  create type public.opportunity_type as enum ('internship', 'full_time', 'freelance', 'hackathon');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.work_mode as enum ('remote', 'hybrid', 'on_site');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.application_status as enum (
    'applied',
    'reviewing',
    'shortlisted',
    'interview',
    'accepted',
    'rejected',
    'withdrawn'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.user_role as enum ('student', 'organizer', 'admin');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.ai_insight_type as enum (
    'resume_review',
    'job_recommendation',
    'skill_gap',
    'cover_letter_draft'
  );
exception
  when duplicate_object then null;
end $$;

-- 3. Utility function for automatic updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 4. Table: public.profiles
-- Mirrors auth.users with student career data, resume metadata, and AI-ready columns.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  avatar_url text,
  university text default 'Vellore Institute of Technology',
  branch text,
  graduation_year integer check (graduation_year is null or (graduation_year >= 2000 and graduation_year <= 2040)),
  headline text,
  bio text,
  skills text[] not null default '{}',
  target_roles text[] not null default '{}',
  preferred_locations text[] not null default '{}',
  preferred_types public.opportunity_type[] not null default '{internship,full_time,freelance,hackathon}',
  github_url text,
  linkedin_url text,
  portfolio_url text,
  -- Supabase Storage resume metadata (stored in private 'resumes' bucket under <user_id>/)
  resume_path text,
  resume_filename text,
  resume_size_bytes integer,
  resume_uploaded_at timestamptz,
  -- Account role
  role public.user_role not null default 'student',
  -- Future AI readiness columns (resume parsing, structured feedback, embeddings)
  resume_extracted_text text,
  ai_resume_summary text,
  ai_resume_feedback jsonb not null default '{}'::jsonb,
  ai_last_reviewed_at timestamptz,
  ai_profile_metadata jsonb not null default '{}'::jsonb,
  -- Uncomment when enabling pgvector:
  -- profile_embedding vector(1536),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists idx_profiles_unique_email
  on public.profiles (lower(email))
  where email <> '';

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-create profile row when a new user signs up via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  derived_name text;
begin
  derived_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Student'
  );

  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(lower(trim(new.email)), ''),
    derived_name,
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), '')
  )
  on conflict (id) do update set
    email = case when excluded.email <> '' then excluded.email else public.profiles.email end;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id, email, full_name)
select
  u.id,
  coalesce(lower(trim(u.email)), ''),
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
    'Student'
  )
from auth.users u
on conflict (id) do nothing;

-- 5. Table: public.opportunities
create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles (id) on delete set null,
  title text not null,
  company text not null,
  company_website text,
  type public.opportunity_type not null,
  work_mode public.work_mode not null default 'remote',
  location text not null default 'Remote',
  compensation_label text not null default 'Competitive',
  compensation_min numeric(12, 2),
  compensation_max numeric(12, 2),
  currency text not null default 'INR',
  duration_label text,
  deadline timestamptz,
  description text not null,
  responsibilities text[] not null default '{}',
  requirements text[] not null default '{}',
  perks text[] not null default '{}',
  eligibility text,
  skills_required text[] not null default '{}',
  apply_url text,
  contact_email text,
  image_url text,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  views_count integer not null default 0,
  -- Future AI readiness columns
  ai_keywords text[] not null default '{}',
  ai_experience_level text,
  ai_metadata jsonb not null default '{}'::jsonb,
  -- Uncomment when enabling pgvector:
  -- opportunity_embedding vector(1536),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_opportunities_updated_at on public.opportunities;
create trigger trg_opportunities_updated_at
  before update on public.opportunities
  for each row execute function public.set_updated_at();

-- 6. Table: public.saved_opportunities
create table if not exists public.saved_opportunities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  constraint unique_user_saved_opportunity unique (user_id, opportunity_id)
);

-- 7. Table: public.applications
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  status public.application_status not null default 'applied',
  cover_letter text,
  resume_path text,
  resume_filename text,
  portfolio_url text,
  github_url text,
  personal_notes text,
  -- Future AI readiness columns (populated by future AI matching/review pipeline)
  ai_match_score numeric(5, 2) check (ai_match_score is null or (ai_match_score >= 0 and ai_match_score <= 100)),
  ai_match_reasons jsonb not null default '[]'::jsonb,
  ai_resume_tailor_notes text,
  applied_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint unique_user_opportunity_application unique (user_id, opportunity_id)
);

drop trigger if exists trg_applications_updated_at on public.applications;
create trigger trg_applications_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

-- 8. Table: public.ai_insights (Ready for future AI Resume Review & Recommendations)
create table if not exists public.ai_insights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  opportunity_id uuid references public.opportunities (id) on delete cascade,
  insight_type public.ai_insight_type not null,
  score numeric(5, 2) check (score is null or (score >= 0 and score <= 100)),
  summary text,
  payload jsonb not null default '{}'::jsonb,
  model_version text,
  created_at timestamptz not null default timezone('utc', now())
);

-- 9. Performance & Search Indexes
create index if not exists idx_profiles_skills_gin
  on public.profiles using gin (skills);
create index if not exists idx_profiles_role
  on public.profiles (role);

create index if not exists idx_opportunities_active_type_created
  on public.opportunities (is_active, type, created_at desc);
create index if not exists idx_opportunities_work_mode
  on public.opportunities (work_mode) where is_active = true;
create index if not exists idx_opportunities_deadline
  on public.opportunities (deadline asc nulls last) where is_active = true;
create index if not exists idx_opportunities_featured
  on public.opportunities (is_featured, created_at desc) where is_active = true;
create index if not exists idx_opportunities_created_by
  on public.opportunities (created_by);
create index if not exists idx_opportunities_skills_gin
  on public.opportunities using gin (skills_required);
create index if not exists idx_opportunities_title_trgm
  on public.opportunities using gin (title gin_trgm_ops);
create index if not exists idx_opportunities_company_trgm
  on public.opportunities using gin (company gin_trgm_ops);

create index if not exists idx_saved_opportunities_user_created
  on public.saved_opportunities (user_id, created_at desc);
create index if not exists idx_saved_opportunities_opportunity
  on public.saved_opportunities (opportunity_id);

create index if not exists idx_applications_user_status_date
  on public.applications (user_id, status, applied_at desc);
create index if not exists idx_applications_opportunity
  on public.applications (opportunity_id);

create index if not exists idx_ai_insights_user_type_created
  on public.ai_insights (user_id, insight_type, created_at desc);

-- 10. Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.opportunities enable row level security;
alter table public.saved_opportunities enable row level security;
alter table public.applications enable row level security;
alter table public.ai_insights enable row level security;

-- PROFILES policies
drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Prevent users from self-escalating their own role via the client API
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
as $$
begin
  if new.role is distinct from old.role and auth.role() = 'authenticated' then
    new.role = old.role;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_protect_role on public.profiles;
create trigger trg_profiles_protect_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- Prevent applicants from setting privileged statuses like 'accepted' on their own applications
create or replace function public.protect_application_status()
returns trigger
language plpgsql
as $$
begin
  if new.status is distinct from old.status
     and auth.role() = 'authenticated'
     and new.status <> 'withdrawn'
     and not exists (
       select 1 from public.opportunities o
       where o.id = old.opportunity_id and o.created_by = auth.uid()
     ) then
    raise exception 'Only the opportunity organizer can set application status to %', new.status;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_applications_protect_status on public.applications;
create trigger trg_applications_protect_status
  before update on public.applications
  for each row execute function public.protect_application_status();

-- OPPORTUNITIES policies
drop policy if exists "Anyone can view active opportunities" on public.opportunities;
create policy "Anyone can view active opportunities"
  on public.opportunities for select
  using (is_active = true or auth.uid() = created_by);

drop policy if exists "Authenticated users can create opportunities" on public.opportunities;
create policy "Authenticated users can create opportunities"
  on public.opportunities for insert
  to authenticated
  with check (auth.uid() = created_by);

drop policy if exists "Creators can update their own opportunities" on public.opportunities;
create policy "Creators can update their own opportunities"
  on public.opportunities for update
  to authenticated
  using (auth.uid() = created_by)
  with check (auth.uid() = created_by);

drop policy if exists "Creators can delete their own opportunities" on public.opportunities;
create policy "Creators can delete their own opportunities"
  on public.opportunities for delete
  to authenticated
  using (auth.uid() = created_by);

-- SAVED OPPORTUNITIES policies
drop policy if exists "Users can view their saved opportunities" on public.saved_opportunities;
create policy "Users can view their saved opportunities"
  on public.saved_opportunities for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can save opportunities" on public.saved_opportunities;
create policy "Users can save opportunities"
  on public.saved_opportunities for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their saved opportunity notes" on public.saved_opportunities;
create policy "Users can update their saved opportunity notes"
  on public.saved_opportunities for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can remove saved opportunities" on public.saved_opportunities;
create policy "Users can remove saved opportunities"
  on public.saved_opportunities for delete
  to authenticated
  using (auth.uid() = user_id);

-- APPLICATIONS policies
drop policy if exists "Users can view their own applications" on public.applications;
create policy "Users can view their own applications"
  on public.applications for select
  to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.opportunities o
      where o.id = applications.opportunity_id
        and o.created_by = auth.uid()
    )
  );

drop policy if exists "Users can submit their own applications" on public.applications;
create policy "Users can submit their own applications"
  on public.applications for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own applications" on public.applications;
create policy "Users can update their own applications"
  on public.applications for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own applications" on public.applications;
create policy "Users can delete their own applications"
  on public.applications for delete
  to authenticated
  using (auth.uid() = user_id);

-- AI INSIGHTS policies
drop policy if exists "Users can view their own ai insights" on public.ai_insights;
create policy "Users can view their own ai insights"
  on public.ai_insights for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own ai insights" on public.ai_insights;
create policy "Users can insert their own ai insights"
  on public.ai_insights for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own ai insights" on public.ai_insights;
create policy "Users can delete their own ai insights"
  on public.ai_insights for delete
  to authenticated
  using (auth.uid() = user_id);

-- 11. Supabase Storage Buckets & RLS Policies
-- Private 'resumes' bucket (5 MB limit, PDF/DOC/DOCX)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'resumes',
  'resumes',
  false,
  5242880,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public 'avatars' bucket (2 MB limit, images only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS for 'resumes' (strictly owner-scoped folder: <auth.uid()>/filename)
drop policy if exists "Users can upload own resumes" on storage.objects;
create policy "Users can upload own resumes"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can view own resumes" on storage.objects;
create policy "Users can view own resumes"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can update own resumes" on storage.objects;
create policy "Users can update own resumes"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete own resumes" on storage.objects;
create policy "Users can delete own resumes"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Storage RLS for 'avatars'
drop policy if exists "Public can view avatars" on storage.objects;
create policy "Public can view avatars"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "Users can manage own avatars" on storage.objects;
create policy "Users can manage own avatars"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can update own avatars" on storage.objects;
create policy "Users can update own avatars"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete own avatars" on storage.objects;
create policy "Users can delete own avatars"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
