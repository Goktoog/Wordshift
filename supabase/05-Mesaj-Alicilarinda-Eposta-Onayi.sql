-- Sorgu adı: WordShift 05 - Mesaj alıcılarında e-posta onayı
-- Mevcut mesajlaşma kurulumuna bir kez uygulayın.
begin;

create or replace function wordshift_private.can_message(who uuid, peer uuid)
returns boolean language sql stable set search_path='' as $$
 select who<>peer and exists(select 1 from auth.users u where u.id=peer and u.is_anonymous is not true and u.email_confirmed_at is not null)
 and (exists(select 1 from public.wordshift_admins a where a.user_id=who) or wordshift_private.are_friends(who,peer));
$$;
revoke all on function wordshift_private.can_message(uuid,uuid) from public,anon,authenticated;

-- Oyun davetleri her hesap için yalnızca karşılıklı takip listesini kullanır.
create or replace function public.wordshift_contacts(friends_only boolean default true, search_name text default '', page_offset integer default 0)
returns table(user_id uuid,name text,level text) language plpgsql stable security definer set search_path='' as $$
declare who uuid:=wordshift_private.messaging_user();
begin
 return query
 with eligible as (
  select f.followee_id as id from public.wordshift_follows f
  join public.wordshift_follows b on b.follower_id=f.followee_id and b.followee_id=who
  where f.follower_id=who
  union
  select account.id from auth.users account where not friends_only and account.id<>who
   and exists(select 1 from public.wordshift_admins a where a.user_id=who)
 )
 select e.id,coalesce(p.name,'Kullanıcı'),p.level from eligible e
 join auth.users u on u.id=e.id and u.is_anonymous is not true and u.email_confirmed_at is not null
 left join public.wordshift_profiles p on p.user_id=e.id
 where strpos(lower(coalesce(p.name,'Kullanıcı')),lower(left(trim(coalesce(search_name,'')),35)))>0
 order by lower(coalesce(p.name,'Kullanıcı')),e.id limit 50 offset greatest(page_offset,0);
end $$;

revoke all on function public.wordshift_contacts(boolean,text,integer) from public,anon;
grant execute on function public.wordshift_contacts(boolean,text,integer) to authenticated;

commit;
