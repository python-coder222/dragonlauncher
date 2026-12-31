-- ============================================================
-- DragonWorld Launcher — Supabase PostgreSQL Schema
-- Run this SQL in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================

-- Sequence for human-friendly Launcher IDs (DW-10001, DW-10002, ...)
create sequence if not exists public.launcher_id_seq start 10001;

-- 1. User Profiles (linked to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  launcher_id text unique not null default ('DW-' || nextval('public.launcher_id_seq')::text),
  email text unique not null,
  nickname text unique,
  nickname_locked boolean not null default false,
  role text not null default 'USER' check (role in ('OWNER', 'ADMIN', 'USER')),
  avatar_url text,
  status text not null default 'offline' check (status in ('offline', 'online', 'in_game')),
  current_server text,
  current_version text,
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Case-insensitive unique nickname index so "MindStudio_" and "mindstudio_" cannot collide
create unique index if not exists profiles_nickname_lower_idx
  on public.profiles (lower(nickname))
  where nickname is not null;

-- 2. Friends & Friend Requests
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friendships_no_self check (requester_id <> addressee_id),
  constraint friendships_unique_pair unique (requester_id, addressee_id)
);

-- 3. Launcher News (created by OWNER / ADMIN)
create table if not exists public.news (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text not null,
  content text not null,
  tag text not null default 'Yangilik',
  image_url text,
  pinned boolean not null default false,
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null default 'DragonWorld Team',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Server & Launcher Config
create table if not exists public.launcher_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into public.launcher_config (key, value)
values (
  'main_server',
  '{
    "name": "DragonWorld",
    "ip": "dragonworld.uz",
    "port": 25565,
    "min_version": "1.20.4",
    "max_version": "1.21.4",
    "recommended_version": "1.21.4",
    "locked": true
  }'::jsonb
)
on conflict (key) do nothing;

-- ============================================================
-- Row Level Security (RLS)
-- Backend uses secret key (bypasses RLS) after verifying JWT.
-- ============================================================
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.news enable row level security;
alter table public.launcher_config enable row level security;

-- Public read access for news & config
drop policy if exists "news_public_read" on public.news;
create policy "news_public_read" on public.news
  for select using (true);

drop policy if exists "config_public_read" on public.launcher_config;
create policy "config_public_read" on public.launcher_config
  for select using (true);

-- Authenticated users can read basic profiles (for friend search/status)
drop policy if exists "profiles_auth_read" on public.profiles;
create policy "profiles_auth_read" on public.profiles
  for select using (auth.role() = 'authenticated');

drop policy if exists "friendships_member_read" on public.friendships;
create policy "friendships_member_read" on public.friendships
  for select using (auth.uid() = requester_id or auth.uid() = addressee_id);
