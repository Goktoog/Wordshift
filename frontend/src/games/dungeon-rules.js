// Card and class indices are persisted in live rooms.
export function card(name,icon,need,damage,effect,mode='normal'){return {name,icon,need,damage,effect,mode}}
export const classes=[
 {name:'Savaşçı',hp:36,attack:5,crit:8,color:'#e57f65',cards:[
  card('Kılıç darbesi','⚔',1,5,'slash'),card('Çifte hamle','Ⅱ',4,7,'double'),card('Demir siper','⛨',2,0,'guard'),card('Kıran yemin','✥',1,6,'break','write')]},
 {name:'Büyücü',hp:26,attack:5,crit:15,color:'#7cbdff',cards:[
  card('Safir küre','◉',2,5,'spark'),card('Buz mührü','❄',2,3,'freeze'),card('Gece laneti','☾',3,4,'curse','hard'),card('Yıldız yağmuru','✷',5,7,'double')]},
 {name:'Mühendis',hp:31,attack:4,crit:0,color:'#e4ae70',cards:[
  card('Perçin atışı','➤',1,5,'strike'),card('Nöbetçi taret','⚙',2,0,'turret'),card('Aşırı yük','ϟ',3,0,'overload'),card('Dişli çark','⚙',1,7,'strike','write')]},
 {name:'Okçu',hp:27,attack:4,crit:15,color:'#8dd89e',cards:[
  card('Çevik ok','➶',1,5,'opening','easy'),card('İkiz atış','Ⅱ',4,6,'double'),card('Avcı nişanı','◎',2,5,'precise'),card('Zehir oku','☠',3,0,'poison')]},
 {name:'Şifacı',hp:30,attack:4,crit:10,color:'#f3db84',cards:[
  card('Yaşam duası','☀',3,0,'restore','hard'),card('Gün ışını','☀',1,5,'strike','easy'),card('Altın bariyer','⛨',3,3,'ward'),card('Kefaret','☾',4,4,'hex')]},
 {name:'Penguen',hp:29,attack:4,crit:10,color:'#84dce7',cards:[
  card('Kartopu','●',1,4,'strike','easy'),card('Buz duvarı','▥',3,0,'wall','hard'),card('Buzda kayış','❯',2,5,'slide'),card('Kutup fırtınası','❄',4,6,'freeze')]}
];
export const effects={
 slash:'Kılıç cana ulaşırsa 2 tur kanatır.',double:'Arka arkaya iki vuruş.',guard:'5 kalkan kazan. Gelen vuruş önce kalkanı azaltır.',
 break:'Rakibin sonraki elinden 2, kendi sonraki elinden 1 diğer kartı kır.',
 spark:'2 kalkan kazan.',freeze:'Rakibin sonraki elindeki 2 kartın temel vuruşu en çok 1 olur.',
 curse:'Rakibin sonraki elinde 2 kartı lanetle. Kullanılan lanetli kart 2 can alır.',
 strike:'',turret:'6 canlı bir taret kur. Başarılı hamlede 1 vurur. 3 rakip turu korur.',
 wall:'Önüne 6 canlı bir buz duvarı ör. Yeniden ördüğünde duvar 6 cana döner.',
 slide:'Buz duvarın varken +2 temel hasar.',hex:'Rakibin sonraki elinde 3 kartı lanetle. Kullanılan lanetli kart 2 can alır.',
 overload:'Mevcut taretin rakibe yürür ve patlayarak 6 hasar verir.',
 opening:'Hedef tam candaysa +2 temel hasar.',precise:'Bu atışın kritik şansı %50. Seçince maç boyunca elinden çıkar.',
 poison:'3 zehir ekle. Hedef kendi turunun sonunda yükü kadar can kaybeder, sonra yük 1 azalır.',
 restore:'10 can yenile.',heal:'6 can yenile.',ward:'4 kalkanlık altın bariyer kazan.'
};
export function perm(xs){const a=[...xs];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export const kit=u=>u.kit??classes[u.job];
const cardIds=u=>kit(u).cards.map((_,i)=>i);
export function dealHand(u){
 return perm(cardIds(u).filter(i=>!u.spent.includes(i))).slice(0,4);
}
export function fighter(job,custom){
 const u={job,...(custom?{kit:custom}:{}),hp:(custom??classes[job]).hp,shield:0,wall:0,spent:[],turrets:[],poison:0,bleed:0,freeze:[],curse:[],broken:[]};
 u.hand=dealHand(u);return u;
}
export function initial(){return {units:[null,null],turn:0,phase:'class',progress:0,card:-1,deal:0,serial:0,last:null}}
export function canPlay(u,i){
 const skill=kit(u).cards[i];
 return !!skill&&u.hand.includes(i)&&!(u.spent||[]).includes(i)&&!u.broken.includes(i)&&(skill.effect!=='overload'||u.turrets?.length>0);
}
function intercept(target,damage,result){
 for(const tower of target.turrets){
  const absorbed=Math.min(damage,tower.hp);tower.hp-=absorbed;damage-=absorbed;result.intercepted+=absorbed;
 }
 target.turrets=target.turrets.filter(t=>t.hp>0);
 result.wallBlocked=Math.min(target.wall||0,damage);target.wall=(target.wall||0)-result.wallBlocked;damage-=result.wallBlocked;
 const blocked=Math.min(target.shield,damage);target.shield-=blocked;result.blocked=blocked;
 result.damage=Math.min(target.hp,damage-blocked);target.hp-=result.damage;
}
export function resolve(d,success,reason){
 const actor=d.turn,a=d.units[actor],b=d.units[1-actor],skill=kit(a).cards[d.card];
 const result={actor,card:d.card,success,reason,damage:0,blocked:0,wallBlocked:0,intercepted:0,critical:false,turret:false,launched:0,healed:0,shieldGain:0,poisonTick:0,bleedTick:0};
 let disabledNext=[];
 if(success){
  const {effect}=skill,frozen=a.freeze.includes(d.card);
  let damage=skill.damage;
  if(damage){
   if(effect==='slide'&&a.wall>0)damage+=2;
   if(effect==='opening'&&b.hp===kit(b).hp)damage+=2;
   result.critical=!frozen&&Math.random()*100<kit(a).crit+(effect==='precise'?35:0);
   damage=(frozen?1:damage)*(result.critical?2:1)*(effect==='double'?2:1);
  }
  if(a.job<0&&damage&&!frozen)damage=Math.min(kit(a).id==='dragon'?5:6,damage+Number(!!d.hardMobWord));
  const healing=skill.healing??(effect==='restore'?10:effect==='heal'?6:0);
  result.healed=Math.min(healing,kit(a).hp-a.hp);a.hp+=result.healed;
  const shield=skill.shield??(effect==='guard'?5:effect==='ward'?4:effect==='spark'?2:0);
  result.shieldGain=Math.min(shield,8-a.shield);a.shield+=result.shieldGain;
  if(effect==='poison')b.poison+=3;
  if(effect==='wall')a.wall=6;
  if(effect==='turret')a.turrets=[{hp:6,turns:3,shot:1}];
  if(effect==='overload'){
   result.launched=a.turrets.length;damage=6*result.launched;a.turrets=[];
  }else if(a.turrets.length){
   result.turret=true;damage+=a.turrets.reduce((sum,t)=>sum+t.shot,0);
  }
  if(['freeze','curse','hex'].includes(effect)){
   const key=effect==='freeze'?'freeze':'curse';
   b[key]=perm(cardIds(b).filter(i=>!(b.spent||[]).includes(i)&&!b.broken.includes(i))).slice(0,effect==='hex'?3:2);
  }
  if(effect==='break'){b.broken=perm(cardIds(b).filter(i=>!(b.spent||[]).includes(i))).slice(0,2);disabledNext=perm(cardIds(a).filter(i=>i!==d.card)).slice(0,1)}
  if(skill.area&&actor===0&&d.pack){
   result.hits=[];
   for(const [index,target] of d.pack.entries()){
    if(!target.hp)continue;
    const hit={index,intercepted:0};
    intercept(target,damage,hit);
    result.hits.push(hit);
    result.damage+=hit.damage;result.blocked+=hit.blocked;
    result.wallBlocked+=hit.wallBlocked;result.intercepted+=hit.intercepted;
   }
  }else intercept(b,damage,result);
  if(skill.burn&&result.damage)b.burn=skill.burn;
  if(a.job===0&&skill.damage&&result.damage)b.bleed=2;
 }
 if(a.hp&&(b.hp||actor===0&&d.pack?.some(m=>m.hp>0))){
  result.poisonTick=Math.min(a.hp,a.poison);a.hp-=result.poisonTick;
  result.bleedTick=Math.min(a.hp,Number(a.bleed>0));a.hp-=result.bleedTick;
  if(a.burn>0){result.burnTick=Math.min(1,a.hp);a.hp-=result.burnTick;a.burn--}

 }
 a.poison=Math.max(0,a.poison-1);a.bleed=Math.max(0,a.bleed-1);
 b.turrets=b.turrets.filter(t=>--t.turns>0);
 a.freeze=[];a.curse=[];a.broken=disabledNext;
 d.last=result;d.phase='impact';d.serial++;
}
export function nextHand(d){
 if(d.units.some(u=>u.hp<=0)){d.phase='finished';return}
 d.turn=1-d.turn;const u=d.units[d.turn];u.hand=dealHand(u);d.deal++;d.phase='hand';d.card=-1;d.progress=0;
}

export function commitCard(u,i){
 if(kit(u).cards[i].effect==='precise'){
  u.spent=[i];u.hand=u.hand.filter(id=>id!==i);
 }
}
export function matchesTurkish(input,back){
 const normalize=x=>x.trim().replace(/\s+/g,' ').toLocaleLowerCase('tr');
 const answer=normalize(input);
 return !!answer&&[back,...back.split(/[,;/|]/)].some(x=>normalize(x)===answer);
}
