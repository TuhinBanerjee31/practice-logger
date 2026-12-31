-- Practice Logger — Supabase Cloud Schema (Option 2: Auth + Strict RLS)
-- Safe to run multiple times (idempotent) in Supabase Dashboard -> SQL Editor.

-- 1. Attempts table
create table if not exists public.attempts (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  subject text not null default 'General',
  topic text not null default '',
  question_text text not null default '',
  image_path text,
  solve_duration_seconds integer not null default 180,
  answer_window_seconds integer not null default 15,
  time_spent_seconds integer,
  status text not null default 'in_progress',
  outcome text not null default 'in_progress',
  user_answer text not null default '',
  correct_answer text not null default '',
  failure_reasons text[] not null default '{}',
  failure_note text not null default '',
  review_note text not null default '',
  answered_at timestamptz,
  reviewed_at timestamptz
);

-- If you ran an earlier snippet without user_id, add it cleanly:
alter table public.attempts
  add column if not exists user_id uuid default auth.uid() references auth.users(id) on delete cascade;

create index if not exists idx_attempts_user_created on public.attempts (user_id, created_at desc);
create index if not exists idx_attempts_user_status on public.attempts (user_id, status);
create index if not exists idx_attempts_user_subject on public.attempts (user_id, subject);

-- 2. Settings table (per-user composite primary key)
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'settings'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'settings' and column_name = 'user_id'
  ) then
    drop table public.settings;
  end if;
end $$;

create table if not exists public.settings (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key text not null default 'app',
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- 3. Enable Row Level Security (RLS)
alter table public.attempts enable row level security;
alter table public.settings enable row level security;

-- Attempts policies (strictly own rows only)
drop policy if exists "Users read own attempts" on public.attempts;
create policy "Users read own attempts"
  on public.attempts for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own attempts" on public.attempts;
create policy "Users insert own attempts"
  on public.attempts for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own attempts" on public.attempts;
create policy "Users update own attempts"
  on public.attempts for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own attempts" on public.attempts;
create policy "Users delete own attempts"
  on public.attempts for delete
  using (auth.uid() = user_id);

-- Settings policies (strictly own rows only)
drop policy if exists "Users read own settings" on public.settings;
create policy "Users read own settings"
  on public.settings for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own settings" on public.settings;
create policy "Users insert own settings"
  on public.settings for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own settings" on public.settings;
create policy "Users update own settings"
  on public.settings for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own settings" on public.settings;
create policy "Users delete own settings"
  on public.settings for delete
  using (auth.uid() = user_id);

-- 4. Private Storage Bucket for Screenshots
insert into storage.buckets (id, name, public)
values ('screenshots', 'screenshots', false)
on conflict (id) do update set public = false;

-- Storage policies: each user can only access files under their own "<user_id>/" folder
drop policy if exists "Users read own screenshots" on storage.objects;
create policy "Users read own screenshots"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'screenshots'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users upload own screenshots" on storage.objects;
create policy "Users upload own screenshots"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'screenshots'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users update own screenshots" on storage.objects;
create policy "Users update own screenshots"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'screenshots'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'screenshots'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users delete own screenshots" on storage.objects;
create policy "Users delete own screenshots"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'screenshots'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
