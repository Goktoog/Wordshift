import assert from 'node:assert/strict';
import {classes,canPlay,commitCard,fighter,initial,kit,nextHand,resolve} from '../frontend/src/games/dungeon-rules.js';
import {startClimb,advanceWaveTurn,selectTarget,dungeonBotChance,finishEncounter,takeGift,floorCount} from '../frontend/src/games/dungeon-crawl.js';

function victory(d){
 d.pack.forEach(m=>m.hp=0);advanceWaveTurn(d);finishEncounter(d);
}
for(const difficulty of ['easy','normal','hard']){
 for(const [job,base] of classes.entries()){
  const d=initial();assert.ok(startClimb(d,job,difficulty));
  const visited=new Set();
  for(let n=1;n<=floorCount;n++){
   const [hero,mob]=d.units;
   assert.equal(d.floor,n);assert.equal(new Set(hero.hand).size,hero.hand.length);
   assert.ok(hero.hand.length<=4);assert.equal(kit(mob).cards.length,3);
   assert.ok(!classes.some(c=>c.name===kit(mob).name));d.pack.forEach(enemy=>visited.add(kit(enemy).id));
   // Every creature's complete chain, including the difficult-word bonus, stays within the damage cap.
   for(const [i,skill] of kit(mob).cards.entries()){
    const sim=structuredClone(d);sim.turn=1;sim.card=i;sim.hardMobWord=true;resolve(sim,true,'');
    assert.ok(sim.last.damage<=(kit(mob).id==='dragon'?5:6));assert.equal(sim.last.critical,false);
    if(kit(mob).id==='dragon'){
     assert.equal(mob.hp,{easy:48,normal:54,hard:60}[difficulty]);
     assert.deepEqual(kit(mob).cards.map(c=>c.effect),['stomp','strike','tailSweep']);
     assert.equal(sim.last.damage,Math.min(skill.damage+1,5));
    }
    if(skill.damage)assert.ok(sim.last.damage>=skill.damage);
   }
   if(n===1&&job===3){commitCard(hero,2);assert.ok(!canPlay(hero,2))}
   hero.hp=9;hero.poison=2;hero.bleed=1;hero.wall=3;
   victory(d);
   if(n===floorCount){assert.equal(d.phase,'finished');break}
   if(n===2||n===4){
    assert.equal(d.phase,'merchant');
    assert.ok(!takeGift(d,'invalid'));assert.ok(takeGift(d,'card'));assert.ok(!takeGift(d,'card'));
    const newHero=d.units[0],reward=kit(newHero).cards.length-1;
    assert.ok(canPlay(newHero,reward));assert.ok(kit(newHero).cards[reward].art);
    const attack=structuredClone(d);attack.card=reward;resolve(attack,true,'');assert.ok(attack.last.damage>0);
   }
   assert.equal(d.units[0].hp,12);assert.equal(d.units[0].poison,0);assert.equal(d.units[0].bleed,0);
   assert.equal(d.units[0].wall,0);assert.equal(d.phase,'hand');
   if(job===3)assert.ok(!d.units[0].hand.includes(2));
  }
  assert.equal(visited.size,7);assert.equal(base.cards.length,4);assert.equal(fighter(job).hand.length,4);
 }
}
const d=initial();startClimb(d,5,'normal');victory(d);victory(d);
assert.ok(!takeGift(d,'heal'));d.units[0].hp=1;assert.ok(takeGift(d,'heal'));assert.equal(d.units[0].hp,classes[5].hp);
victory(d);victory(d);assert.ok(takeGift(d,'ward'));assert.equal(d.units[0].shield,2);
d.units[0].shield=0;victory(d);assert.equal(d.units[0].shield,2);
d.units[0].hp=0;nextHand(d);finishEncounter(d);assert.equal(d.phase,'finished');assert.ok(!takeGift(d,'heal'));
console.log('PASS six-floor expedition: all heroes and difficulties, capped enemies, HP carryover, both shops, reward draws, death and final victory.');

const group=initial();startClimb(group,0,'normal');
victory(group);victory(group);takeGift(group,'ward');victory(group);
assert.equal(group.pack.length,3);
assert.deepEqual(group.pack.map(m=>m.hp),[10,13,16]);
assert.ok(selectTarget(group,1));group.phase='quiz';assert.ok(!selectTarget(group,2));
group.pack[1].hp=5;group.pack[2].hp=20;group.card=1;
kit(group.units[0]).cards=[...kit(group.units[0]).cards];kit(group.units[0]).cards[1]={...kit(group.units[0]).cards[1],damage:60};
resolve(group,true,'');assert.equal(group.last.damage,5);
assert.deepEqual(group.pack.map(m=>m.hp),[10,0,20]);
advanceWaveTurn(group);assert.equal(group.units[1],group.pack[0]);
resolve(group,false,'');advanceWaveTurn(group);assert.ok(!selectTarget(group,1));assert.ok(selectTarget(group,0));
resolve(group,false,'');advanceWaveTurn(group);assert.equal(group.units[1],group.pack[2]);
group.pack[2].poison=21;resolve(group,false,'');advanceWaveTurn(group);
assert.equal(group.phase,'hand');assert.equal(group.turn,0);assert.equal(group.units[1],group.pack[0]);
victory(group);takeGift(group,'ward');victory(group);
const dragon=group.units[1],hero=group.units[0];assert.equal(kit(dragon).id,'dragon');assert.equal(dragon.hp,54);
group.turn=1;group.card=1;hero.shield=8;resolve(group,true,'');assert.ok(!hero.burn);
hero.shield=0;resolve(group,true,'');assert.equal(hero.burn,2);
group.turn=0;for(const duration of [1,0]){const hp=hero.hp;resolve(group,false,'');assert.equal(group.last.burnTick,1);assert.equal(hero.hp,hp-1);assert.equal(hero.burn,duration)}
resolve(group,false,'');assert.ok(!group.last.burnTick);
// Seeded comparison with the prior 62% per-word probability on B1.
let seed=42;const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
function simulate(chance,length){
 let completed=0;
 for(let i=0;i<50000;i++){let good=true;for(let j=0;j<length;j++)if(random()>=chance)good=false;if(good)completed++}
 return completed/50000;
}
const accuracy=dungeonBotChance('normal','B1');
const old=simulate(.62,3),now=simulate(accuracy,3);
assert.ok(old>.22&&old<.26);assert.ok(now>.66&&now<.71);
assert.ok(dungeonBotChance('normal','C1')<accuracy);
assert.ok(dungeonBotChance('normal','B1',2)>accuracy);assert.ok(dungeonBotChance('hard','B1',8)<1);
console.log('B1 three-word card completion (50,000 trials each):',old,now);

for(const [job,effect] of [[1,'crystalRain'],[3,'arrowRain'],[5,'bellySlide']]){
 const d=initial();startClimb(d,job,'normal');
 d.units[0].hp-=2;victory(d);
 const hero=d.units[0],reward=4,skill=kit(hero).cards[reward];
 assert.equal(hero.hp,kit(hero).hp);assert.equal(skill.effect,effect);
 assert.equal(hero.hand[0],reward);assert.ok(canPlay(hero,reward));
 assert.equal(classes[job].cards.length,4);
 victory(d);takeGift(d,'card');victory(d);
 assert.equal(d.pack.length,3);assert.equal(kit(d.units[0]).cards.length,6);
 // Ignore an already defeated mob, absorb one hit and clamp overkill on another.
 d.pack[0].hp=0;selectTarget(d,2);d.pack[2].hp=1;
 d.pack[1].shield=2;d.card=reward;
 const before=d.pack.map(m=>m.hp);resolve(d,false,'Yanlış cevap.');
 assert.deepEqual(d.pack.map(m=>m.hp),before);assert.ok(!d.last.hits);
 resolve(d,true,'');
 const power=skill.damage*(d.last.critical?2:1);
 assert.deepEqual(d.last.hits.map(h=>[h.index,h.damage,h.blocked]),[[1,power-2,2],[2,1,0]]);
 assert.equal(d.last.damage,power-1);assert.equal(d.pack[1].hp,before[1]-power+2);
 advanceWaveTurn(d);assert.equal(d.turn,1);assert.equal(d.units[1],d.pack[1]);
 d.turn=0;d.card=reward;d.pack[1].hp=1;resolve(d,true,'');advanceWaveTurn(d);
 assert.equal(d.phase,'finished');finishEncounter(d);assert.equal(d.phase,'merchant');
}
console.log('PASS early class drops, bounded rest, separate area hits, shields, overkill and wave completion.');
