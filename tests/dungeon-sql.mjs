import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {classes} from '../frontend/src/games/dungeon-rules.js';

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
await db.exec(source('07-Zindan-Duellosu.sql'));
await db.exec(source('07-Zindan-Duellosu.sql'));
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
  await seat(foe);assert.equal((await room('card',s.round,card)).phase,'hand');await seat(actor);s=await room('card',s.round,card);
  const seen=new Set();
  for(let k=0;k<skill.need;k++){
   const token=s.round,word=s.question;assert.equal(s.phase,'quiz');assert.equal(s.dungeon.queue,undefined);
   assert.ok(!seen.has(word.front));seen.add(word.front);
   await seat(foe);assert.equal((await room()).question,undefined);await seat(actor);
   const w=words.find(w=>w.front===word.front||w.back===word.front);
   if(skill.effect==='break'){assert.ok(word.typed);assert.equal(w.level,'C1')}
   const choice=word.options?.indexOf(w.back)??-1;
   s=await room('rune',token,choice,w.front);assert.equal(s.dungeon.reply.ok,true);
   assert.equal((await room('rune',token,choice,w.front)).scores[actor],100*(k+1));
  }
  assert.equal(s.phase,'impact');const [a,b]=[s.dungeon.units[actor],s.dungeon.units[foe]];
  const dmg=(klass.attack+skill.power+(skill.effect==='opening'?2:0))*(s.dungeon.last.critical?2:1)*(skill.effect==='double'?2:1)+(skill.effect==='turret'?3:0);
  assert.equal(b.hp,Math.max(0,klass.hp-dmg));assert.equal(s.dungeon.last.damage,dmg);
  if(['freeze','curse'].includes(skill.effect))assert.equal(b[skill.effect].length,2);
  if(skill.effect==='break'){assert.equal(b.broken.length,2);assert.equal(a.broken.length,1)}
  if(skill.effect==='turret')assert.equal(a.turret,2);
  if(skill.effect==='ward')assert.equal(a.shield,4);
  await expire();await seat(foe);s=await room();
  if(s.status==='active'){
   assert.equal(s.turn,foe+1);
   const target=b.freeze[0]??b.curse[0]??b.hand.find(i=>!b.broken.includes(i));
   if(b.broken.length)assert.equal((await room('card',s.round,b.broken[0])).phase,'hand');
   s=await room('card',s.round,target);
   if(b.curse.length&&b.hp>2)assert.equal(s.dungeon.units[foe].hp,b.hp-2);
   if(s.phase==='quiz'){s=await room('rune',s.round,-1,'incorrect');assert.equal(s.dungeon.last.success,false)}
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
await db.close();
console.log('PASS Dungeon SQL: all 20 skills, both seats, word chains, hard prompts, card effects, stale actions, rematch and repeatable migration');
