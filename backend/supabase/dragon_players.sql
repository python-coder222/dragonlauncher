-- Launcher ochiq turgan o'yinchilarning faqat nicklari (mod logo ko'rsatishi uchun)
create or replace function public.dragon_players()
returns text[] language sql security definer set search_path = public as $$
  select coalesce(array_agg(lower(nickname)), '{}')
  from profiles
  where nickname is not null and status <> 'offline'
    and last_seen > now() - interval '12 hours';
$$;
grant execute on function public.dragon_players() to anon, authenticated;
