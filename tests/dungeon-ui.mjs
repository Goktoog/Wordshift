import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Window} from 'happy-dom';
const win=new Window({width:375,height:800,url:'http://localhost/',settings:{disableJavaScriptEvaluation:true,disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
Object.assign(globalThis,{window:win,document:win.document,history:win.history,localStorage:win.localStorage});
document.write(readFileSync(new URL('../frontend/index.html',import.meta.url),'utf8').replace(/<script[^>]*>[\s\S]*?<\/script>/g,''));
const state=await import('../frontend/src/core/state.js');
const {begin}=await import('../frontend/src/features/session.js');
const {starterSets}=await import('../frontend/src/features/starters.js');
const set=starterSets[0];
const user={id:'local',name:'Misafir',guest:true,sets:[],level:'A1',xp:0,stats:{correct:0,total:0}};
state.setUser(user);
const q=selector=>document.querySelector(selector);
const click=async selector=>{const button=q(selector);assert.ok(button);assert.equal(button.disabled,false);button.click();await Promise.resolve()};
const prevRandom=Math.random;Math.random=()=>.33;
begin('dungeon',set,'easy',false,{limit:18});
assert.equal(document.querySelectorAll('[data-job]').length,6);
await click('[data-job="5"]');
assert.equal(document.querySelectorAll('.dg-loadout article').length,4);
assert.equal(document.querySelectorAll('[data-card]').length,0);
assert.match(q('.dg-loadout').textContent,/Kutup fırtınası/);
await click('[data-job="0"]');
assert.match(q('.dg-loadout').textContent,/Kılıç darbesi/);
await click('[data-confirm-job="0"]');
assert.equal(document.querySelectorAll('[data-card]').length,4);
assert.match(q('.dg-turn').textContent,/Kat 1\/6/);
assert.match(q('.dg-status.side-1').textContent,/Mağara yarasası/);
const fighter=q('.dg-idle');await click('[data-card="1"]');
const seen=new Set();
for(let step=0;step<4;step++){
 const front=q('.dg-prompt h3').textContent;
 assert.ok(!seen.has(front));seen.add(front);
 const {back}=state.session.pool.find(w=>w.front===front);
 const i=Array.from(document.querySelectorAll('[data-answer-dg]')).find(b=>b.textContent===back).dataset.answerDg;
 assert.equal(q('.dg-idle'),fighter);await click('[data-answer-dg="'+i+'"]');
}
assert.ok(q('.dg-track.melee.double'));assert.match(q('.dg-message').textContent,/14 hasar/);
assert.equal(user.stats.correct,4);assert.equal(user.xp,40);
assert.equal(q('.dg-status.side-1 progress').value,2);
await new Promise(r=>setTimeout(r,1550));assert.match(q('.dg-message').textContent,/Rakibin sırası/);
assert.ok([...document.querySelectorAll('[data-card]')].every(b=>b.disabled));
state.setPage('home');Math.random=prevRandom;
const {mountDungeon}=await import('../frontend/src/games/dungeon.js');
const {fighter:makeFighter,initial,resolve}=await import('../frontend/src/games/dungeon-rules.js');
const stage=document.createElement('div');document.body.appendChild(stage);
const scene=mountDungeon(stage,()=>{}),d={...initial(),phase:'hand',units:[makeFighter(2),makeFighter(4)]};
let round=0;
const paint=()=>scene.update({dungeon:d,me:1,round:++round,names:['Ada','Efe']});
paint();assert.equal(stage.querySelector('[data-card="2"]').disabled,true);
assert.match(stage.querySelector('[data-card="3"] small').textContent,/1 zor kelime · Türkçesini yaz/);
d.units[0].turrets=[{hp:6,shot:1,turns:2}];
d.units[1].shield=4;d.units[1].poison=5;paint();
assert.equal(stage.querySelectorAll('.dg-tower.side-0').length,1);
assert.equal(stage.querySelector('[data-card="2"]').disabled,false);
assert.ok(stage.querySelector('.dg-track.side-1.barrier'));
assert.match(stage.querySelector('.dg-poison').textContent,/^5$/);
d.card=2;resolve(d,true,'');paint();
assert.equal(stage.querySelectorAll('.dg-tower.side-0.rushing').length,1);
assert.equal(stage.querySelector('.dg-track.barrier'),null);
assert.match(stage.querySelector('.dg-message').textContent,/1 taret patladı/);
assert.equal(stage.querySelector('.dg-damage.side-1.hp').textContent,'−2');
assert.equal(stage.querySelector('.dg-damage.side-1.absorbed').textContent,'−4');
d.phase='impact';d.turn=1;d.last={actor:1,success:false,reason:'Yanlış cevap.'};d.reply={back:'GİZLİ'};paint();
assert.ok(!stage.textContent.includes('GİZLİ'));
scene.stop();
// Exercise the complete expedition through the same set, controls and timer used by players.
const realInterval=globalThis.setInterval,realNow=Date.now;
let advanceFrame,clock=realNow();
globalThis.setInterval=(fn,ms,...args)=>{if(ms===150){advanceFrame=fn;return 0}return realInterval(fn,ms,...args)};
Date.now=()=>clock;Math.random=()=>.33;
try{
 begin('dungeon',set,'easy',false,{limit:18});
 await click('[data-job="0"]');await click('[data-confirm-job="0"]');
 const visited=new Set(),stops=[],enemySkills=new Set();let rewardPlayed=false,aimed=false;
 for(let frame=0;frame<400&&!q('.dg-ending');frame++){
  if(q('.dg-market')){
   const heading=q('.dg-market header small').textContent,at=Number(heading.split('.')[0]);stops.push(at);
   if(at===2){
    assert.match(q('[data-gift="card"]').textContent,/Siper yarma/);
    const carried=q('.dg-status.side-0 progress').value;
    await click('[data-gift="card"]');assert.equal(q('.dg-status.side-0 progress').value,Math.min(36,carried+3));
    assert.equal(q('[data-card="4"]').disabled,false);await click('[data-card="4"]');rewardPlayed=true;
   }else{
    assert.equal(at,4);await click('[data-gift="ward"]');
    assert.equal(q('.dg-status.side-0 .dg-shield').textContent,'2');
   }
   continue;
  }
  visited.add(q('.dg-turn').textContent.split(' · ')[0]);
  if(!aimed&&q('[data-target="1"]:not([disabled])')){
   const deadline=q('.dg-clock').textContent;
   await click('[data-target="1"]');assert.equal(q('[data-target="1"]').getAttribute('aria-pressed'),'true');
   assert.equal(q('.dg-clock').textContent,deadline);aimed=true;
  }
  if(q('.dg-turn').textContent.includes(' · Sen')){
   const answer=q('[data-answer-dg]');
   if(answer){
    const back=state.session.pool.find(w=>w.front===q('.dg-prompt h3').textContent).back;
    const choice=[...document.querySelectorAll('[data-answer-dg]')].find(b=>b.textContent===back);
    await click('[data-answer-dg="'+choice.dataset.answerDg+'"]');continue;
   }
   const cards=[...document.querySelectorAll('[data-card]:not([disabled])')];
   if(cards.length){
    const next=[1,4,0,3,2].find(i=>cards.some(b=>Number(b.dataset.card)===i));
    await click('[data-card="'+next+'"]');continue;
   }
   if(q('.dg-prompt form')){
    const back=state.session.pool.find(w=>w.front===q('.dg-prompt h3').textContent).back;
    q('.dg-prompt input').value=back;q('.dg-prompt form').requestSubmit();await Promise.resolve();continue;
   }
  }else if(q('.dg-played strong'))enemySkills.add(q('.dg-played strong').textContent);
  clock+=4000;advanceFrame();await Promise.resolve();
 }
 assert.match(q('.dg-ending h2')?.textContent||'',/Zindan temizlendi/);
 assert.ok(aimed);assert.equal(visited.size,6);assert.deepEqual(stops,[2,4]);assert.ok(rewardPlayed);assert.ok(enemySkills.size>=3);
 await click('.dg-ending button');await click('[data-job="0"]');await click('[data-confirm-job="0"]');
 assert.match(q('.dg-turn').textContent,/Kat 1\/6/);assert.equal(q('[data-card="4"]'),null);
 assert.equal(q('.dg-status.side-0 progress').value,36);
 state.setPage('home');advanceFrame();
}finally{Date.now=realNow;Math.random=prevRandom;globalThis.setInterval=realInterval}

const crawl=await import('../frontend/src/games/dungeon-crawl.js');
for(const [job,fx] of [[1,'crystalRain'],[3,'arrowRain'],[5,'bellySlide']]){
 const d=initial();crawl.startClimb(d,job,'normal');
 const winFloor=()=>{d.pack.forEach(m=>m.hp=0);crawl.advanceWaveTurn(d);crawl.finishEncounter(d)};
 winFloor();const stage=document.createElement('div');document.body.append(stage);
 const scene=mountDungeon(stage,()=>{});
 let frame=0;
 const draw=()=>scene.update({dungeon:d,me:1,round:++frame,solo:true,names:['Ada','Rakip']});
 draw();assert.match(stage.querySelector('.dg-message').textContent,/Kat ödülü/);
 assert.equal(stage.querySelector('[data-card="4"]').disabled,false);
 winFloor();crawl.takeGift(d,'ward');winFloor();
 d.pack[0].hp=1;d.card=4;resolve(d,true,'');draw();
 assert.equal(stage.querySelectorAll('.dg-slot .'+fx).length,3);
 assert.equal(stage.querySelectorAll('.dg-slot .dg-damage.hp').length,3);
 assert.ok(stage.querySelector('.dg-slot .fallen'));assert.ok(!stage.querySelector('.dg-shot'));
 if(job===5){
  assert.ok(stage.querySelector('.sweeping'));
  crawl.advanceWaveTurn(d);resolve(d,false,'');crawl.advanceWaveTurn(d);
  d.card=1;resolve(d,true,'');draw();
  assert.equal(stage.querySelectorAll('.dg-ice-wall.building i').length,3);
  crawl.advanceWaveTurn(d);draw();assert.ok(stage.querySelector('.dg-ice-wall:not(.building)'));
 }
 scene.stop();stage.remove();
}
await win.happyDOM.abort();
console.log('PASS dungeon through a starter set: six classes, cards, unique prompts, guest progress, animation state, HP and bot handoff');
