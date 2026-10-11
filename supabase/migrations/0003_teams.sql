-- Phase 4: teams + membership. Single-team-per-user is enforced in app
-- logic; the schema stays multi-capable.
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  owner_id uuid not null references auth.users(id) on delete cascade,
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

create table public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

alter table public.teams enable row level security;
alter table public.team_members enable row level security;

create policy "teams_select_auth" on public.teams
  for select to authenticated using (true);
create policy "teams_insert_own" on public.teams
  for insert to authenticated with check (auth.uid() = owner_id);
create policy "teams_owner_write" on public.teams
  for update to authenticated using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);
create policy "teams_owner_delete" on public.teams
  for delete to authenticated using (auth.uid() = owner_id);

create policy "members_select_auth" on public.team_members
  for select to authenticated using (true);
create policy "members_insert_own" on public.team_members
  for insert to authenticated with check (auth.uid() = user_id);
create policy "members_delete_own" on public.team_members
  for delete to authenticated using (auth.uid() = user_id);
create policy "members_owner_delete" on public.team_members
  for delete to authenticated using (
    exists (select 1 from public.teams t
            where t.id = team_id and t.owner_id = auth.uid())
  );
