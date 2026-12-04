-- Sorgu adı: WordShift 07 - Zindan Düellosu
begin;
alter table wordshift_private.rooms drop constraint if exists rooms_mode_check;
alter table wordshift_private.rooms add constraint rooms_mode_check check(mode in ('runner','meteor','blocks','battle','sentences','buzzer','tower','crossing','detective','draw','taboo','dungeon'));
alter table wordshift_private.rooms add column if not exists dungeon jsonb;
create or replace function wordshift_private.dungeon_pick(amount integer,skip_card integer default -1)
returns jsonb language sql volatile set search_path='' as $$
 select coalesce(jsonb_agg(i order by k),'[]') from
 (select i,random() k from generate_series(0,3) i where i<>skip_card order by k limit amount) x;
$$;
create or replace function wordshift_private.dungeon_step(r wordshift_private.rooms, me integer, action text, token integer, value integer, extra jsonb,t timestamptz)
returns wordshift_private.rooms language plpgsql set search_path='' as $$
declare
 rules constant jsonb := $rules$[{"hp":36,"attack":5,"crit":8,"cards":[{"need":1,"power":0,"effect":"strike"},{"need":4,"power":2,"effect":"double"},{"need":2,"power":-2,"effect":"ward"},{"need":1,"power":1,"effect":"break"}]},{"hp":26,"attack":5,"crit":15,"cards":[{"need":1,"power":0,"effect":"spark"},{"need":2,"power":-2,"effect":"freeze"},{"need":3,"power":-1,"effect":"curse"},{"need":4,"power":2,"effect":"double"}]},{"hp":31,"attack":4,"crit":12,"cards":[{"need":1,"power":1,"effect":"pierce"},{"need":3,"power":-2,"effect":"turret"},{"need":1,"power":2,"effect":"break"},{"need":2,"power":-1,"effect":"heal"}]},{"hp":27,"attack":4,"crit":32,"cards":[{"need":1,"power":1,"effect":"opening"},{"need":4,"power":2,"effect":"double"},{"need":2,"power":1,"effect":"precise"},{"need":3,"power":-1,"effect":"freeze"}]},{"hp":30,"attack":4,"crit":10,"cards":[{"need":1,"power":1,"effect":"mend"},{"need":2,"power":-1,"effect":"heal"},{"need":3,"power":-1,"effect":"ward"},{"need":4,"power":0,"effect":"curse"}]}]$rules$::jsonb;
 d jsonb:=coalesce(r.dungeon,'{"units":[null,null],"card":-1,"progress":0,"deal":0,"serial":0}'::jsonb);
 actor int:=r.turn_no-1; foe int:=1-actor;
 a jsonb:=d->'units'->actor; b jsonb:=d->'units'->foe;
 cardno int:=(d->>'card')::int; job jsonb; skill jsonb; effect text;
 idx int; ids jsonb; q jsonb; step int; ok boolean; resolution boolean:=false;
 reason text:='';dmg int:=0;crit boolean:=false;gun boolean:=false;ownloss jsonb:='[]';
begin
 if r.status='placing' then
  r.phase:='class';
  if action='class' and value between 0 and 4 and not r.ready[me] then
   r.ready[me]:=true;r.lives[me]:=(rules->value->>'hp')::int;
   d:=jsonb_set(d,array['units',(me-1)::text],jsonb_build_object('job',value,'hp',r.lives[me],'shield',0,'turret',0,'hand',wordshift_private.dungeon_pick(4),'freeze','[]'::jsonb,'curse','[]'::jsonb,'broken','[]'::jsonb));
   r.round_no:=r.round_no+1;
   if r.ready[1] and r.ready[2] then
    r.status:='active';r.phase:='hand';r.turn_no:=1+floor(random()*2)::int;r.starts_at:=t;r.deadline:=t+interval '30 seconds';
   end if;
  end if;
 elsif r.status='active' then
  job:=rules->((a->>'job')::int);
  if r.phase='impact' then
   if t>=r.deadline then
    if 0=any(r.lives) then r.status:='finished';r.winner:=case when r.lives[1]=0 then 2 else 1 end;r.reason:='Rakibin canı tükendi.';
    else
     r.turn_no:=foe+1;r.phase:='hand';r.starts_at:=t;r.deadline:=t+interval '30 seconds';
     d:=jsonb_set(d,array['units',foe::text,'hand'],wordshift_private.dungeon_pick(4))||jsonb_build_object('deal',(d->>'deal')::int+1,'card',-1,'progress',0);
    end if;
    r.round_no:=r.round_no+1;
   end if;
  elsif t>=r.deadline then
   resolution:=true;ok:=false;reason:='Süre doldu.';r.wrong_counts[actor+1]:=r.wrong_counts[actor+1]+1;
  elsif r.turn_no=me and token=r.round_no and t>=r.starts_at then
   if r.phase='hand' and action='card' and value between 0 and 3 and not(a->'broken' @> to_jsonb(array[value])) then
    cardno:=value;skill:=job->'cards'->cardno;
    if a->'curse' @> to_jsonb(array[value]) then
     a:=a||jsonb_build_object('hp',greatest(0,(a->>'hp')::int-2));
     d:=jsonb_set(d,array['units',actor::text],a);
    end if;
    if (a->>'hp')::int=0 then resolution:=true;ok:=false;reason:='Lanet son 2 canı aldı.';
    else
     select jsonb_agg(i order by difficulty desc,k) into ids from
      (select i,case when skill->>'effect'='break' then coalesce(array_position(array['A1','A2','B1','B2','C1','C2'],r.deck->i->>'level'),0) else 0 end difficulty,random() k
       from generate_series(0,jsonb_array_length(r.deck)-1) i order by difficulty desc,k limit ((skill->>'need')::int)) picked;
     d:=d||jsonb_build_object('card',value,'progress',0,'queue',ids,'typed',skill->>'effect'='break');
     r.phase:='quiz';r.round_no:=r.round_no+1;r.starts_at:=t;r.deadline:=t+interval '30 seconds';
    end if;
   elsif r.phase='quiz' and action='rune' then
    skill:=job->'cards'->cardno;step:=(d->>'progress')::int;
    idx:=(d->'queue'->>step)::int;q:=r.deck->idx;
    if skill->>'effect'='break' then
     ok:=jsonb_typeof(extra)='string' and length(extra#>>'{}')<=200 and lower(trim(extra#>>'{}'))=lower(trim(q->>'front'));
    else ok:=value>=0 and value<jsonb_array_length(q->'options') and q->'options'->>value=q->>'back';end if;
    ok:=coalesce(ok,false);
    d:=d||jsonb_build_object('reply',jsonb_build_object('seat',me,'serial',r.round_no,'front',q->>'front','back',q->>'back','ok',ok));
    if ok then
     r.correct_counts[me]:=r.correct_counts[me]+1;r.scores[me]:=r.scores[me]+100;
     if step+1<(skill->>'need')::int then
      d:=d||jsonb_build_object('progress',step+1);r.round_no:=r.round_no+1;r.starts_at:=t;r.deadline:=t+interval '30 seconds';
     else resolution:=true;end if;
    else
     resolution:=true;r.wrong_counts[me]:=r.wrong_counts[me]+1;
     reason:='Doğru cevap: '||case when skill->>'effect'='break' then q->>'front' else q->>'back' end;
    end if;
   end if;
  end if;
  if resolution then
   if ok then
    effect:=skill->>'effect';dmg:=(job->>'attack')::int+(skill->>'power')::int;
    if effect='opening' and (b->>'hp')::int=(rules->((b->>'job')::int)->>'hp')::int then dmg:=dmg+2;end if;
    if effect='spark' then a:=a||jsonb_build_object('shield',least(8,(a->>'shield')::int+1));end if;
    if effect='pierce' then b:=b||jsonb_build_object('shield',greatest(0,(b->>'shield')::int-2));end if;
    if effect='mend' then a:=a||jsonb_build_object('hp',least((job->>'hp')::int,(a->>'hp')::int+1));end if;
    if a->'freeze' @> to_jsonb(array[cardno]) then dmg:=1;
    else crit:=random()*100<(job->>'crit')::int+case when effect='precise' then 40 else 0 end;end if;
    if crit then dmg:=dmg*2;end if;if effect='double' then dmg:=dmg*2;end if;
    if effect='heal' then a:=a||jsonb_build_object('hp',least((job->>'hp')::int,(a->>'hp')::int+6));end if;
    if effect='ward' then a:=a||jsonb_build_object('shield',least(8,(a->>'shield')::int+4));end if;
    if effect='turret' then a:=a||'{"turret":3}'::jsonb;end if;
    if (a->>'turret')::int>0 then gun:=true;dmg:=dmg+3;a:=a||jsonb_build_object('turret',(a->>'turret')::int-1);end if;
    if effect in ('freeze','curse') then b:=b||jsonb_build_object(effect,wordshift_private.dungeon_pick(2));end if;
    if effect='break' then b:=b||jsonb_build_object('broken',wordshift_private.dungeon_pick(2));ownloss:=wordshift_private.dungeon_pick(1,cardno);end if;
    idx:=greatest(0,dmg-(b->>'shield')::int);
    b:=b||jsonb_build_object('shield',greatest(0,(b->>'shield')::int-dmg),'hp',greatest(0,(b->>'hp')::int-idx));dmg:=idx;
   end if;
   a:=a||jsonb_build_object('freeze','[]'::jsonb,'curse','[]'::jsonb,'broken',ownloss);
   d:=jsonb_set(jsonb_set(d,array['units',actor::text],a),array['units',foe::text],b);
   r.lives[actor+1]:=(a->>'hp')::int;r.lives[foe+1]:=(b->>'hp')::int;
   d:=(d-'queue')||jsonb_build_object('serial',(d->>'serial')::int+1,'last',jsonb_build_object('actor',actor,'card',cardno,'success',ok,'damage',dmg,'reason',reason,'turret',gun,'critical',crit));
   r.phase:='impact';r.round_no:=r.round_no+1;r.starts_at:=t;r.deadline:=t+interval '1350 milliseconds';
  end if;
 end if;
 r.dungeon:=d;return r;
end $$;
revoke all on function wordshift_private.dungeon_pick(integer,integer),wordshift_private.dungeon_step(wordshift_private.rooms,integer,text,integer,integer,jsonb,timestamptz) from public,anon,authenticated;

do $install$
declare src text:=pg_get_functiondef('wordshift_private.play_lobby(uuid,text,text,text,jsonb,text,text,text)'::regprocedure); p record;
begin
 for p in select * from (values
($before$'crossing','detective','draw','taboo') then raise exception 'Geçersiz oyun.'$before$,$after$'crossing','detective','draw','taboo','dungeon') then raise exception 'Geçersiz oyun.'$after$),
($before$mode in ('battle','buzzer') then 'placing'$before$,$after$mode in ('battle','buzzer','dungeon') then 'placing'$after$),
($before$deadline=now()+case when mode in ('taboo','draw')$before$,$after$deadline=now()+case when mode='dungeon' then interval '45 seconds' when mode in ('taboo','draw')$after$),
($before$ select array_agg(i order by random()) into order_data$before$,$after$ if game_mode='dungeon' then
  select jsonb_agg(v||jsonb_build_object('level',coalesce((select w->>'level' from jsonb_array_elements(words) w where trim(w->>'front')=v->>'front' limit 1),lvl)) order by n)
   into deck_data from jsonb_array_elements(deck_data) with ordinality entries(v,n);
 end if;
 select array_agg(i order by random()) into order_data$after$)) changes(old_text,new_text) loop
  if strpos(src,p.new_text)>0 then continue;end if;
  if strpos(src,p.old_text)=0 then raise exception 'Zindan kurulumu: % işlevinin mevcut sürümü uyumlu değil.', 'play_lobby';end if;
  src:=replace(src,p.old_text,p.new_text);
 end loop;
 execute src;
end $install$;

do $install$
declare src text:=pg_get_functiondef('wordshift_private.play_room(uuid,text,uuid,text,integer,integer,jsonb)'::regprocedure); p record;
begin
 for p in select * from (values
($before$'guess','offer','accept_offer'$before$,$after$'guess','class','card','rune','offer','accept_offer'$after$),
($before$case when r.mode='buzzer' then 'Maskot seçim süresi doldu.'$before$,$after$case when r.mode='dungeon' then 'Sınıf seçimi süresi doldu.' when r.mode='buzzer' then 'Maskot seçim süresi doldu.'$after$),
($before$ if ending then
$before$,$after$ if r.mode='dungeon' and r.status in ('placing','active') then
  r:=wordshift_private.dungeon_step(r,me,action,token,value,extra,t);
 end if;
 if ending then
$after$),
($before$'tower','crossing','detective','draw','taboo')
    or octet_length$before$,$after$'tower','crossing','detective','draw','taboo','dungeon')
    or octet_length$after$),
($before$set studio_log=r.studio_log,replay_notice$before$,$after$set dungeon=r.dungeon,studio_log=r.studio_log,replay_notice$after$),
($before$if r.mode='blocks' then
  select jsonb_agg$before$,$after$if r.mode='dungeon' then
  result:=result||jsonb_build_object('dungeon',(coalesce(r.dungeon,'{}')-'queue'-'reply')||jsonb_build_object('phase',r.phase,'turn',r.turn_no-1,'reply',case when (r.dungeon->'reply'->>'seat')::int=me then r.dungeon->'reply' end));
  if r.status='active' and r.phase='quiz' and r.turn_no=me then
   q:=r.deck->((r.dungeon->'queue'->>((r.dungeon->>'progress')::int))::int);
   if (r.dungeon->>'typed')::boolean then
    result:=result||jsonb_build_object('question',jsonb_build_object('front',q->>'back','typed',true));
   else result:=result||jsonb_build_object('question',jsonb_build_object('front',q->>'front','options',q->'options'));end if;
  end if;
 elsif r.mode='blocks' then
  select jsonb_agg$after$)) changes(old_text,new_text) loop
  if strpos(src,p.new_text)>0 then continue;end if;
  if strpos(src,p.old_text)=0 then raise exception 'Zindan kurulumu: % işlevinin mevcut sürümü uyumlu değil.', 'play_room';end if;
  src:=replace(src,p.old_text,p.new_text);
 end loop;
 execute src;
end $install$;

do $install$
declare src text:=pg_get_functiondef('wordshift_private.play_pools(uuid,text,text)'::regprocedure); p record;
begin
 for p in select * from (values
($before$'tower','detective','crossing','draw','taboo'])$before$,$after$'tower','detective','crossing','draw','dungeon','taboo'])$after$)) changes(old_text,new_text) loop
  if strpos(src,p.new_text)>0 then continue;end if;
  if strpos(src,p.old_text)=0 then raise exception 'Zindan kurulumu: % işlevinin mevcut sürümü uyumlu değil.', 'play_pools';end if;
  src:=replace(src,p.old_text,p.new_text);
 end loop;
 execute src;
end $install$;
notify pgrst,'reload schema';
commit;
