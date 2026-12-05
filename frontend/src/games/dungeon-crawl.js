import {card,classes,fighter,initial,kit,perm,nextHand} from './dungeon-rules.js';

const move=(name,need,damage,extra={})=>({...card(name,'',need,damage,'strike'),...extra});
const guard=(name,shield)=>move(name,1,0,{shield});
const pair=(name,damage)=>move(name,2,damage,{effect:'double'});

const monsters=[
 {id:'bat',name:'Mağara yarasası',hp:16,color:'#cb9ff6',cards:[
  move('Kanat çarpması',1,2),move('Sessiz dalış',2,3),move('Gece ısırığı',2,2,{healing:1})]},
 {id:'goblin',name:'Goblin',hp:17,color:'#bbd667',cards:[
  move('Sopa darbesi',1,3),pair('İkili dürtme',2),guard('Teneke siper',2)]},
 {id:'thief',name:'Mahzen hırsızı',hp:18,color:'#df99bb',cards:[
  move('Hançer hamlesi',1,3),pair('Çifte çizik',2),move('Dumanlı kaçış',2,2,{shield:2})]},
 {id:'slime',name:'Mağara jölesi',hp:20,color:'#69decd',cards:[
  move('Jöle sıçrayışı',1,3),guard('Jel kabuk',3),move('Damla yut',2,2,{healing:2})]},
 {id:'sentry',name:'İskelet nöbetçi',hp:22,color:'#dbcbb3',cards:[
  move('Kemik kılıç',1,3),move('Kalkan itişi',2,3,{shield:2}),pair('Kemik yaylımı',2)]},
 {id:'golem',name:'Rün golemi',hp:25,color:'#f6ba6f',cards:[
  move('Taş yumruk',1,4),move('Rün zırhı',2,2,{shield:3}),move('Yer sarsıntısı',3,5)]}
];
const dragon={id:'dragon',name:'Köz ejderhası',color:'#ff925d',cards:[
 move('Yer sarsan adım',2,4,{effect:'stomp'}),move('Kor nefesi',3,3,{burn:2}),move('Kuyruk savuruşu',1,3,{effect:'tailSweep'})]};
const bestiary=new Map([...monsters,dragon].map(m=>[m.id,m]));
// Each entry has its own HP budget. Party size does not multiply enemy actions.
const waves=[
 [['bat',16]],
 [['goblin',12],['bat',8]],
 [['thief',15],['slime',10]],
 [['goblin',8,'Goblin izci'],['goblin',11,'Goblin er'],['goblin',14,'Goblin çavuş']],
 [['sentry',12],['golem',16],['bat',7]],
 [['dragon',48]]
];
export const floorCount=waves.length;
const cefr=['A1','A2','B1','B2','C1','C2'];
const knowledge={
 easy:[.83,.75,.62,.49,.37,.28],
 normal:[.94,.92,.88,.83,.68,.55],
 hard:[.97,.96,.94,.92,.88,.82]
};
export function dungeonBotChance(difficulty,level,misses=0){
 const rank=cefr.indexOf(level);
 const base=(knowledge[difficulty]||knowledge.normal)[rank<0?2:rank];
 return Math.min(.98,base+Math.min(2,misses)*.045);
}
function spawnMob([id,hp,name],tier){
 const source=bestiary.get(id);
 const spec={...source,name:name||source.name,hp:hp+(id==='dragon'?6:2)*tier,crit:0,art:'crawl-'+id+'.webp',
  cards:source.cards.map(skill=>({...skill,damage:skill.damage+(tier===2&&skill.damage>0&&skill.effect!=='double'?1:0)}))};
 return fighter(-1,spec);
}
export function selectTarget(d,index){
 const enemy=d.pack?.[index];
 if(d.phase!=='hand'||d.turn!==0||!enemy||enemy.hp<=0)return false;
 d.target=index;d.units[1]=enemy;return true;
}
export function advanceWaveTurn(d){
 if(!d.units[0].hp||d.pack.every(m=>!m.hp)){d.phase='finished';return}
 if(d.turn===0){
  // Rotate independently from the player's target, skipping defeated combatants.
  do{d.attacker=(d.attacker+1)%d.pack.length}while(d.pack[d.attacker].hp<=0);
  d.units[1]=d.pack[d.attacker];
 }else{
  if(!d.pack[d.target].hp)d.target=d.pack.findIndex(m=>m.hp>0);
  d.units[1]=d.pack[d.target];
 }
 nextHand(d);
}
const gifts=[
 move('Siper yarma',2,6,{shield:3}),move('Ay kuyrukluyıldızı',3,9),
 pair('Yaylı salvo',4),move('Rüzgâr oku',2,7),
 move('Güneş kadehi',3,5,{healing:4}),move('Çığ dalgası',3,8,{shield:2})
];
// The first cleared floor drops these before the first group encounter.
const waveRewards=new Map([
 [1,move('Kristal yağmuru',2,6,{effect:'crystalRain',area:true,art:'reward-crystals.webp'})],
 [3,move('Ok yağmuru',2,5,{effect:'arrowRain',area:true,art:'reward-arrows.webp'})],
 [5,move('Buz pisti',2,5,{effect:'bellySlide',area:true,art:'reward-slide.webp'})]
]);
export function offeredCard(hero){
 const first=!kit(hero).cards.some(c=>c.art==='crawl-gift-'+hero.job+'.webp');
 return first?{...gifts[hero.job],art:'crawl-gift-'+hero.job+'.webp'}:
  {...move('Yolcu mührü',2,4,{shield:3}),art:'crawl-chest.webp'};
}
function enterFloor(d,previous,firstCard){
 const floor=d.floor+1,tier={easy:0,normal:1,hard:2}[d.difficulty]??1;
 const hero=fighter(previous.job,kit(previous));
 hero.hp=previous.hp;hero.spent=[...previous.spent];hero.shield=d.ward;
 const deck=kit(hero).cards.map((_,i)=>i).filter(i=>!hero.spent.includes(i));
 hero.hand=firstCard==null?perm(deck).slice(0,4):[firstCard,...perm(deck.filter(i=>i!==firstCard)).slice(0,3)];
 const pack=waves[floor-1].map(entry=>spawnMob(entry,tier));
 Object.assign(d,initial(),{floor,pack,target:0,attacker:-1,misses:0,units:[hero,pack[0]],phase:'hand'});
}
export function startClimb(d,job,difficulty){
 if(d.phase!=='class'||!classes[job])return false;
 const base=classes[job],hero=fighter(job,{...base,cards:[...base.cards]});
 Object.assign(d,{difficulty,ward:0,floor:0,floorNotice:''});
 enterFloor(d,hero);return true;
}
export function finishEncounter(d){
 if(d.phase!=='finished'||d.pack.some(m=>m.hp>0))return;
 if(d.units[0].hp===0||d.floor===floorCount)return;
 const hero=d.units[0],spec=kit(hero);
 const recovered=Math.min(3,spec.hp-hero.hp);
 hero.hp+=recovered;
 const reward=d.floor===1?waveRewards.get(hero.job):null;
 let firstCard;
 if(reward)firstCard=spec.cards.push({...reward})-1;
 d.floorNotice=[reward&&('Kat ödülü: '+reward.name),recovered&&('Dinlenme: +'+recovered+' can')].filter(Boolean).join(' · ');
 if(d.floor%2===0)d.phase='merchant';
 else enterFloor(d,hero,firstCard);
}
export function takeGift(d,choice){
 if(d.phase!=='merchant')return false;
 const hero=d.units[0],spec=kit(hero);
 let firstCard;
 switch(choice){
  case 'heal':
   if(hero.hp>=spec.hp)return false;
   hero.hp=spec.hp;break;
  case 'card':
   firstCard=spec.cards.length;spec.cards.push(offeredCard(hero));break;
  case 'ward':d.ward+=2;break;
  default:return false;
 }
 enterFloor(d,hero,firstCard);return true;
}
