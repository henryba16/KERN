-- Phase 2 baseline. This table was created via the dashboard SQL editor
-- before migrations were tracked in-repo; this file snapshots its live
-- shape so fresh environments reproduce it exactly.
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  discord_id text not null,
  discord_name text,
  avatar_url text,
  cf_handle text,
  cf_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.users enable row level security;

create policy "Users can view own profile" on public.users
  for select using (auth.uid() = id);
create policy "Users can create own profile" on public.users
  for insert with check (auth.uid() = id);
create policy "Users can update own profile" on public.users
  for update using (auth.uid() = id) with check (auth.uid() = id);
