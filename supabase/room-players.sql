-- Wordshift: shows both players' photo, level and XP above the online scoreboard.
-- Run once in the Supabase SQL Editor (after pvp.sql). Safe to run more than once. It only adds functions.
create or replace function wordshift_private.room_players(uid uuid, rid uuid)
returns table(seat integer, name text, avatar text, level text, xp integer)
language plpgsql stable security definer set search_path = '' as $$
declare r wordshift_private.rooms;
begin
 select * into r from wordshift_private.rooms where id = rid;
 if not found or uid is null or not (uid = any(r.players)) then return; end if;
 return query
  select p.ord::integer, coalesce(pr.name, r.names[p.ord]), coalesce(pr.avatar, ''), pr.level, pr.xp
  from unnest(r.players) with ordinality as p(pid, ord)
  left join public.wordshift_profiles pr on pr.user_id = p.pid
  order by p.ord;
end $$;
revoke all on function wordshift_private.room_players(uuid, uuid) from public, anon, authenticated;

create or replace function public.wordshift_pvp_room_players(room_id uuid)
returns table(seat integer, name text, avatar text, level text, xp integer)
language sql stable security definer set search_path = '' as $$
 select * from wordshift_private.room_players(auth.uid(), room_id)
$$;
revoke all on function public.wordshift_pvp_room_players(uuid) from public, anon;
grant execute on function public.wordshift_pvp_room_players(uuid) to authenticated;

create or replace function public.wordshift_guest_room_players(guest_key text, guest_level text, room_id uuid)
returns table(seat integer, name text, avatar text, level text, xp integer)
language sql stable security definer set search_path = '' as $$
 select * from wordshift_private.room_players(wordshift_private.guest_id(guest_key), room_id)
$$;
revoke all on function public.wordshift_guest_room_players(text, text, uuid) from public;
grant execute on function public.wordshift_guest_room_players(text, text, uuid) to anon, authenticated;
