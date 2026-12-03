-- Sorgu adı: WordShift 06 - Hazır arşive içerik ekleme
begin;
create or replace function public.wordshift_catalog_add(set_key text, item_key uuid, entry jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
 doc jsonb;
 existing jsonb;
 new_item jsonb;
 lvl text := entry->>'level';
 kind text := entry->>'type';
 question text := btrim(entry->>'front');
 answer text := btrim(entry->>'back');
 opts jsonb := coalesce(entry->'options','[]'::jsonb);
begin
 if not exists(select 1 from public.wordshift_admins where user_id=auth.uid()) then
  raise exception 'Admin yetkisi gerekiyor.';
 end if;
 if item_key is null or jsonb_typeof(entry) is distinct from 'object'
  or entry - array['type','level','front','back','extra','options'] <> '{}'::jsonb
  or length(entry::text)>30000 or jsonb_typeof(entry->'front') is distinct from 'string'
  or jsonb_typeof(entry->'back') is distinct from 'string' or question='' or answer=''
  or lvl is null or lvl not in ('A1','A2','B1','B2','C1','C2')
  or kind is null or kind not in ('word','blank','paragraph','mc','translate')
  or (entry?'extra' and jsonb_typeof(entry->'extra')<>'string') or jsonb_typeof(opts)<>'array'
 then raise exception 'Tür, seviye, içerik ve doğru cevap gerekli.';end if;
 if exists(select from jsonb_array_elements(opts) o where jsonb_typeof(o)<>'string') then
  raise exception 'Seçenekler metin olmalı.';
 end if;
 if set_key='sentence-duel' then
  if kind<>'word' then raise exception 'Cümle türü geçersiz.';end if;
  insert into wordshift_private.sentences(id,level,front,back) values(item_key::text,lvl,question,answer)
   on conflict(id) do nothing;
  if not found and not exists(select from wordshift_private.sentences s where s.id=item_key::text and
   s.level=lvl and s.front=question and s.back=answer) then raise exception 'Bu kayıt kimliği kullanımda.';end if;
  return;
 end if;
 select content into doc from wordshift_private.catalog_sets where id=set_key for update;
 if not found then raise exception 'Hazır set bulunamadı.';end if;
 new_item:=jsonb_build_object('id',item_key::text,'type',kind,'level',lvl,'front',question,'back',answer,
  'extra',coalesce(entry->>'extra',''),'options',opts);
 select v into existing from jsonb_array_elements(doc->'items') v where v->>'id'=item_key::text;
 if found then
  if existing<>new_item then raise exception 'Bu kayıt kimliği kullanımda.';end if;
  return;
 end if;
 update wordshift_private.catalog_sets set content=jsonb_set(doc,'{items}',(doc->'items')||jsonb_build_array(new_item))
 where id=set_key;
end $$;
revoke all on function public.wordshift_catalog_add(text,uuid,jsonb) from public,anon;
grant execute on function public.wordshift_catalog_add(text,uuid,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
