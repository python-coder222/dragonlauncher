-- ============================================================
-- DragonWorld Launcher — Direct Supabase RLS Policies (24/7 No Backend Needed)
-- Run this SQL ONCE in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================

-- Helper functions to avoid recursive RLS lookups
create or replace function public.is_staff()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('OWNER', 'ADMIN')
  );
$$;

create or replace function public.is_owner()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'OWNER'
  );
$$;

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.news enable row level security;
alter table public.launcher_config enable row level security;

-- ---- PROFILES ----
drop policy if exists "profiles_auth_read" on public.profiles;
create policy "profiles_auth_read" on public.profiles
  for select using (auth.role() = 'authenticated');

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id and role = 'USER');

drop policy if exists "profiles_update_own_or_owner" on public.profiles;
create policy "profiles_update_own_or_owner" on public.profiles
  for update using (auth.uid() = id or public.is_owner())
  with check (
    (auth.uid() = id and role = (select p.role from public.profiles p where p.id = auth.uid()))
    or public.is_owner()
  );

-- ---- FRIENDSHIPS ----
drop policy if exists "friendships_member_read" on public.friendships;
create policy "friendships_member_read" on public.friendships
  for select using (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists "friendships_insert_requester" on public.friendships;
create policy "friendships_insert_requester" on public.friendships
  for insert with check (auth.uid() = requester_id);

drop policy if exists "friendships_update_addressee" on public.friendships;
create policy "friendships_update_addressee" on public.friendships
  for update using (auth.uid() = addressee_id);

drop policy if exists "friendships_delete_member" on public.friendships;
create policy "friendships_delete_member" on public.friendships
  for delete using (auth.uid() = requester_id or auth.uid() = addressee_id);

-- ---- NEWS ----
drop policy if exists "news_public_read" on public.news;
create policy "news_public_read" on public.news
  for select using (true);

drop policy if exists "news_staff_insert" on public.news;
create policy "news_staff_insert" on public.news
  for insert with check (public.is_staff());

drop policy if exists "news_staff_update" on public.news;
create policy "news_staff_update" on public.news
  for update using (public.is_staff());

drop policy if exists "news_staff_delete" on public.news;
create policy "news_staff_delete" on public.news
  for delete using (public.is_staff());

-- ---- LAUNCHER CONFIG ----
drop policy if exists "config_public_read" on public.launcher_config;
create policy "config_public_read" on public.launcher_config
  for select using (true);

-- Enable Realtime updates on profiles for live friend status
alter publication supabase_realtime add table public.profiles;
