-- Çiz ve Bil: mevcut PvP kurulumunda kalınlık kaydırıcısı ve geri alma desteği.
begin;
create or replace function wordshift_private.guess_hint(guess text,target text) returns text
language plpgsql immutable set search_path='' as $$
declare a text:=wordshift_private.clue_text(guess); b text:=wordshift_private.clue_text(target);
 aw text[]:=string_to_array(a,' '); bw text[]:=string_to_array(b,' '); n int:=0; i int:=1; rest int;
begin
 while n<cardinality(aw) and aw[n+1]=bw[n+1] loop n:=n+1;end loop;
 rest:=cardinality(bw)-n;
 if n>0 and rest>0 then return (case when n=1 then 'İlk kelimeyi bildin!' else 'İlk '||n||' kelimeyi bildin!' end)||' '||rest||' kelime kaldı.';end if;
 if length(a)>=2 and length(b)>=3 and abs(length(a)-length(b))<=1 then
  while i<=length(a) and substr(a,i,1)=substr(b,i,1) loop i:=i+1;end loop;
  if (length(a)=length(b) and (substr(a,i+1)=substr(b,i+1) or (substr(a,i,1)=substr(b,i+1,1) and substr(a,i+1,1)=substr(b,i,1) and substr(a,i+2)=substr(b,i+2))))
   or (length(a)<length(b) and substr(a,i)=substr(b,i+1)) or (length(a)>length(b) and substr(a,i+1)=substr(b,i)) then return 'Çok yaklaştın! Yazımı kontrol et.';end if;
 end if;return 'Tekrar dene.';
end $$;

create or replace function wordshift_private.studio_step(r wordshift_private.rooms, me integer, action text, token integer, value integer, extra jsonb, t timestamptz)
returns wordshift_private.rooms language plpgsql set search_path='' as $$
declare
 q jsonb:=r.deck->r.round_no; message text; normalized text; bad text; point jsonb; undo_count integer;
begin
 if r.phase='feedback' then
  if t<r.deadline then return r; end if;
  if r.round_no+1>=jsonb_array_length(r.deck) then
   r.status:='finished';r.winner:=wordshift_private.score_winner(r.scores);r.reason:='Turlar tamamlandı.';
  else
   r.round_no:=r.round_no+1;r.turn_no:=3-r.turn_no;r.phase:='question';r.event:=null;
   r.studio_log:='[]';r.guesses:='[[],[]]';r.answers:='[null,null]';r.starts_at:=t;r.deadline:=t+interval '75 seconds';
  end if;
  return r;
 end if;
 if t>=r.deadline then message:='Süre doldu.';
 elsif t<r.starts_at or token<>r.round_no then return r;
 elsif action='stroke' and r.mode='draw' and r.turn_no=me and value=jsonb_array_length(r.studio_log) then
  select count(*) into undo_count from jsonb_array_elements(r.studio_log) op where op->>'tool'='undo';
  -- Keep the poll cursor monotonic across undo, retry and reconnect.
  if extra='{"tool":"undo"}'::jsonb then
   if value>2*undo_count then r.studio_log:=r.studio_log||jsonb_build_array(extra);end if;
   return r;
  end if;
  if value-undo_count>=180 then raise exception 'Bu turdaki çizgi sınırına ulaştın.';end if;
  if jsonb_typeof(extra) is distinct from 'object' or octet_length(extra::text)>10000
   or coalesce(extra->>'tool','') not in ('pen','line','fill','rect','ellipse','triangle')
   or coalesce(extra->>'size','') !~ '^([1-9]|1[0-6])$' or jsonb_typeof(extra->'size') is distinct from 'number'
   or coalesce(extra->>'color','') !~ '^(10|11|[0-9])$' or jsonb_typeof(extra->'color') is distinct from 'number'
   or jsonb_typeof(extra->'points') is distinct from 'array' then raise exception 'Geçersiz çizim.';end if;
  if jsonb_array_length(extra->'points') not between 1 and (case when extra->>'tool'='pen' then 512 else 2 end) then raise exception 'Geçersiz çizgi uzunluğu.';end if;
  for point in select jsonb_array_elements(extra->'points') loop
   if jsonb_typeof(point) is distinct from 'array' then raise exception 'Geçersiz nokta.';end if;
   if jsonb_array_length(point)<>2 or jsonb_typeof(point->0) is distinct from 'number' or jsonb_typeof(point->1) is distinct from 'number'
    or coalesce(point->>0,'') !~ '^[0-9]{1,3}$' or coalesce(point->>1,'') !~ '^[0-9]{1,3}$' then raise exception 'Geçersiz nokta.';end if;
   if (point->>0)::int>=256 or (point->>1)::int>=160 then raise exception 'Nokta tahta dışında.';end if;
  end loop;
  r.studio_log:=r.studio_log||jsonb_build_array(jsonb_build_object('tool',extra->'tool','size',extra->'size','color',extra->'color','points',extra->'points'));
 elsif action='clue' and r.mode='taboo' and r.turn_no=me and value=jsonb_array_length(r.studio_log) and value<24 then
  if jsonb_typeof(extra) is distinct from 'string' or length(trim(extra#>>'{}')) not between 1 and 180 then raise exception 'En fazla 180 karakterlik bir ipucu yaz.';end if;
  normalized:=wordshift_private.clue_text(extra#>>'{}');
  if normalized='' then return r;end if;
  select term into bad from jsonb_array_elements_text((q->'banned')||jsonb_build_array(q->>'front')) w(term)
   where strpos(' '||normalized||' ',' '||wordshift_private.clue_text(term)||' ')>0 limit 1;
  if bad is not null then
   r.scores[me]:=r.scores[me]-25;r.wrong_counts[me]:=r.wrong_counts[me]+1;message:='💥 Yasak kelime! Anlatıcı −25 puan.';
  else r.studio_log:=r.studio_log||jsonb_build_array(trim(extra#>>'{}'));end if;
 elsif action='guess' and r.turn_no<>me and jsonb_array_length(r.studio_log)>0 and jsonb_typeof(extra)='string' and length(trim(extra#>>'{}')) between 1 and 200 then
  if r.mode='draw' then
   select count(*) into undo_count from jsonb_array_elements(r.studio_log) op where op->>'tool'='undo';
   if jsonb_array_length(r.studio_log)=2*undo_count then return r;end if;
  end if;
  if r.last_attempt[me]>t-interval '350 milliseconds' then return r;end if;
  r.last_attempt[me]:=t;
  if wordshift_private.clue_text(extra#>>'{}')=wordshift_private.clue_text(q->>'front') then
   r.scores[me]:=r.scores[me]+100;r.scores[r.turn_no]:=r.scores[r.turn_no]+50;
   r.answers:=jsonb_set(r.answers,array[(me-1)::text],jsonb_build_object('ok',true));
   r.correct_counts[me]:=r.correct_counts[me]+1;message:='Buldun! Tahmin +100 · anlatım +50.';
  end if;
  normalized:=case when message is not null then 'Doğru!' else wordshift_private.guess_hint(extra#>>'{}',q->>'front') end;
  r.guesses:=jsonb_set(r.guesses,array[(me-1)::text],(r.guesses->(me-1))||jsonb_build_array(jsonb_build_object('text',trim(extra#>>'{}'),'hint',normalized)));
 end if;
 if message is not null then
  r.phase:='feedback';r.deadline:=t+interval '3 seconds';r.event:=jsonb_build_object('text',message||' Kelime: '||(q->>'front'));
 end if;
 return r;
end $$;
revoke all on function wordshift_private.studio_step(wordshift_private.rooms,integer,text,integer,integer,jsonb,timestamptz) from public,anon,authenticated;
commit;
