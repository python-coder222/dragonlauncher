-- DragonWorld xavfsizlik tuzatishlari. rls_direct.sql dan KEYIN, SQL Editor'da bir marta ishga tushiring.
begin;

-- 1) Email boshqalarga ko'rinmaydi, himoyalangan ustunlar o'zgartirilmaydi
revoke all on public.profiles from anon, authenticated;
grant select (id, launcher_id, nickname, nickname_locked, role, avatar_url, status,
              current_server, current_version, last_seen, created_at)
  on public.profiles to anon, authenticated;
grant insert (id, email, nickname, nickname_locked, role, avatar_url, status, last_seen)
  on public.profiles to authenticated;
grant update (nickname, nickname_locked, role, status, current_server, current_version, last_seen, avatar_url)
  on public.profiles to authenticated;

grant usage on sequence public.launcher_id_seq to authenticated;

-- 2) Email va launcher_id ni mijoz emas, baza belgilaydi
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'authenticated' then return new; end if;
  if tg_op = 'INSERT' then
    new.email := (select lower(email) from auth.users where id = new.id);
    new.launcher_id := 'DW-' || nextval('public.launcher_id_seq')::text;
  elsif old.nickname_locked and not public.is_owner()
        and (new.nickname is distinct from old.nickname or not new.nickname_locked) then
    raise exception 'Nickname qulflangan';
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before insert or update on public.profiles
  for each row execute function public.profiles_guard();

-- 3) Emaillar ro'yxati faqat OWNER / ADMIN uchun
create or replace function public.staff_list_users(p_email text default null)
returns setof public.profiles
language sql security definer stable set search_path = public as $$
  select * from public.profiles
  where public.is_staff() and (p_email is null or email = lower(p_email))
  order by created_at desc limit 200;
$$;
revoke all on function public.staff_list_users(text) from public, anon;
grant execute on function public.staff_list_users(text) to authenticated;

-- 4) Do'stlik so'rovi faqat 'pending' bo'lib yaratiladi, tomonlari o'zgarmaydi
drop policy if exists "friendships_insert_requester" on public.friendships;
create policy "friendships_insert_requester" on public.friendships
  for insert with check (auth.uid() = requester_id and status = 'pending');
revoke update on public.friendships from anon, authenticated;
grant update (status, updated_at) on public.friendships to authenticated;

alter function public.is_staff() set search_path = public;
alter function public.is_owner() set search_path = public;
commit;
