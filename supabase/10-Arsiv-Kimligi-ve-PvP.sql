-- Sorgu adı: WordShift 10 - Hazır arşiv kimliği ve PvP eşitleme
begin;
create table if not exists wordshift_private.catalog_version (
 singleton boolean primary key check(singleton), version uuid not null default gen_random_uuid()
);
insert into wordshift_private.catalog_version(singleton) values(true) on conflict do nothing;
-- Null content is a tombstone for older saved reviews. Editing never changes the composite key.
create table if not exists wordshift_private.catalog_items (
 archive_id text not null,item_id text not null,content jsonb,primary key(archive_id,item_id)
);
revoke all on wordshift_private.catalog_version,wordshift_private.catalog_items from public,anon,authenticated;
insert into wordshift_private.catalog_items
 select s.id,v->>'id',v from wordshift_private.catalog_sets s cross join lateral jsonb_array_elements(s.content->'items') v
 on conflict(archive_id,item_id) do update set content=excluded.content;
insert into wordshift_private.catalog_items
 select 'sentence-duel',s.id,to_jsonb(s)||'{"type":"word"}'::jsonb from wordshift_private.sentences s
 on conflict(archive_id,item_id) do update set content=excluded.content;

-- Generated vocabulary quizzes in the original imports carry their source phrase
-- in the prompt. Link only exact, unambiguous original pairs; keep authored questions independent.
create or replace function wordshift_private.sync_vocab_quizzes() returns trigger
language plpgsql set search_path='' as $$
declare updated jsonb;
begin
 with old_items as materialized (select v->>'id' id,v from jsonb_array_elements(old.content->'items') v),
 new_items as materialized (select v->>'id' id,v,ord from jsonb_array_elements(new.content->'items') with ordinality a(v,ord)),
 sources as (
  select v->>'front' front,v->>'back' back,min(id) id from old_items where v->>'type'='word'
  group by v->>'front',v->>'back' having count(*)=1
 ), links as (
  select q.id quiz_id,s.id source_id,s.front,s.back from old_items q join sources s
   on q.v->>'front'='“'||s.front||'” kelimesinin / kalıbının Türkçe karşılığı hangisidir?' and q.v->>'back'=s.back
   where q.v->>'type'='mc' and q.v->'source'->>'label'='Wordshift · kaynak kelimeden üretilen alıştırma'
 ), resolved as (
  select n.ord,case when l.source_id is null or n.v is distinct from prior.v then n.v
   when word.id is null then null
   when (word.v->>'front',word.v->>'back') is distinct from (l.front,l.back) then n.v||
    jsonb_build_object('front','“'||(word.v->>'front')||'” kelimesinin / kalıbının Türkçe karşılığı hangisidir?',
     'back',word.v->>'back','extra',(word.v->>'front')||' → '||(word.v->>'back'),
     'options',coalesce((select jsonb_agg(opt) from jsonb_array_elements_text(n.v->'options') opt where opt<>word.v->>'back'),'[]'::jsonb))
   else n.v end v from new_items n left join links l on l.quiz_id=n.id
   left join new_items word on word.id=l.source_id left join old_items prior on prior.id=n.id
 )
 select coalesce(jsonb_agg(v order by ord) filter(where v is not null),'[]'::jsonb) into updated from resolved;
 new.content:=jsonb_set(new.content,'{items}',updated);
 return new;
end $$;
revoke all on function wordshift_private.sync_vocab_quizzes() from public,anon,authenticated;
drop trigger if exists sync_ready_vocab_quizzes on wordshift_private.catalog_sets;
create trigger sync_ready_vocab_quizzes before update of content on wordshift_private.catalog_sets
 for each row execute function wordshift_private.sync_vocab_quizzes();

create or replace function wordshift_private.track_catalog() returns trigger
language plpgsql security definer set search_path='' as $$
declare archive text;
begin
 if tg_table_name='sentences' then
  archive:='sentence-duel';
  if tg_op='DELETE' then
   update wordshift_private.catalog_items set content=null where archive_id=archive and item_id=old.id;
  else
   insert into wordshift_private.catalog_items values(archive,new.id,to_jsonb(new)||'{"type":"word"}'::jsonb)
    on conflict(archive_id,item_id) do update set content=excluded.content;
  end if;
 else
  archive:=case when tg_op='DELETE' then old.id else new.id end;
  if tg_op='DELETE' then
   update wordshift_private.catalog_items set content=null where archive_id=archive;
  else
   with incoming as materialized (select v->>'id' id,v from jsonb_array_elements(new.content->'items') v),
   removed as (update wordshift_private.catalog_items i set content=null where i.archive_id=archive and i.content is not null
    and not exists(select from incoming where id=i.item_id))
   insert into wordshift_private.catalog_items select archive,id,v from incoming
   on conflict(archive_id,item_id) do update set content=excluded.content where catalog_items.content is distinct from excluded.content;
  end if;
 end if;
 update wordshift_private.catalog_version set version=gen_random_uuid();
 -- A waiting room has no game in progress; prevent joining an obsolete deck.
 update wordshift_private.rooms set status='finished',reason='Arşiv güncellendi. Yeni oda oluşturabilirsin.'
 where status='waiting' and (deck @> jsonb_build_array(jsonb_build_object('archiveId',archive)) or (archive='sentence-duel' and mode='sentences'));
 return null;
end $$;
revoke all on function wordshift_private.track_catalog() from public,anon,authenticated;
drop trigger if exists track_ready_archive on wordshift_private.catalog_sets;
create trigger track_ready_archive after insert or update or delete on wordshift_private.catalog_sets
 for each row execute function wordshift_private.track_catalog();
drop trigger if exists track_ready_sentences on wordshift_private.sentences;
create trigger track_ready_sentences after insert or update or delete on wordshift_private.sentences
 for each row execute function wordshift_private.track_catalog();

create or replace function public.wordshift_catalog_sync(known_version text) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when v.version::text is distinct from known_version then public.wordshift_catalog()||
  jsonb_build_object('version',v.version,'removed',coalesce((select jsonb_agg(jsonb_build_array(archive_id,item_id))
    from wordshift_private.catalog_items where content is null),'[]'::jsonb)) end
 from wordshift_private.catalog_version v
$$;
revoke all on function public.wordshift_catalog_sync(text) from public;
grant execute on function public.wordshift_catalog_sync(text) to anon,authenticated;

create or replace function wordshift_private.catalog_words(words jsonb) returns jsonb
language plpgsql stable set search_path='' as $$
declare result jsonb;
begin
 if jsonb_typeof(words) is distinct from 'array' or jsonb_array_length(words)>100 or octet_length(words::text)>200000 then
  raise exception 'Geçersiz deste.';
 end if;
 with entries as materialized (
  select w,ord,i.content from jsonb_array_elements(words) with ordinality a(w,ord)
  left join wordshift_private.catalog_items i on i.archive_id=w->>'archiveId' and i.item_id=w->>'itemId'
  where w->>'archiveId' is null or i.content is not null
 ), canonical as (
  select case when content is null then w else
   (w-'options')||jsonb_build_object('front',content->>'front','back',content->>'back','level',content->>'level','type',content->>'type')||
   case when w?'options' then jsonb_build_object('options',case when jsonb_array_length(coalesce(content->'options','[]'))>0 then content->'options'
    else coalesce((select jsonb_agg(candidate) from (select distinct coalesce(other.content,other.w)->>'back' candidate
     from entries other where coalesce(other.content,other.w)->>'back'<>content_value.answer limit 3) choices),'[]') end) else '{}' end end v,ord
  from entries cross join lateral (select content->>'back' answer) content_value
 )
 select coalesce(jsonb_agg(v order by ord),'[]') into result from canonical;
 return result;
end $$;
revoke all on function wordshift_private.catalog_words(jsonb) from public,anon,authenticated;

do $install$
declare src text:=pg_get_functiondef('wordshift_private.play_lobby(uuid,text,text,text,jsonb,text,text,text)'::regprocedure); change record;
begin
 for change in select * from (values
 ($old$ perform pg_advisory_xact_lock(763091);$old$,$new$ perform pg_advisory_xact_lock(763091);
 if action<>'resume' then perform 1 from wordshift_private.catalog_version for share;end if;$new$),
 ($old$ if game_mode='sentences' then
  select jsonb_agg$old$,$new$ -- WS10: resolve archived senses before sampling. Keep user-authored decks independent.
 if game_mode<>'sentences' and exists(select from jsonb_array_elements(words) w where w->>'archiveId' is not null) then
  words:=wordshift_private.catalog_words(words);
  if jsonb_array_length(words)=0 then raise exception 'Seçilen içerik arşivden silindi.';end if;
 end if;
 if game_mode='sentences' then
  select jsonb_agg$new$),
 ($old$jsonb_build_object('front',front,'back',back,'options',(select jsonb_agg(token$old$,$new$jsonb_build_object('archiveId','sentence-duel','itemId',id,'front',front,'back',back,'options',(select jsonb_agg(token$new$),
 ($old$select jsonb_agg(to_jsonb(chosen)) into deck_data from (
   select d.front,d.back from wordshift_private.drawing_words d where d.front in (select lower(trim(w->>'front')) from jsonb_array_elements(words) w)
   order by random() limit 6) chosen;$old$,$new$select jsonb_agg(jsonb_strip_nulls(to_jsonb(chosen))) into deck_data from (select * from (
   select distinct on (lower(trim(w->>'front'))) trim(w->>'front') front,trim(w->>'back') back,w->>'archiveId' as "archiveId",w->>'itemId' as "itemId"
   from jsonb_array_elements(words) w join wordshift_private.drawing_words d on d.front=lower(trim(w->>'front'))
   where length(trim(w->>'back'))>0 order by lower(trim(w->>'front'))) eligible_draw order by random() limit 6) chosen;
  if deck_data is null and exists(select from jsonb_array_elements(words) w where w->>'archiveId' is not null) then raise exception 'Bu arşivde çizilebilir kart kalmadı.';end if;$new$),
 ($old$left(trim(w->>'back'),200) back,
    (select jsonb_agg(b$old$,$new$left(trim(w->>'back'),200) back,w->>'archiveId' as "archiveId",w->>'itemId' as "itemId",
    (select jsonb_agg(b$new$),
 ($old$end choices, ord$old$,$new$end choices,w->>'archiveId' as aid,w->>'itemId' as iid, ord$new$),
 ($old$select front,back,kind,ord,(select$old$,$new$select front,back,kind,aid,iid,ord,(select$new$),
 ($old$jsonb_build_object('front',front,'back',back,'type',kind$old$,$new$jsonb_build_object('archiveId',aid,'itemId',iid,'front',front,'back',back,'type',kind$new$),
 ($old$left(trim(w->>'back'),300) back
$old$,$new$left(trim(w->>'back'),300) back,w->>'archiveId' as "archiveId",w->>'itemId' as "itemId"
$new$),
 ($old$(lower(front)) front,back from clean$old$,$new$(lower(front)) * from clean$new$),
 ($old$select c.front,c.back,(select$old$,$new$select c.*,(select$new$)
 ) changes(before_sql,after_sql) loop
  if strpos(src,change.after_sql)>0 then continue;end if;
  if strpos(src,change.before_sql)=0 then raise exception 'WordShift 10: önce güncel PvP ve Zindan 09 kurulumunu kontrol et (%).',left(change.before_sql,80);end if;
  src:=replace(src,change.before_sql,change.after_sql);
 end loop;
 execute src;
end $install$;

do $install$
declare src text:=pg_get_functiondef('wordshift_private.play_room(uuid,text,uuid,text,integer,integer,jsonb)'::regprocedure); change record;
begin
 for change in select * from (values
 ($old$r.replay_offer->>'mode'=r.mode and r.mode<>'draw' then$old$,$new$r.replay_offer->>'mode'=r.mode and r.mode not in ('draw','sentences') and not exists(select from jsonb_array_elements(r.deck) v where v->>'archiveId' is not null) then$new$),
 ($old$case when r.mode='draw' and r.replay_offer->>'mode'='draw' then r.deck$old$,$new$case when r.replay_offer->>'mode'=r.mode then r.deck$new$),
 ($old$'key',i,'text',r.deck->i->>'front'$old$,$new$'key',i,'archiveId',r.deck->i->>'archiveId','itemId',r.deck->i->>'itemId','text',r.deck->i->>'front'$new$),
 ($old$'secret',q->>'front','banned'$old$,$new$'secret',q->>'front','secretMeaning',q->>'back','banned'$new$),
 ($old$ if r.mode in ('crossing','tower','detective') then
  result:=$old$,$new$ if result?'question' and q->>'archiveId' is not null then
  result:=jsonb_set(result,'{question}',(result->'question')||jsonb_build_object('archiveId',q->>'archiveId','itemId',q->>'itemId'));
 end if;
 if r.mode in ('crossing','tower','detective') then
  result:=$new$)
 ) changes(before_sql,after_sql) loop
  if strpos(src,change.after_sql)>0 then continue;end if;
  if strpos(src,change.before_sql)=0 then raise exception 'WordShift 10: önce güncel PvP ve Zindan 09 kurulumunu kontrol et (%).',left(change.before_sql,80);end if;
  src:=replace(src,change.before_sql,change.after_sql);
 end loop;
 execute src;
end $install$;

do $install$
declare src text:=pg_get_functiondef('wordshift_private.dungeon_step(wordshift_private.rooms,integer,text,integer,integer,jsonb,timestamptz)'::regprocedure); change record;
begin
 for change in select * from (values
 ($old$'reply',jsonb_build_object('seat',me,'serial',r.round_no,'front',q->>'front'$old$,$new$'reply',jsonb_build_object('seat',me,'serial',r.round_no,'archiveId',q->>'archiveId','itemId',q->>'itemId','front',q->>'front'$new$)
 ) changes(before_sql,after_sql) loop
  if strpos(src,change.after_sql)>0 then continue;end if;
  if strpos(src,change.before_sql)=0 then raise exception 'WordShift 10: önce güncel PvP ve Zindan 09 kurulumunu kontrol et (%).',left(change.before_sql,80);end if;
  src:=replace(src,change.before_sql,change.after_sql);
 end loop;
 execute src;
end $install$;

notify pgrst,'reload schema';
commit;
