import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {classes,resolve,initial,fighter,commitCard,matchesTurkish} from '../frontend/src/games/dungeon-rules.js';

const db=new PGlite(), source=name=>readFileSync(new URL('../supabase/'+name,import.meta.url),'utf8');
await db.exec(`create role anon; create role authenticated; create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema public,auth to anon,authenticated;
create table public.wordshift_workspaces(user_id uuid primary key,document jsonb);`);
await db.exec(process.env.DUNGEON_BASE?readFileSync(process.env.DUNGEON_BASE,'utf8'):source('pvp.sql'));
const hudSetup=source('sql-editor-2026-12-02/03-Arsivi-Etkinlestir.sql');
await db.exec(hudSetup.slice(hudSetup.indexOf('alter table wordshift_private.rooms add column if not exists reactions'),hudSetup.indexOf('drop table if exists public.wordshift_20261202_aktarim')));
await db.exec(source('04-Amiral-Batti-Atis.sql'));
await db.exec(source('09-Zindan-Penguen-ve-Kartlar.sql'));
await db.exec(source('09-Zindan-Penguen-ve-Kartlar.sql'));
const ids=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
const words=['cat','green','pencil','cloak','challenge'].map((front,i)=>({front,back:['kedi','yeşil','kalem','pelerin','meydan okuma'][i],level:i===4?'C1':'A1'}));
for(const [i,id] of ids.entries()){
 await db.query('insert into auth.users values($1)',[id]);
 await db.query('insert into public.wordshift_workspaces values($1,$2)',[id,{name:['Ada','Efe'][i],level:'A2'}]);
}
async function seat(i){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[ids[i]]);await db.exec('set role authenticated')}
const query=async(sql,args)=>(await db.query(sql,args)).rows[0].v;
const lobby=(action,code='')=>query('select public.wordshift_pvp_lobby($1,$2,$3,$4,$5) v',[action,'dungeon',JSON.stringify(words),'Test',code]);
let id;
const room=(action='poll',round=0,value=-1,extra=null)=>query('select public.wordshift_pvp_room($1,$2,$3,$4,$5) v',[id,action,round,value,JSON.stringify(extra)]);
async function expire(){await db.exec('reset role');await db.query("update wordshift_private.rooms set deadline=now()-interval '1 second' where id=$1",[id])}
for(const [job,klass] of classes.entries()){
 for(const [card,skill] of klass.cards.entries()){
  await seat(0);id=await lobby('create');const host=await room();await seat(1);await lobby('join',host.code);
  let s=await room('class',0,job);assert.equal(s.status,'placing');await seat(0);s=await room('class',s.round,job);
  const actor=s.turn-1,foe=1-actor;assert.equal(s.phase,'hand');assert.equal(new Set(s.dungeon.units[actor].hand).size,4);
  await seat(foe);assert.equal((await room('card',s.round,card)).phase,'hand');await seat(actor);
  if(skill.effect==='overload'){
   assert.equal((await room('card',s.round,card)).phase,'hand');
   await db.exec('reset role');
   await db.query("update wordshift_private.rooms set dungeon=jsonb_set(dungeon,$2::text[],$3::jsonb) where id=$1",[id,['units',String(actor),'turrets'],JSON.stringify([{hp:6,turns:2,shot:1},{hp:5,turns:3,shot:2}])]);
   await seat(actor);
  }
  const before=structuredClone((await room()).dungeon);before.card=card;commitCard(before.units[actor],card);
  s=await room('card',s.round,card);
  const seen=new Set();
  for(let k=0;k<skill.need;k++){
   const token=s.round,word=s.question;assert.equal(s.phase,'quiz');assert.equal(s.dungeon.queue,undefined);
   assert.ok(!seen.has(word.front));seen.add(word.front);
   await seat(foe);assert.equal((await room()).question,undefined);await seat(actor);
   const w=words.find(w=>w.front===word.front||w.back===word.front);
   if(skill.mode==='write'){assert.ok(word.typed);assert.equal(word.front,w.front);assert.equal(w.level,'C1')}
   const choice=word.options?.indexOf(w.back)??-1;
   s=await room('rune',token,choice,w.back);assert.equal(s.dungeon.reply.ok,true);
   assert.equal((await room('rune',token,choice,w.back)).scores[actor],100*(k+1));
  }
  assert.equal(s.phase,'impact');const [a,b]=[s.dungeon.units[actor],s.dungeon.units[foe]];
  const oldRandom=Math.random;Math.random=()=>s.dungeon.last.critical?0:.999;
  try{resolve(before,true,'')}finally{Math.random=oldRandom}
  assert.deepEqual(s.dungeon.last,before.last);
  for(const idx of [actor,foe]){
   for(const field of ['hp','shield','turrets','poison','bleed','spent','wall'])assert.deepEqual(s.dungeon.units[idx][field],before.units[idx][field]);
  }
  if(['freeze','curse'].includes(skill.effect))assert.equal(b[skill.effect].length,2);
  if(skill.effect==='break'){assert.equal(b.broken.length,2);assert.equal(a.broken.length,1)}
  if(skill.effect==='turret')assert.deepEqual(a.turrets,[{hp:6,shot:1,turns:3}]);
  if(skill.effect==='overload'){assert.equal(s.dungeon.last.damage,6);assert.equal(a.turrets.length,0)}
  if(skill.effect==='hex')assert.equal(b.curse.length,3);
  if(skill.effect==='wall')assert.equal(a.wall,6);
  if(skill.effect==='precise'){assert.deepEqual(a.spent,[2]);assert.equal(a.hand.length,3)}
  if(skill.effect==='ward')assert.equal(a.shield,4);
  await expire();await seat(foe);s=await room();
  if(s.status==='active'){
   assert.equal(s.turn,foe+1);
   const target=b.freeze[0]??b.curse[0]??b.hand.find(i=>!b.broken.includes(i)&&classes[b.job].cards[i].effect!=='overload');
   if(b.broken.length)assert.equal((await room('card',s.round,b.broken[0])).phase,'hand');
   s=await room('card',s.round,target);
   if(b.curse.length&&b.hp>2)assert.equal(s.dungeon.units[foe].hp,b.hp-2);
   if(s.phase==='quiz'){s=await room('rune',s.round,-1,'incorrect');assert.equal(s.dungeon.last.success,false);
    assert.ok(s.dungeon.reply.back);
    await seat(actor);const rival=await room();
    assert.equal(rival.dungeon.reply,null);assert.equal(rival.question,undefined);
    assert.equal(rival.dungeon.last.reason,'Yanlış cevap.');await seat(foe);
   }
  }
  await room('leave');await seat(actor);s=await room();assert.equal(s.status,'finished');
  if(job===0&&card===0){
   s=await room('offer',s.round,-1,{mode:'dungeon',words,title:'Düello'});
   await seat(foe);s=await room('accept_offer',s.round,-1,s.offer.id);assert.ok(s.nextRoom);
   id=s.nextRoom;s=await room();assert.equal(s.dungeon.phase,'class');await room('leave');
  }
 }
}
const guestKeys=ids.map(()=>crypto.randomUUID()+crypto.randomUUID());
const guestLobby=(seat,action,code='')=>query('select public.wordshift_guest_lobby($1,$2,$3,$4,$5,$6,$7) v',[guestKeys[seat],'A1',action,'dungeon',JSON.stringify(words),'Misafir',code]);
const guestRoom=(seat,action='poll',round=0,value=-1)=>query('select public.wordshift_guest_room($1,$2,$3,$4,$5,$6,$7) v',[guestKeys[seat],'A1',id,action,round,value,'null']);
const anon=()=>db.exec('reset role;set role anon');
await anon();id=await guestLobby(0,'create');await guestLobby(1,'join',(await guestRoom(0)).code);
await guestRoom(0,'class',0,0);let live=await guestRoom(1,'class',0,0);
for(let turns=0;live.status!=='finished'&&turns<20;turns++){
 const seat=live.turn-1;
 live=await guestRoom(seat,'card',live.round,0);
 const right=live.question.options.indexOf(words.find(w=>w.front===live.question.front).back);
 live=await guestRoom(seat,'rune',live.round,seat===0?right:-1);
 assert.equal(live.dungeon.last.success,seat===0);await expire();await anon();live=await guestRoom(0);
}
assert.equal(live.status,'finished');assert.equal(live.winner,1);assert.equal(live.lives[1],0);
// Run the same multi-turn scenarios through the PvP clock and the bot combat resolver.
await db.exec('reset role');
async function compare(d,success=true){
 const source=structuredClone(d),turn=d.turn,old=Math.random;
 const answer=success?0:-1;
 const {rows}=await db.query(`with snapshot as (
  select jsonb_populate_record(r,jsonb_build_object('turn_no',$2::int,'lives',$3::int[],
   'status','active','round_no',9,'phase','quiz','starts_at',now()-interval '2 seconds',
   'deadline',now()+interval '3 seconds','deck','[{"front":"x","back":"y","options":["y"]}]'::jsonb,
   'dungeon',$4::jsonb)) r from wordshift_private.rooms r where id=$1)
  select (wordshift_private.dungeon_step(r,$2,'rune',9,$5,null,now())).dungeon d from snapshot`,
  [id,turn+1,d.units.map(u=>u.hp),JSON.stringify({...d,typed:false,queue:[0],progress:0}),answer]);
 const online=rows[0].d; Math.random=()=>online.last.critical?0:.999;
 try{resolve(d,success,success?'':'Yanlış cevap.')}finally{Math.random=old}
 assert.deepEqual(d.last,online.last);
 for(const [i,u] of d.units.entries())for(const field of ['hp','shield','turrets','poison','bleed','spent','wall'])
  assert.deepEqual(online.units[i][field],u[field],classes[source.units[turn].job].cards[source.card].name+' / '+field);
 return d.last;
}
function fight(j,k){return {...initial(),units:[fighter(j),fighter(k)],turn:0,card:0}}
const engineer=fight(2,0);
engineer.card=1;await compare(engineer);engineer.turn=1;await compare(engineer,false);engineer.turn=0;
await compare(engineer);assert.equal(engineer.units[0].turrets.length,1);
engineer.units[0].shield=3;engineer.turn=1;engineer.card=1;engineer.units[1].freeze=[1];
await compare(engineer);assert.deepEqual(engineer.units[0].turrets.map(t=>t.hp),[4]);assert.equal(engineer.units[0].shield,3);
engineer.turn=0;engineer.card=2;await compare(engineer,false);assert.equal(engineer.units[0].turrets.length,1);
await compare(engineer);assert.equal(engineer.last.damage,6);assert.equal(engineer.units[0].turrets.length,0);
engineer.card=1;await compare(engineer);engineer.card=2;await compare(engineer);assert.equal(engineer.last.damage,6);
const expiry=fight(2,4);expiry.card=1;await compare(expiry);expiry.turn=1;
for(let i=0;i<3;i++)await compare(expiry,false);
assert.equal(expiry.units[0].turrets.length,0);
const bow=fight(3,4);bow.card=3;bow.units[1].shield=4;
await compare(bow);assert.equal(bow.units[1].hp,30);bow.turn=1;await compare(bow,false);
assert.equal(bow.last.poisonTick,3);bow.turn=0;await compare(bow);assert.equal(bow.units[1].poison,5);
bow.turn=1;for(const n of [5,4,3,2,1]){await compare(bow,false);assert.equal(bow.last.poisonTick,n)}
assert.equal(bow.units[1].poison,0);assert.equal(bow.units[1].shield,4);
const health=fight(4,0);health.units[0].hp=16;await compare(health);assert.equal(health.units[0].hp,26);assert.equal(health.units[1].hp,36);
health.card=2;await compare(health);health.turn=1;health.card=0;await compare(health);
assert.equal(health.units[0].shield,0);assert.equal(health.units[0].bleed,2);
health.turn=0;await compare(health,false);assert.equal(health.last.bleedTick,1);
// Four-word sets still support a five-question chain. Old rooms retain their turret on migration.
const short=fight(1,2);short.units[1].turret=2;delete short.units[1].turrets;
const deck=words.slice(0,4).map(w=>({...w,options:[w.back]}));
const result=await db.query(`with snapshot as (
 select jsonb_populate_record(r,jsonb_build_object('turn_no',1,'lives',array[26,31],
  'status','active','phase','hand','round_no',1,'starts_at',now()-interval '1 second',
  'deadline',now()+interval '3 seconds','deck',$2::jsonb,'dungeon',$3::jsonb)) r
 from wordshift_private.rooms r where id=$1)
 select (wordshift_private.dungeon_step(r,1,'card',1,3,null,now())).dungeon d from snapshot`,[id,JSON.stringify(deck),JSON.stringify(short)]);
const queued=result.rows[0].d;
assert.equal(queued.queue.length,5);assert.equal(new Set(queued.queue.slice(0,4)).size,4);
assert.deepEqual(queued.units[1].turrets,[{hp:6,turns:2,shot:1}]);
const ice=fight(5,2);ice.card=1;await compare(ice);assert.equal(ice.units[0].wall,6);
ice.turn=1;ice.card=0;await compare(ice);assert.equal(ice.last.wallBlocked,5);assert.equal(ice.units[0].hp,29);
await compare(ice);assert.equal(ice.last.wallBlocked,1);assert.equal(ice.units[0].wall,0);assert.equal(ice.units[0].hp,25);
for(const [value,back,expected] of [[' IŞIK ','ışık; parıltı',true],['İZ','iz / işaret',true],['light','ışık',false],['','ışık',false]]){
 assert.equal(matchesTurkish(value,back),expected);
 assert.equal((await db.query('select wordshift_private.dungeon_tr_answer($1,$2) ok',[value,back])).rows[0].ok,expected);
}
// Once selected, the archer spends the card even if the quiz fails.
await seat(0);id=await lobby('create');let pick=await room();await seat(1);await lobby('join',pick.code);await room('class',0,3);await seat(0);pick=await room('class',0,3);
const archer=pick.turn-1;await seat(archer);pick=await room('card',pick.round,2);assert.deepEqual(pick.dungeon.units[archer].spent,[2]);
pick=await room('rune',pick.round,-1,'');await expire();await seat(1-archer);pick=await room();await expire();await seat(archer);pick=await room();await expire();await seat(archer);pick=await room();
assert.equal(pick.phase,'hand');assert.equal(pick.turn,archer+1);assert.equal(pick.dungeon.units[archer].hand.length,3);
assert.equal((await room('card',pick.round,2)).phase,'hand');
await db.close();
console.log('PASS Dungeon SQL: all 24 skills, both seats, word chains, hard prompts, card effects, stale actions, rematch and repeatable migration');
