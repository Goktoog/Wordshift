-- Mevcut PvP ve takip kurulumu için arkadaş daveti onarımı. Supabase SQL Editor içinde çalıştırın.
begin;

create table if not exists wordshift_private.room_invites (
 room_id uuid not null references wordshift_private.rooms(id) on delete cascade,
 recipient uuid not null references auth.users(id) on delete cascade,
 status text not null default 'pending',created_at timestamptz not null default now(),
 primary key(room_id,recipient)
);
create index if not exists room_invite_inbox on wordshift_private.room_invites(recipient,created_at desc) where status='pending';
alter table wordshift_private.room_invites enable row level security;
revoke all on wordshift_private.room_invites from public,anon,authenticated;

create or replace function wordshift_private.are_friends(first_user uuid, second_user uuid)
returns boolean language plpgsql stable set search_path='' as $$
begin
 return exists(select 1 from public.wordshift_follows f
  join public.wordshift_follows back on back.follower_id=f.followee_id and back.followee_id=f.follower_id
  where f.follower_id=first_user and f.followee_id=second_user);
end $$;
revoke all on function wordshift_private.are_friends(uuid,uuid) from public,anon,authenticated;

create or replace function public.wordshift_room_invites(action text, room_key uuid default null, peer uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); r wordshift_private.rooms; pending_id uuid; result jsonb;
begin
 if who is null then raise exception 'Oturum açmalısın.';end if;
 if action='inbox' then
  select coalesce(jsonb_agg(data order by created_at desc),'[]') into result from (
   select jsonb_build_object('room',g.id,'name',g.names[1],'mode',g.mode,'sentAt',i.created_at) data,i.created_at
   from wordshift_private.room_invites i join wordshift_private.rooms g on g.id=i.room_id
   where i.recipient=who and i.status='pending' and g.status='waiting' and g.created_at>now()-interval '10 minutes'
    and g.seen[1]>now()-interval '30 seconds'
    and wordshift_private.are_friends(g.players[1],who)
   order by i.created_at desc limit 25) recent;
  return result;
 end if;
 if action='accept' then perform pg_advisory_xact_lock(763091);end if;
 select * into r from wordshift_private.rooms where id=room_key for update;
 if not found then raise exception 'Oda artık açık değil.';end if;
 if action in ('send','resend') then
  if r.status<>'waiting' or r.players[1]<>who or r.guests[1] or peer=who or r.created_at<now()-interval '10 minutes' then raise exception 'Bu odadan davet gönderilemiyor.';end if;
  if not wordshift_private.are_friends(who,peer)
   then raise exception 'Davet göndermek için karşılıklı takip gerekir.';end if;
  insert into wordshift_private.room_invites as i(room_id,recipient) values(room_key,peer)
   on conflict(room_id,recipient) do update set status='pending',created_at=excluded.created_at
   where i.status in ('declined','pending') and i.created_at<=now()-interval '10 seconds';
  if action='resend' then
   return (select jsonb_build_object('status',i.status,'seconds',greatest(0,ceil(extract(epoch from i.created_at+interval '10 seconds'-now()))))
      from wordshift_private.room_invites i where i.room_id=room_key and i.recipient=peer);
  end if;
  return (select to_jsonb(i.status) from wordshift_private.room_invites i where i.room_id=room_key and i.recipient=peer);
 end if;
 if not exists(select 1 from wordshift_private.room_invites i where i.room_id=room_key and i.recipient=who and i.status='pending') then raise exception 'Davet artık geçerli değil.';end if;
 if action='decline' then update wordshift_private.room_invites set status='declined' where room_id=room_key and recipient=who;return 'true'::jsonb;end if;
 if action<>'accept' then raise exception 'Geçersiz davet işlemi.';end if;
 if r.status<>'waiting' or not wordshift_private.are_friends(r.players[1],who)
 then raise exception 'Davet artık geçerli değil.';end if;
 pending_id:=wordshift_private.play_lobby(who,null,'resume');
 if pending_id is not null and pending_id<>room_key then
  update wordshift_private.rooms set status='finished',reason='Oda sahibi başka bir daveti kabul etti.'
   where id=pending_id and status='waiting' and players=array[who];
  if not found then raise exception 'Önce mevcut oyun odandan ayrıl.';end if;
 end if;
 if wordshift_private.play_lobby(who,null,'join',r.mode,'[]','',r.code) is distinct from room_key then raise exception 'Oda artık açık değil.';end if;
 update wordshift_private.room_invites set status='accepted' where room_id=room_key and recipient=who;
 return to_jsonb(room_key);
end $$;
revoke all on function public.wordshift_room_invites(text,uuid,uuid) from public,anon;
grant execute on function public.wordshift_room_invites(text,uuid,uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
