-- Wordshift: shows both players' photo, level and XP above the online scoreboard.
-- Run once in the Supabase SQL Editor (after pvp.sql). Safe to run more than once.
create or replace function public.wordshift_pvp_room_players(room_id uuid)
returns table(seat integer, name text, avatar text, level text, xp integer)
language plpgsql stable security definer set search_path = '' as $$
declare r wordshift_private.rooms; who uuid := auth.uid();
begin
 select * into r from wordshift_private.rooms where id = room_id;
 if not found or who is null or not (who = any(r.players)) then return; end if;
 return query
  select p.ord::integer, coalesce(pr.name, r.names[p.ord]), coalesce(pr.avatar, ''), coalesce(pr.level, 'A1'), coalesce(pr.xp, 0)
  from unnest(r.players) with ordinality as p(uid, ord)
  left join public.wordshift_profiles pr on pr.user_id = p.uid
  order by p.ord;
end $$;
revoke all on function public.wordshift_pvp_room_players(uuid) from public, anon;
grant execute on function public.wordshift_pvp_room_players(uuid) to authenticated;
