import assert from 'node:assert/strict';
import {classes,canPlay,commitCard,fighter,initial,kit,nextHand,resolve} from '../frontend/src/games/dungeon-rules.js';
import {startClimb,finishEncounter,takeGift,floorCount} from '../frontend/src/games/dungeon-crawl.js';

function victory(d){
 d.units[1].hp=0;nextHand(d);finishEncounter(d);
}
for(const difficulty of ['easy','normal','hard']){
 for(const [job,base] of classes.entries()){
  const d=initial();assert.ok(startClimb(d,job,difficulty));
  const visited=new Set();
  for(let n=1;n<=floorCount;n++){
   const [hero,mob]=d.units;
   assert.equal(d.floor,n);assert.equal(new Set(hero.hand).size,hero.hand.length);
   assert.ok(hero.hand.length<=4);assert.equal(kit(mob).cards.length,3);
   assert.ok(!classes.some(c=>c.name===kit(mob).name));visited.add(kit(mob).id);
   // Every creature's complete chain, including the difficult-word bonus, stays within the damage cap.
   for(const [i,skill] of kit(mob).cards.entries()){
    const sim=structuredClone(d);sim.turn=1;sim.card=i;sim.hardMobWord=true;resolve(sim,true,'');
    assert.ok(sim.last.damage<=6);assert.equal(sim.last.critical,false);
    if(skill.damage)assert.ok(sim.last.damage>=skill.damage);
   }
   if(n===1&&job===3){commitCard(hero,2);assert.ok(!canPlay(hero,2))}
   hero.hp=9;hero.poison=2;hero.bleed=1;hero.wall=3;
   victory(d);
   if(n===floorCount){assert.equal(d.phase,'finished');break}
   if(n===2||n===4){
    assert.equal(d.phase,'merchant');
    assert.ok(!takeGift(d,'invalid'));assert.ok(takeGift(d,'card'));assert.ok(!takeGift(d,'card'));
    const reward=n===2?4:5,newHero=d.units[0];
    assert.ok(canPlay(newHero,reward));assert.ok(kit(newHero).cards[reward].art);
    const attack=structuredClone(d);attack.card=reward;resolve(attack,true,'');assert.ok(attack.last.damage>0);
   }
   assert.equal(d.units[0].hp,9);assert.equal(d.units[0].poison,0);assert.equal(d.units[0].bleed,0);
   assert.equal(d.units[0].wall,0);assert.equal(d.phase,'hand');
   if(job===3)assert.ok(!d.units[0].hand.includes(2));
  }
  assert.equal(visited.size,floorCount);assert.equal(base.cards.length,4);assert.equal(fighter(job).hand.length,4);
 }
}
const d=initial();startClimb(d,5,'normal');victory(d);victory(d);
assert.ok(!takeGift(d,'heal'));d.units[0].hp=1;assert.ok(takeGift(d,'heal'));assert.equal(d.units[0].hp,classes[5].hp);
victory(d);victory(d);assert.ok(takeGift(d,'ward'));assert.equal(d.units[0].shield,2);
d.units[0].shield=0;victory(d);assert.equal(d.units[0].shield,2);
d.units[0].hp=0;nextHand(d);finishEncounter(d);assert.equal(d.phase,'finished');assert.ok(!takeGift(d,'heal'));
console.log('PASS six-floor expedition: all heroes and difficulties, capped enemies, HP carryover, both shops, reward draws, death and final victory.');
