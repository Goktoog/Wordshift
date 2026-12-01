-- Sorgu adı: Wordshift | KLIPY GIF ve sohbet v17
-- Önceki arkadaşlar ve özel mesajlar kurulumunun üzerine çalıştırılır.
begin;

-- İlk mesajlaşma sürümünde okunma alanı ve ilgili RPC işlevleri yoktu.
alter table wordshift_private.messages add column if not exists read_at timestamptz;
create index if not exists messages_unread on wordshift_private.messages(recipient) where read_at is null;

create or replace function public.wordshift_can_message(peer uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select wordshift_private.can_message(wordshift_private.messaging_user(),peer);
$$;

alter table wordshift_private.messages
 add column if not exists hidden_sender boolean not null default false,
 add column if not exists hidden_recipient boolean not null default false,
 add column if not exists gif_key text,
 add column if not exists has_caption boolean;

create or replace function public.wordshift_delete_message(message_key bigint, for_everyone boolean)
returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=wordshift_private.messaging_user();
begin
 if for_everyone then
  -- Preserve the request key so an old send retry cannot restore a removed message.
  update wordshift_private.messages set hidden_sender=true,hidden_recipient=true,body='·',gif_key=null,gif_path=null,has_caption=false
   where id=message_key and sender=who;
  if not found then raise exception 'Yalnızca kendi mesajlarını herkesten silebilirsin.';end if;
  delete from wordshift_private.message_images where message_id=message_key;
 else
  update wordshift_private.messages set hidden_sender=hidden_sender or sender=who,
   hidden_recipient=hidden_recipient or recipient=who where id=message_key and who in (sender,recipient);
 end if;
end $$;

create or replace function public.wordshift_clear_chat(peer uuid)
returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=wordshift_private.messaging_user();
begin
 update wordshift_private.messages set hidden_sender=hidden_sender or sender=who,
  hidden_recipient=hidden_recipient or recipient=who
 where (sender=who and recipient=peer and not hidden_sender) or (recipient=who and sender=peer and not hidden_recipient);
end $$;

create or replace function public.wordshift_send_gif(peer uuid,message_body text,request_key uuid,gif_id text)
returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=wordshift_private.messaging_user(); caption text:=trim(coalesce(message_body,''));
begin
 if peer is null or not wordshift_private.can_message(who,peer) then raise exception 'Mesaj göndermek için karşılıklı takip gerekir.';end if;
 if gif_id is null or gif_id !~ '^klipy:[A-Za-z0-9][A-Za-z0-9_-]{0,249}$' or
  request_key is null or char_length(caption)>2000 then raise exception 'Geçersiz GIF veya açıklama.';end if;
 insert into wordshift_private.messages(sender,recipient,request_id,body,gif_key,has_caption)
 values(who,peer,request_key,coalesce(nullif(caption,''),'GIF'),gif_id,caption<>'') on conflict(sender,request_id) do nothing;
 if not found and not exists(select 1 from wordshift_private.messages m where m.sender=who and m.recipient=peer
  and m.request_id=request_key and m.gif_key=gif_id and m.body=coalesce(nullif(caption,''),'GIF') and m.has_caption=(caption<>''))
 then raise exception 'Gönderim kimliği daha önce kullanıldı.';end if;
end $$;

revoke all on function public.wordshift_delete_message(bigint,boolean),public.wordshift_clear_chat(uuid),public.wordshift_send_gif(uuid,text,uuid,text) from public,anon;
grant execute on function public.wordshift_delete_message(bigint,boolean),public.wordshift_clear_chat(uuid),public.wordshift_send_gif(uuid,text,uuid,text) to authenticated;

alter table wordshift_private.messages add column if not exists gif_path text;

create or replace function public.wordshift_send_gif(peer uuid,message_body text,request_key uuid,gif_id text,media_path text)
returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=wordshift_private.messaging_user();
begin
 if media_path is null or length(media_path)>512 or media_path !~ '^/ii/([A-Za-z0-9_-]+/)+[A-Za-z0-9_-]+[.]gif$'
 then raise exception 'Geçersiz GIF dosya yolu.';end if;
 perform public.wordshift_send_gif(peer,message_body,request_key,gif_id);
 update wordshift_private.messages m set gif_path=media_path
 where m.sender=who and m.recipient=peer and m.request_id=request_key and m.gif_key=gif_id
 and (m.gif_path is null or m.gif_path=media_path);
 if not found then raise exception 'Gönderim kimliği daha önce kullanıldı.';end if;
end $$;
revoke all on function public.wordshift_send_gif(uuid,text,uuid,text,text) from public,anon;
grant execute on function public.wordshift_send_gif(uuid,text,uuid,text,text) to authenticated;

create or replace function public.wordshift_unread_senders()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare who uuid:=wordshift_private.messaging_user();
begin
 return (
  select coalesce(jsonb_agg(jsonb_build_object('peer',u.sender,'name',coalesce(p.name,'Kullanıcı'),'count',u.n)
                            order by u.last_id desc),'[]'::jsonb)
  from (
   select m.sender,count(*) as n,max(m.id) as last_id from wordshift_private.messages m
   where m.recipient=who and not m.hidden_recipient and m.read_at is null group by m.sender
  ) u left join public.wordshift_profiles p on p.user_id=u.sender
 );
end $$;
revoke all on function public.wordshift_unread_senders() from public,anon;
grant execute on function public.wordshift_unread_senders() to authenticated;

create or replace function public.wordshift_unread_count()
returns bigint language plpgsql stable security definer set search_path='' as $$
declare who uuid:=wordshift_private.messaging_user();
begin
 return (select count(*) from wordshift_private.messages m where m.recipient=who and not m.hidden_recipient and m.read_at is null);
end $$;

create or replace function public.wordshift_mark_read(peer uuid,message_ids bigint[])
returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=wordshift_private.messaging_user();
begin
 update wordshift_private.messages m set read_at=now()
 where m.recipient=who and m.sender=peer and m.id=any(message_ids[1:50]) and m.read_at is null;
end $$;

revoke all on function public.wordshift_can_message(uuid),public.wordshift_unread_count(),public.wordshift_mark_read(uuid,bigint[]) from public,anon;
grant execute on function public.wordshift_can_message(uuid),public.wordshift_unread_count(),public.wordshift_mark_read(uuid,bigint[]) to authenticated;

-- Dosya baytları yalnızca açılan görsel için okunur. Normal sohbet sorguları bunları taşımaz.
create table if not exists wordshift_private.message_images (
 message_id bigint primary key references wordshift_private.messages(id) on delete cascade,
 mime text not null check(mime in ('image/jpeg','image/png','image/webp','image/gif')),
 bytes bytea not null check(octet_length(bytes) between 1 and 4194304)
);
alter table wordshift_private.message_images enable row level security;
revoke all on wordshift_private.message_images from public,anon,authenticated;

create or replace function public.wordshift_send_image(peer uuid, message_body text, request_key uuid, image_base64 text)
returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=wordshift_private.messaging_user(); content text:=trim(coalesce(message_body,''));
 payload bytea; kind text; mid bigint;
begin
 if peer is null or not wordshift_private.can_message(who,peer)
 then raise exception 'Mesaj göndermek için karşılıklı takip gerekir.';end if;
 if request_key is null or char_length(content)>2000 then raise exception 'Mesaj en fazla 2000 karakter olabilir.';end if;
 if image_base64 is null or octet_length(image_base64) not between 4 and 5592408
 then raise exception 'Görsel en fazla 4 MiB olabilir.';end if;
 payload:=decode(image_base64,'base64');
 if octet_length(payload)>4194304 then raise exception 'Görsel en fazla 4 MiB olabilir.';end if;
 kind:=case
  when substring(payload from 1 for 8)=decode('89504e470d0a1a0a','hex') then 'image/png'
  when substring(payload from 1 for 3)=decode('ffd8ff','hex') then 'image/jpeg'
  when substring(payload from 1 for 6) in (decode('474946383761','hex'),decode('474946383961','hex')) then 'image/gif'
  when substring(payload from 1 for 4)=decode('52494646','hex') and substring(payload from 9 for 4)=decode('57454250','hex') then 'image/webp' end;
 if kind is null then raise exception 'JPG, PNG, WebP veya GIF seç.';end if;
 if content='' then content:=case when kind='image/gif' then 'GIF' else 'Görsel' end;end if;

 insert into wordshift_private.messages(sender,recipient,body,request_id,has_caption) values(who,peer,content,request_key,trim(coalesce(message_body,''))<>'')
 on conflict(sender,request_id) do nothing returning id into mid;
 if mid is not null then
  insert into wordshift_private.message_images(message_id,mime,bytes) values(mid,kind,payload);
 elsif not exists(select 1 from wordshift_private.messages m join wordshift_private.message_images i on i.message_id=m.id
   where m.sender=who and m.request_id=request_key and m.recipient=peer and m.body=content and i.bytes=payload)
 then raise exception 'Bu gönderim kimliği başka bir mesaja ait.';end if;
end $$;

create or replace function public.wordshift_message_image(message_key bigint)
returns text language plpgsql stable security definer set search_path='' as $$
declare who uuid:=wordshift_private.messaging_user();
begin
 return (select replace(encode(i.bytes,'base64'),chr(10),'')
  from wordshift_private.messages m join wordshift_private.message_images i on i.message_id=m.id
  where m.id=message_key and ((m.sender=who and not m.hidden_sender) or (m.recipient=who and not m.hidden_recipient)));
end $$;

revoke all on function public.wordshift_send_image(uuid,text,uuid,text),public.wordshift_message_image(bigint) from public,anon;
grant execute on function public.wordshift_send_image(uuid,text,uuid,text),public.wordshift_message_image(bigint) to authenticated;

create or replace function public.wordshift_send_message(peer uuid, message_body text, request_key uuid)
returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=wordshift_private.messaging_user(); content text:=regexp_replace(message_body,'^[[:space:]]+|[[:space:]]+$','','g');
begin
 if not wordshift_private.can_message(who,peer) then raise exception 'Mesaj göndermek için karşılıklı takip gerekir.';end if;
 if content is null or char_length(content) not between 1 and 2000 or request_key is null
 then raise exception 'Mesaj 1 ile 2000 karakter arasında olmalı.';end if;
 insert into wordshift_private.messages(sender,recipient,body,request_id) values(who,peer,content,request_key)
 on conflict(sender,request_id) do nothing;
 if not found and not exists(select 1 from wordshift_private.messages m where m.sender=who and m.request_id=request_key and m.recipient=peer and m.body=content and m.gif_key is null and not exists(select 1 from wordshift_private.message_images i where i.message_id=m.id))
 then raise exception 'Bu gönderim kimliği başka bir mesaja ait.';end if;
end $$;

create or replace function public.wordshift_message_thread(peer uuid, before_id bigint default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare who uuid:=wordshift_private.messaging_user(); allowed boolean:=wordshift_private.can_message(who,peer); items jsonb;
begin
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id::text,'mine',m.sender=who,'unread',m.recipient=who and m.read_at is null,'body',m.body,'time',m.sent_at,'mediaType',case when m.gif_key is not null then 'image/gif' else i.mime end,'gifKey',m.gif_key,'gifPath',m.gif_path,'hasCaption',coalesce(m.has_caption,case when i.mime='image/gif' then m.body<>'GIF' when i.mime is not null then m.body<>'Görsel' else true end)) order by m.id),'[]'::jsonb)
 into items from (select x.* from wordshift_private.messages x
  where ((x.sender=who and x.recipient=peer and not x.hidden_sender) or (x.sender=peer and x.recipient=who and not x.hidden_recipient))
  and (before_id is null or x.id<before_id) order by x.id desc limit 50) m
 left join wordshift_private.message_images i on i.message_id=m.id;
 return jsonb_build_object('name',(select p.name from public.wordshift_profiles p where p.user_id=peer),'canSend',allowed,'items',items);
end $$;
create or replace function public.wordshift_conversations(page_offset integer default 0)
returns table(peer uuid,name text,preview text,sent_at timestamptz) language plpgsql stable security definer set search_path='' as $$
declare who uuid:=wordshift_private.messaging_user();
begin
 return query with mine as (
  select m.id,m.recipient partner,m.body,m.sent_at from wordshift_private.messages m where m.sender=who and not m.hidden_sender
  union all select m.id,m.sender,m.body,m.sent_at from wordshift_private.messages m where m.recipient=who and not m.hidden_recipient
 ), latest as (select distinct on (partner) * from mine order by partner,id desc)
 select l.partner,coalesce(p.name,'Kullanıcı'),left(l.body,90),l.sent_at from latest l
 left join public.wordshift_profiles p on p.user_id=l.partner order by l.id desc limit 50 offset greatest(0,page_offset);
end $$;

notify pgrst, 'reload schema';
commit;
