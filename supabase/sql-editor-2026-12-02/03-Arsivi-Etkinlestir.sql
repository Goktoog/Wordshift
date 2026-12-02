-- Sorgu adı: Wordshift 2026-12-02 03 - Arşiv ve maç tepkileri
begin;
create table if not exists wordshift_private.catalog_sets(id text primary key, position integer not null, content jsonb not null);
create table if not exists wordshift_private.catalog_imports(id text primary key);
revoke all on wordshift_private.catalog_sets,wordshift_private.catalog_imports from public,anon,authenticated;

do $install$
declare
 spec record;
 checked_count int;
 digest text;
 archive jsonb;
begin
 for spec in select * from (values
('starter-a1',0,1066,'bf7ec6a8158c4bf70b7e3d01ba164895',$meta${"id":"starter-a1","name":"A1","description":"A1 kelime listesi ve düzeye uygun özgün alıştırmalar.","starterSource":true,"publicSource":true,"ownerId":"wordshift-starters","authorName":"Wordshift başlangıç kütüphanesi","catalogVersion":1}$meta$),
('starter-a2',1,1283,'113f92fb946683a3181025db97e34a20',$meta${"id":"starter-a2","name":"A2","description":"A2 kelime listesi ve düzeye uygun özgün alıştırmalar.","starterSource":true,"publicSource":true,"ownerId":"wordshift-starters","authorName":"Wordshift başlangıç kütüphanesi","catalogVersion":1}$meta$),
('starter-b1',2,2061,'897a9b8736a95df508953db88aa478d2',$meta${"id":"starter-b1","name":"B1","description":"B1 kelime listesi ve düzeye uygun özgün alıştırmalar.","starterSource":true,"publicSource":true,"ownerId":"wordshift-starters","authorName":"Wordshift başlangıç kütüphanesi","catalogVersion":1}$meta$),
('starter-b2',3,2801,'aabac36a05d0bd63c9938c1239a518d2',$meta${"id":"starter-b2","name":"B2","description":"B2 kelime listesi ve düzeye uygun özgün alıştırmalar.","starterSource":true,"publicSource":true,"ownerId":"wordshift-starters","authorName":"Wordshift başlangıç kütüphanesi","catalogVersion":1}$meta$),
('starter-c1',4,1040,'a0cecf893e451da5bf62e23574cfea63',$meta${"id":"starter-c1","name":"C1","description":"İleri düzey akademik kelimeler, çıkarım ve dil bilgisi alıştırmaları.","starterSource":true,"publicSource":true,"ownerId":"wordshift-starters","authorName":"Wordshift başlangıç kütüphanesi","catalogVersion":1}$meta$),
('starter-c2',5,836,'9156dcdc965f11ffe5efe14046ef59a2',$meta${"id":"starter-c2","name":"C2","description":"C2 düzeyinde İngilizce kelime ve kalıplar.","starterSource":true,"publicSource":true,"ownerId":"wordshift-starters","authorName":"Wordshift başlangıç kütüphanesi","catalogVersion":1}$meta$),
('starter-yds',6,779,'1b74b09465f0d18031cd3964cb33bb71',$meta${"id":"starter-yds","name":"YDS","description":"2026 Nisan PDF’indeki 80 soru, şık kelimeleri ve özgün YDS alıştırmaları.","starterSource":true,"publicSource":true,"ownerId":"wordshift-starters","authorName":"Wordshift başlangıç kütüphanesi","catalogVersion":1}$meta$),
('starter-yokdil',7,486,'36c725e1c4e9973caafbc805a6df61e9',$meta${"id":"starter-yokdil","name":"YÖKDİL","description":"Akademik kelimeler ve özgün sağlık, fen ve sosyal bilimler alıştırmaları.","starterSource":true,"publicSource":true,"ownerId":"wordshift-starters","authorName":"Wordshift başlangıç kütüphanesi","catalogVersion":1}$meta$)
 ) as expected(id,position,total,digest,meta)
 loop
  -- Daha önce aktarılan bir setin admin düzenlemelerini ve silmelerini koru.
  insert into wordshift_private.catalog_imports(id) values (spec.id) on conflict do nothing;
  if not found then continue;end if;
  if to_regclass('public.wordshift_20261202_aktarim') is null then
   raise exception 'Önce 01 dosyasını çalıştır ve 02 CSV dosyasını aktar.';
  end if;
  select count(*),md5(string_agg(payload,',' order by item_pos)),jsonb_agg(payload::jsonb order by item_pos)
   into checked_count,digest,archive
   from (select distinct item_pos,substr(payload,5) as payload from public.wordshift_20261202_aktarim where set_id=spec.id and left(payload,4)='ws1:') rows;
  if checked_count<>spec.total or digest is distinct from spec.digest then
   raise exception '% aktarımı eksik veya dosya değişmiş. Beklenen % kayıt, bulunan %. Orijinal CSV dosyasını kontrol et.',spec.id,spec.total,checked_count;
  end if;
  insert into wordshift_private.catalog_sets(id,position,content)
   values(spec.id,spec.position,spec.meta::jsonb||jsonb_build_object('items',archive)) on conflict do nothing;
 end loop;
end $install$;
create or replace function public.wordshift_catalog() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('sets',coalesce((select jsonb_agg(content||jsonb_build_object('revision',md5(content::text)) order by position) from wordshift_private.catalog_sets),'[]'::jsonb),
 'sentences',coalesce((select jsonb_agg(to_jsonb(s)||'{"type":"word"}'::jsonb order by id) from wordshift_private.sentences s),'[]'::jsonb))
$$;
revoke all on function public.wordshift_catalog() from public;
grant execute on function public.wordshift_catalog() to anon,authenticated;

create or replace function public.wordshift_catalog_edit(set_key text,item_key text,previous jsonb,changes jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare doc jsonb; old_item jsonb; pos int; merged jsonb; sentence wordshift_private.sentences;
begin
 if not exists(select 1 from public.wordshift_admins where user_id=auth.uid()) then raise exception 'Admin yetkisi gerekiyor.';end if;
 if changes is not null and (jsonb_typeof(changes)<>'object' or changes - array['front','back','extra','options'] <> '{}'::jsonb or
  coalesce(trim(changes->>'front'),'')='' or coalesce(trim(changes->>'back'),'')='' or length(changes::text)>30000) then raise exception 'Soru ve cevap gerekli.';end if;
 if set_key='sentence-duel' then
  select * into sentence from wordshift_private.sentences where id=item_key for update;
  if not found or (to_jsonb(sentence)||'{"type":"word"}'::jsonb) is distinct from previous then raise exception 'Cümle değişmiş. Arşivi yeniden aç.';end if;
  if changes is null then delete from wordshift_private.sentences where id=item_key;
  else update wordshift_private.sentences set front=changes->>'front',back=changes->>'back' where id=item_key;end if;
  return;
 end if;
 select content into doc from wordshift_private.catalog_sets where id=set_key for update;
 if not found then raise exception 'Set silinmiş.';end if;
 if item_key is null then
  if changes is not null or previous is distinct from to_jsonb(md5(doc::text)) then raise exception 'Set değişmiş. Arşivi yeniden aç.';end if;
  delete from wordshift_private.catalog_sets where id=set_key;return;
 end if;
 select (n-1)::int,v into pos,old_item from jsonb_array_elements(doc->'items') with ordinality a(v,n) where v->>'id'=item_key;
 if pos is null or old_item is distinct from previous then raise exception 'İçerik değişmiş. Arşivi yeniden aç.';end if;
 if changes is not null and (jsonb_typeof(changes->'front') is distinct from 'string' or jsonb_typeof(changes->'back') is distinct from 'string' or
    (changes?'options' and jsonb_typeof(changes->'options')<>'array')) then raise exception 'Geçersiz içerik.';end if;
 if changes?'options' and exists(select from jsonb_array_elements(changes->'options') opt where jsonb_typeof(opt)<>'string') then raise exception 'Seçenekler metin olmalı.';end if;
 if changes is not null and old_item->>'sourceQuestion'='true' and changes->>'back' !~ '^[A-E]$' then raise exception 'Doğru seçenek A–E arasında olmalı.';end if;
 if changes is null then doc:=doc#-array['items',pos::text];
 else merged:=old_item||changes;doc:=jsonb_set(doc,array['items',pos::text],merged);end if;
 update wordshift_private.catalog_sets set content=doc where id=set_key;
end $$;
revoke all on function public.wordshift_catalog_edit(text,text,jsonb,jsonb) from public,anon;
grant execute on function public.wordshift_catalog_edit(text,text,jsonb,jsonb) to authenticated;
alter table wordshift_private.rooms add column if not exists reactions jsonb not null default '[null,null]',
 add column if not exists hud_phase_at timestamptz;
create or replace function wordshift_private.mark_phase() returns trigger language plpgsql set search_path='' as $$
begin
 if (new.phase,new.turn_no,new.deadline,new.status) is distinct from (old.phase,old.turn_no,old.deadline,old.status) then
  new.hud_phase_at:=greatest(clock_timestamp(),new.starts_at);
 end if;return new;
end $$;
create or replace function wordshift_private.check_sentence_deck() returns trigger language plpgsql set search_path='' as $$
begin
 if coalesce(jsonb_array_length(new.deck),0)=0 then raise exception 'Bu seviyede Cümle Düellosu için kayıtlı cümle kalmadı.';end if;
 return new;
end $$;
drop trigger if exists require_sentences on wordshift_private.rooms;
create trigger require_sentences before insert on wordshift_private.rooms for each row when (new.mode='sentences') execute function wordshift_private.check_sentence_deck();
drop trigger if exists hud_phase on wordshift_private.rooms;
create trigger hud_phase before update of phase,turn_no,deadline,status on wordshift_private.rooms for each row execute function wordshift_private.mark_phase();

create or replace function wordshift_private.room_hud(who uuid,lvl text,rid uuid,op text,tok integer,val integer,extra jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare seat int; result jsonb; r wordshift_private.rooms; t timestamptz:=clock_timestamp(); name text:=extra#>>'{}';
begin
 if op='emote' then
  select * into r from wordshift_private.rooms where id=rid for update;
  seat:=array_position(r.players,who);
  if who is null or seat is null or cardinality(r.players)<>2 or r.status not in ('placing','active') then raise exception 'Tepki göndermek için aktif bir maçta olmalısın.';end if;
  if name is null or name not in ('clap','laugh','cry','growl','flag') then raise exception 'Geçersiz tepki.';end if;
  if (r.reactions->(seat-1)->>'at')::timestamptz>t-interval '3 seconds' then raise exception 'Yeni tepki için biraz bekle.';end if;
  update wordshift_private.rooms set reactions=jsonb_set(reactions,array[(seat-1)::text],jsonb_build_object('kind',name,'at',t,'id',gen_random_uuid())) where id=rid;
  op:='poll'; val:=-1;
 end if;
 result:=wordshift_private.play_room(who,lvl,rid,op,tok,val,extra);
 select * into r from wordshift_private.rooms where id=rid;
 if who is null or array_position(r.players,who) is null then raise exception 'Oda üyesi değilsin.';end if;
 return result||jsonb_build_object('reactions',r.reactions,'clockStarts',coalesce(r.race_starts,array[coalesce(r.hud_phase_at,r.starts_at),coalesce(r.hud_phase_at,r.starts_at)]),'clockEnds',coalesce(r.race_ends,array[r.deadline,r.deadline]),'seatFeedback',r.race_feedback);
end $$;
revoke all on function wordshift_private.room_hud(uuid,text,uuid,text,integer,integer,jsonb) from public,anon,authenticated;
create or replace function public.wordshift_pvp_room(room_id uuid,action text default 'poll',token integer default 0,value integer default -1,extra jsonb default 'null') returns jsonb
language sql security definer set search_path='' as $$select wordshift_private.room_hud(auth.uid(),null,room_id,action,token,value,extra)$$;
create or replace function public.wordshift_guest_room(guest_key text,guest_level text,room_id uuid,action text default 'poll',token integer default 0,value integer default -1,extra jsonb default 'null') returns jsonb
language sql security definer set search_path='' as $$select wordshift_private.room_hud(wordshift_private.guest_id(guest_key),case when guest_level in ('A1','A2','B1','B2','C1','C2') then guest_level else 'A1' end,room_id,action,token,value,extra)$$;
revoke all on function public.wordshift_pvp_room(uuid,text,integer,integer,jsonb) from public,anon;
grant execute on function public.wordshift_pvp_room(uuid,text,integer,integer,jsonb) to authenticated;
revoke all on function public.wordshift_guest_room(text,text,uuid,text,integer,integer,jsonb) from public;
grant execute on function public.wordshift_guest_room(text,text,uuid,text,integer,integer,jsonb) to anon,authenticated;

drop table if exists public.wordshift_20261202_aktarim;
notify pgrst,'reload schema';
commit;
select 'Wordshift kurulumu tamamlandı' as durum, count(*) as kayitli_hazir_set from wordshift_private.catalog_sets;
