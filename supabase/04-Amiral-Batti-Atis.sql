-- Sorgu adı: Wordshift 04 - Amiral Battı atış efektleri
-- 03-Arsivi-Etkinlestir kurulumundan sonra bir kez çalıştır.
begin;
alter table wordshift_private.rooms add column if not exists fleet_headings jsonb not null default '[null,null]';
create or replace function wordshift_private.room_hud(who uuid,lvl text,rid uuid,op text,tok integer,val integer,extra jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare seat int; result jsonb; r wordshift_private.rooms; t timestamptz:=clock_timestamp(); name text:=extra#>>'{}';
 save_heading boolean:=false; headings integer[]; enemy integer; pieces jsonb;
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
 if op='fleet' then
  select * into r from wordshift_private.rooms where id=rid for update;
  seat:=array_position(r.players,who);
  save_heading:=r.mode='battle' and r.status='placing' and seat is not null and not r.ready[seat];
 end if;
 result:=wordshift_private.play_room(who,lvl,rid,op,tok,val,extra);
 select * into r from wordshift_private.rooms where id=rid;
 if who is null or array_position(r.players,who) is null then raise exception 'Oda üyesi değilsin.';end if;
 if r.mode='battle' then
  seat:=array_position(r.players,who); enemy:=3-seat;
  if save_heading and r.ready[seat] then
   -- Use the original bow-to-stern order before play_room sorted the occupied squares.
   select array_agg(case when n=3 then case when val between 0 and 3 then val else 0 end
                         else case ((g->>1)::int-(g->>0)::int) when 1 then 0 when 5 then 1 when -1 then 2 else 3 end end order by n)
     into headings from jsonb_array_elements(extra) with ordinality q(g,n);
   update wordshift_private.rooms set fleet_headings=jsonb_set(fleet_headings,array[(seat-1)::text],to_jsonb(headings)) where id=rid returning * into r;
  end if;
  select coalesce(jsonb_object_agg(cell::text,jsonb_build_array(len,case when dir>=2 then len-1-idx else idx end,dir)), '{}'::jsonb)
  into pieces
  from (
    select cell,len,idx,coalesce((r.fleet_headings->(enemy-1)->>ship)::int,
      case when len>1 and ((r.fleets->(enemy-1)->>(base+1))::int-(r.fleets->(enemy-1)->>base)::int)=5 then 1 else 0 end) dir
    from (values (0,3,0),(1,2,3),(2,1,5)) f(ship,len,base)
    cross join lateral generate_series(0,len-1) g(idx)
    cross join lateral (select (r.fleets->(enemy-1)->>(base+idx))::int cell) c
    where (result->'hits') @> jsonb_build_array(cell)
  ) visible;
  result:=result||jsonb_build_object('wrecks',pieces,'ownHeadings',r.fleet_headings->(seat-1));
 end if;
 return result||jsonb_build_object('reactions',r.reactions,'clockStarts',coalesce(r.race_starts,array[coalesce(r.hud_phase_at,r.starts_at),coalesce(r.hud_phase_at,r.starts_at)]),'clockEnds',coalesce(r.race_ends,array[r.deadline,r.deadline]),'seatFeedback',r.race_feedback);
end $$;
revoke all on function wordshift_private.room_hud(uuid,text,uuid,text,integer,integer,jsonb) from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
