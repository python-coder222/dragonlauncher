-- Telegram 2FA. security.sql dan keyin SQL Editor'da bir marta ishga tushiring.
begin;
create table if not exists public.tg_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  chat_id bigint, link_token text unique, link_session uuid,
  code_hash text, code_expires timestamptz, code_sent timestamptz, attempts int not null default 0
);
create table if not exists public.tg_sessions (
  session_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade
);
-- Siyosat yo'q: bu jadvallarga faqat server (service role) kiradi
alter table public.tg_links enable row level security;
alter table public.tg_sessions enable row level security;

create or replace function public.mfa_ok() returns boolean
language sql security definer stable set search_path = public as $$
  select not exists (select 1 from tg_links where user_id = auth.uid() and chat_id is not null)
      or exists (select 1 from tg_sessions where user_id = auth.uid()
                 and session_id = (auth.jwt() ->> 'session_id')::uuid);
$$;

do $$
declare t text;
begin
  foreach t in array array['profiles','friendships','news','launcher_config'] loop
    execute format('drop policy if exists mfa_required on public.%I', t);
    execute format('create policy mfa_required on public.%I as restrictive for all to authenticated using (public.mfa_ok()) with check (public.mfa_ok())', t);
  end loop;
end $$;

create or replace function public.staff_list_users(p_email text default null)
returns setof public.profiles
language sql security definer stable set search_path = public as $$
  select * from public.profiles
  where public.is_staff() and public.mfa_ok() and (p_email is null or email = lower(p_email))
  order by created_at desc limit 200;
$$;
commit;
