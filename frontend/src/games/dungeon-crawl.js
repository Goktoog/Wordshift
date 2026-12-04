import {card,classes,fighter,initial,kit,perm} from './dungeon-rules.js';

const move=(name,need,damage,extra={})=>({...card(name,'',need,damage,'strike'),...extra});
const guard=(name,shield)=>move(name,1,0,{shield});
const pair=(name,damage)=>move(name,2,damage,{effect:'double'});

const floors=[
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
export const floorCount=floors.length;
const gifts=[
 move('Siper yarma',2,6,{shield:3}),move('Ay kuyrukluyıldızı',3,9),
 pair('Yaylı salvo',4),move('Rüzgâr oku',2,7),
 move('Güneş kadehi',3,5,{healing:4}),move('Çığ dalgası',3,8,{shield:2})
];
export function offeredCard(hero){
 const first=kit(hero).cards.length===classes[hero.job].cards.length;
 return first?{...gifts[hero.job],art:'crawl-gift-'+hero.job+'.webp'}:
  {...move('Yolcu mührü',2,4,{shield:3}),art:'crawl-chest.webp'};
}
function enterFloor(d,previous,firstCard){
 const floor=d.floor+1,template=floors[floor-1],tier={easy:0,normal:1,hard:2}[d.difficulty]??1;
 const hero=fighter(previous.job,kit(previous));
 hero.hp=previous.hp;hero.spent=[...previous.spent];hero.shield=d.ward;
 const deck=kit(hero).cards.map((_,i)=>i).filter(i=>!hero.spent.includes(i));
 hero.hand=firstCard==null?perm(deck).slice(0,4):[firstCard,...perm(deck.filter(i=>i!==firstCard)).slice(0,3)];
 const monsterKit={...template,hp:template.hp+2*tier,crit:0,art:'crawl-'+template.id+'.webp',
  cards:template.cards.map(skill=>({...skill,damage:skill.damage+(tier===2&&skill.damage>0&&skill.effect!=='double'?1:0)}))};
 Object.assign(d,initial(),{floor,units:[hero,fighter(-1,monsterKit)],phase:'hand'});
}
export function startClimb(d,job,difficulty){
 if(d.phase!=='class'||!classes[job])return false;
 const base=classes[job],hero=fighter(job,{...base,cards:[...base.cards]});
 Object.assign(d,{difficulty,ward:0,floor:0});
 enterFloor(d,hero);return true;
}
export function finishEncounter(d){
 if(d.phase!=='finished')return;
 if(d.units[0].hp===0||d.floor===floorCount)return;
 if(d.floor%2===0)d.phase='merchant';
 else enterFloor(d,d.units[0]);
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
