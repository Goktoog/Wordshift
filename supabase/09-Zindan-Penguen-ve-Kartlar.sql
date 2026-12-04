-- Sorgu adı: WordShift 09 - Zindan Penguen ve Kartlar
-- 08 sonrasında bir kez çalıştır.
begin;
create or replace function wordshift_private.dungeon_tr_answer(answer text, meanings text)
returns boolean language sql immutable strict set search_path='' as $fn$
 with keys as (
  select lower(translate(trim(regexp_replace(answer,'[[:space:]]+',' ','g')),'İI','iı')) as guess
 ), variants as (
  select meanings as meaning union all select regexp_split_to_table(meanings,'[,;/|]')
 )
 select exists(select 1 from keys,variants where guess<>'' and
  guess=lower(translate(trim(regexp_replace(meaning,'[[:space:]]+',' ','g')),'İI','iı')));
$fn$;
revoke all on function wordshift_private.dungeon_tr_answer(text,text) from public,anon,authenticated;
create or replace function wordshift_private.dungeon_step(r wordshift_private.rooms, me integer, action text, token integer, value integer, extra jsonb,t timestamptz)
returns wordshift_private.rooms language plpgsql set search_path='' as $$
declare
 rules constant jsonb := $rules$[{"hp":36,"crit":8,"cards":[{"damage":5,"mode":"normal","effect":"slash","need":1},{"damage":7,"mode":"normal","effect":"double","need":4},{"damage":0,"mode":"normal","effect":"guard","need":2},{"damage":6,"mode":"write","effect":"break","need":1}]},{"hp":26,"crit":15,"cards":[{"damage":5,"mode":"normal","effect":"spark","need":2},{"damage":3,"mode":"normal","effect":"freeze","need":2},{"damage":4,"mode":"hard","effect":"curse","need":3},{"damage":7,"mode":"normal","effect":"double","need":5}]},{"hp":31,"crit":0,"cards":[{"damage":5,"mode":"normal","effect":"strike","need":1},{"damage":0,"mode":"normal","effect":"turret","need":2},{"damage":0,"mode":"normal","effect":"overload","need":3},{"damage":7,"mode":"write","effect":"strike","need":1}]},{"hp":27,"crit":15,"cards":[{"damage":5,"mode":"easy","effect":"opening","need":1},{"damage":6,"mode":"normal","effect":"double","need":4},{"damage":5,"mode":"normal","effect":"precise","need":2},{"damage":0,"mode":"normal","effect":"poison","need":3}]},{"hp":30,"crit":10,"cards":[{"damage":0,"mode":"hard","effect":"restore","need":3},{"damage":5,"mode":"easy","effect":"strike","need":1},{"damage":3,"mode":"normal","effect":"ward","need":3},{"damage":4,"mode":"normal","effect":"hex","need":4}]},{"hp":29,"crit":10,"cards":[{"damage":4,"mode":"easy","effect":"strike","need":1},{"damage":0,"mode":"hard","effect":"wall","need":3},{"damage":5,"mode":"normal","effect":"slide","need":2},{"damage":6,"mode":"normal","effect":"freeze","need":4}]}]$rules$::jsonb;
 d jsonb:=coalesce(r.dungeon,'{"units":[null,null],"card":-1,"progress":0,"deal":0,"serial":0}'::jsonb);
 actor int:=r.turn_no-1; foe int:=1-actor;
 a jsonb:=d->'units'->actor; b jsonb:=d->'units'->foe;
 cardno int:=(d->>'card')::int; job jsonb; skill jsonb; effect text;
 idx int; ids jsonb; q jsonb; step int; ok boolean; resolution boolean:=false;
 reason text:='';dmg int:=0;crit boolean:=false;gun boolean:=false;ownloss jsonb:='[]';
 towers jsonb; tower jsonb; survivors jsonb; absorbed int; blocked int:=0; intercepted int:=0;
 wall_blocked int:=0;launched int:=0; healed int:=0; shield_gain int:=0; poison_tick int:=0; bleed_tick int:=0;
begin
 -- A room may already be in progress when the migration is installed.
 for idx in 0..1 loop
  q:=d->'units'->idx;
  if jsonb_typeof(q)='object' and not(q ? 'turrets') then
   towers:='[]';
   if coalesce((q->>'turret')::int,0)>0 then
    towers:=jsonb_build_array(jsonb_build_object('hp',6,'shot',1,'turns',least(3,(q->>'turret')::int)));
   end if;
   d:=jsonb_set(d,array['units',idx::text],(q-'turret')||jsonb_build_object('turrets',towers,'poison',0,'bleed',0));
  end if;
  q:=d->'units'->idx;
  if jsonb_typeof(q)='object' then
   q:='{"spent":[],"wall":0}'::jsonb||q;
   if jsonb_array_length(q->'turrets')>1 then
    q:=q||jsonb_build_object('turrets',jsonb_build_array(q->'turrets'->0));
   end if;
   d:=jsonb_set(d,array['units',idx::text],q);
  end if;
 end loop;
 a:=d->'units'->actor;b:=d->'units'->foe;
 if r.status='placing' then
  r.phase:='class';
  if action='class' and value between 0 and 5 and not r.ready[me] then
   r.ready[me]:=true;r.lives[me]:=(rules->value->>'hp')::int;
   d:=jsonb_set(d,array['units',(me-1)::text],jsonb_build_object('job',value,'hp',r.lives[me],'shield',0,'spent','[]'::jsonb,'wall',0,'turrets','[]'::jsonb,'poison',0,'bleed',0,'hand',wordshift_private.dungeon_pick(4),'freeze','[]'::jsonb,'curse','[]'::jsonb,'broken','[]'::jsonb));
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
     d:=jsonb_set(d,array['units',foe::text,'hand'],wordshift_private.dungeon_pick(4,coalesce((b->'spent'->>0)::int,-1)))||jsonb_build_object('deal',(d->>'deal')::int+1,'card',-1,'progress',0);
    end if;
    r.round_no:=r.round_no+1;
   end if;
  elsif t>=r.deadline then
   resolution:=true;ok:=false;reason:='Süre doldu.';r.wrong_counts[actor+1]:=r.wrong_counts[actor+1]+1;
  elsif r.turn_no=me and token=r.round_no and t>=r.starts_at then
   if r.phase='hand' and action='card' and value between 0 and 3 and not(a->'spent' @> to_jsonb(array[value])) and not(a->'broken' @> to_jsonb(array[value]))
    and (job->'cards'->value->>'effect'<>'overload' or jsonb_array_length(a->'turrets')>0) then
    cardno:=value;skill:=job->'cards'->cardno;
    d:=(d-'reply')||jsonb_build_object('card',value,'progress',0);
    if skill->>'effect'='precise' then
     select coalesce(jsonb_agg(v order by ord),'[]') into ids from jsonb_array_elements(a->'hand') with ordinality x(v,ord) where v<>to_jsonb(value);
     a:=a||jsonb_build_object('spent',jsonb_build_array(value),'hand',ids);
     d:=jsonb_set(d,array['units',actor::text],a);
    end if;
    if a->'curse' @> to_jsonb(array[value]) then
     a:=a||jsonb_build_object('hp',greatest(0,(a->>'hp')::int-2));
     d:=jsonb_set(d,array['units',actor::text],a);
    end if;
    if (a->>'hp')::int=0 then resolution:=true;ok:=false;reason:='Lanet son 2 canı aldı.';
    else
     select jsonb_agg(i order by difficulty desc,k) into ids from
      (select i,(case skill->>'mode' when 'write' then 1 when 'hard' then 1 when 'easy' then -1 else 0 end)
        *(100*coalesce(array_position(array['A1','A2','B1','B2','C1','C2'],r.deck->i->>'level'),0)
          +least(18,length(r.deck->i->>'front'))+random()*8) difficulty,random() k
       from generate_series(0,jsonb_array_length(r.deck)-1) i order by difficulty desc,k limit ((skill->>'need')::int)) picked;
     while jsonb_array_length(ids)<(skill->>'need')::int loop
      ids:=ids||jsonb_build_array(ids->(jsonb_array_length(ids)%jsonb_array_length(r.deck)));
     end loop;
     d:=d||jsonb_build_object('card',value,'progress',0,'queue',ids,'typed',skill->>'mode'='write');
     r.phase:='quiz';r.round_no:=r.round_no+1;r.starts_at:=t;r.deadline:=t+interval '30 seconds';
    end if;
   elsif r.phase='quiz' and action='rune' then
    skill:=job->'cards'->cardno;step:=(d->>'progress')::int;
    idx:=(d->'queue'->>step)::int;q:=r.deck->idx;
    if (d->>'typed')::boolean then
     ok:=jsonb_typeof(extra)='string' and length(extra#>>'{}')<=200 and wordshift_private.dungeon_tr_answer(extra#>>'{}',q->>'back');
    else ok:=value>=0 and value<jsonb_array_length(q->'options') and q->'options'->>value=q->>'back';end if;
    ok:=coalesce(ok,false);
    d:=d||jsonb_build_object('reply',jsonb_build_object('seat',me,'serial',r.round_no,'front',q->>'front','back',q->>'back','ok',ok));
    if ok then
     r.correct_counts[me]:=r.correct_counts[me]+1;r.scores[me]:=r.scores[me]+100;
     if step+1<jsonb_array_length(d->'queue') then
      d:=d||jsonb_build_object('progress',step+1);r.round_no:=r.round_no+1;r.starts_at:=t;r.deadline:=t+interval '30 seconds';
     else resolution:=true;end if;
    else
     resolution:=true;r.wrong_counts[me]:=r.wrong_counts[me]+1;
     reason:='Yanlış cevap.';
    end if;
   end if;
  end if;
  if resolution then
   if ok then
    effect:=skill->>'effect';dmg:=(skill->>'damage')::int;
    if dmg>0 then
     if effect='slide' and (a->>'wall')::int>0 then dmg:=dmg+2;end if;
     if effect='opening' and (b->>'hp')::int=(rules->((b->>'job')::int)->>'hp')::int then dmg:=dmg+2;end if;
     if a->'freeze' @> to_jsonb(array[cardno]) then dmg:=1;
     else crit:=random()*100<(job->>'crit')::int+case when effect='precise' then 35 else 0 end;end if;
     if crit then dmg:=2*dmg;end if;
     if effect='double' then dmg:=2*dmg;end if;
    end if;
    healed:=least((job->>'hp')::int-(a->>'hp')::int,case effect when 'restore' then 10 when 'heal' then 6 else 0 end);
    shield_gain:=least(8-(a->>'shield')::int,case effect when 'guard' then 5 when 'ward' then 4 when 'spark' then 2 else 0 end);
    a:=a||jsonb_build_object('hp',(a->>'hp')::int+healed,'shield',(a->>'shield')::int+shield_gain);
    if effect='poison' then b:=b||jsonb_build_object('poison',(b->>'poison')::int+3);end if;
    towers:=a->'turrets';
    if effect='wall' then a:=a||'{"wall":6}';end if;
    if effect='turret' then towers:='[{"hp":6,"shot":1,"turns":3}]';end if;
    if effect='overload' then launched:=jsonb_array_length(towers);dmg:=6*launched;towers:='[]';
    elsif jsonb_array_length(towers)>0 then
     gun:=true;select dmg+sum((v->>'shot')::int) into dmg from jsonb_array_elements(towers) as shots(v);
    end if;
    a:=a||jsonb_build_object('turrets',towers);
    if effect in ('freeze','curse','hex') then
     select coalesce(jsonb_agg(i),'[]') into ids from (
      select i from generate_series(0,3) i where not (b->'spent' @> jsonb_build_array(i))
       and not (b->'broken' @> jsonb_build_array(i)) order by random() limit (case when effect='hex' then 3 else 2 end)
     ) eligible;
     b:=b||jsonb_build_object(case when effect='freeze' then 'freeze' else 'curse' end,ids);
    end if;
    if effect='break' then b:=b||jsonb_build_object('broken',wordshift_private.dungeon_pick(2,coalesce((b->'spent'->>0)::int,-1)));ownloss:=wordshift_private.dungeon_pick(1,cardno);end if;
    survivors:='[]';
    for tower in select * from jsonb_array_elements(b->'turrets') loop
     absorbed:=least(dmg,(tower->>'hp')::int);intercepted:=intercepted+absorbed;dmg:=dmg-absorbed;
     if (tower->>'hp')::int>absorbed then survivors:=survivors||jsonb_build_array(tower||jsonb_build_object('hp',(tower->>'hp')::int-absorbed));end if;
    end loop;
    wall_blocked:=least(dmg,(b->>'wall')::int);dmg:=dmg-wall_blocked;
    b:=b||jsonb_build_object('wall',(b->>'wall')::int-wall_blocked);
    blocked:=least(dmg,(b->>'shield')::int);dmg:=least((b->>'hp')::int,dmg-blocked);
    b:=b||jsonb_build_object('turrets',survivors,'shield',(b->>'shield')::int-blocked,'hp',(b->>'hp')::int-dmg);
    if (a->>'job')::int=0 and (skill->>'damage')::int>0 and dmg>0 then b:=b||'{"bleed":2}';end if;
   end if;
   if (a->>'hp')::int>0 and (b->>'hp')::int>0 then
    poison_tick:=least((a->>'hp')::int,(a->>'poison')::int);
    bleed_tick:=least((a->>'hp')::int-poison_tick,case when (a->>'bleed')::int>0 then 1 else 0 end);
   end if;
   a:=a||jsonb_build_object('hp',(a->>'hp')::int-poison_tick-bleed_tick,'poison',greatest(0,(a->>'poison')::int-1),'bleed',greatest(0,(a->>'bleed')::int-1));
   select coalesce(jsonb_agg(v||jsonb_build_object('turns',(v->>'turns')::int-1) order by n),'[]'::jsonb)
    into survivors from jsonb_array_elements(b->'turrets') with ordinality as expiry(v,n) where (v->>'turns')::int>1;
   b:=b||jsonb_build_object('turrets',survivors);
   a:=a||jsonb_build_object('freeze','[]'::jsonb,'curse','[]'::jsonb,'broken',ownloss);
   d:=jsonb_set(jsonb_set(d,array['units',actor::text],a),array['units',foe::text],b);
   r.lives[actor+1]:=(a->>'hp')::int;r.lives[foe+1]:=(b->>'hp')::int;
   d:=(d-'queue')||jsonb_build_object('serial',(d->>'serial')::int+1,'last',jsonb_build_object('actor',actor,'card',cardno,'success',ok,'damage',dmg,'reason',reason,'turret',gun,'critical',crit,'wallBlocked',wall_blocked,'blocked',blocked,'intercepted',intercepted,'healed',healed,'shieldGain',shield_gain,'poisonTick',poison_tick,'bleedTick',bleed_tick,'launched',launched));
   r.phase:='impact';r.round_no:=r.round_no+1;r.starts_at:=t;r.deadline:=t+interval '1350 milliseconds';
  end if;
 end if;
 r.dungeon:=d;return r;
end $$;
revoke all on function wordshift_private.dungeon_step(wordshift_private.rooms,integer,text,integer,integer,jsonb,timestamptz) from public,anon,authenticated;
do $install$
declare src text:=pg_get_functiondef('wordshift_private.play_room(uuid,text,uuid,text,integer,integer,jsonb)'::regprocedure); p record;
begin
 for p in select * from (values
 ($before$jsonb_build_object('front',q->>'back','typed',true)$before$,$after$jsonb_build_object('front',q->>'front','typed',true)$after$),
 ($before$  if r.status='active' and r.phase='quiz' and r.turn_no=me then
   q:=r.deck->((r.dungeon->'queue'$before$,$after$  -- Also redact explanations left by an older version in a room already in impact.
  if r.dungeon->'last'->>'reason' like 'Doğru cevap:%' and (r.dungeon->'last'->>'actor')::int<>me-1 then
   result:=jsonb_set(result,'{dungeon,last,reason}',to_jsonb('Yanlış cevap.'::text));
  end if;
  if r.status='active' and r.phase='quiz' and r.turn_no=me then
   q:=r.deck->((r.dungeon->'queue'$after$)) edits(before_text,after_text) loop
  if strpos(src,p.after_text)>0 then continue;end if;
  if strpos(src,p.before_text)=0 then raise exception 'Zindan 09: önce 07 ve 08 kurulumunu kontrol et.';end if;
  src:=replace(src,p.before_text,p.after_text);
 end loop;
 execute src;
end $install$;
commit;
