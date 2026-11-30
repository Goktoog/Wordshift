-- Sorgu adı: Wordshift | Sohbet onarımı ve görseller
-- Önceki arkadaşlar ve özel mesajlar kurulumunun üzerine çalıştırılır.
begin;

-- İlk mesajlaşma sürümünde okunma alanı ve ilgili RPC işlevleri yoktu.
alter table wordshift_private.messages add column if not exists read_at timestamptz;
create index if not exists messages_unread on wordshift_private.messages(recipient) where read_at is null;

create or replace function public.wordshift_can_message(peer uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select wordshift_private.can_message(wordshift_private.messaging_user(),peer);
$$;

create or replace function public.wordshift_unread_count()
returns bigint language plpgsql stable security definer set search_path='' as $$
declare who uuid:=wordshift_private.messaging_user();
begin
 return (select count(*) from wordshift_private.messages m where m.recipient=who and m.read_at is null);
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

 insert into wordshift_private.messages(sender,recipient,body,request_id) values(who,peer,content,request_key)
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
  where m.id=message_key and who in (m.sender,m.recipient));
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
 if not found and not exists(select 1 from wordshift_private.messages m where m.sender=who and m.request_id=request_key and m.recipient=peer and m.body=content and not exists(select 1 from wordshift_private.message_images i where i.message_id=m.id))
 then raise exception 'Bu gönderim kimliği başka bir mesaja ait.';end if;
end $$;

create or replace function public.wordshift_message_thread(peer uuid, before_id bigint default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare who uuid:=wordshift_private.messaging_user(); allowed boolean:=wordshift_private.can_message(who,peer); items jsonb;
begin
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id::text,'mine',m.sender=who,'unread',m.recipient=who and m.read_at is null,'body',m.body,'time',m.sent_at,'mediaType',i.mime) order by m.id),'[]'::jsonb)
 into items from (select x.* from wordshift_private.messages x
  where ((x.sender=who and x.recipient=peer) or (x.sender=peer and x.recipient=who))
  and (before_id is null or x.id<before_id) order by x.id desc limit 50) m
 left join wordshift_private.message_images i on i.message_id=m.id;
 return jsonb_build_object('name',(select p.name from public.wordshift_profiles p where p.user_id=peer),'canSend',allowed,'items',items);
end $$;
notify pgrst, 'reload schema';
commit;
