// The order of classes and cards is part of the room protocol.
function card(name,icon,need,power,effect='strike'){return {name,icon,need,power,effect}}
export const classes=[
 {name:'Savaşçı',hp:36,attack:5,crit:8,color:'#e57f65',cards:[
  card('Kılıç darbesi','⚔',1,0),card('Çifte hamle','Ⅱ',4,2,'double'),card('Demir siper','⛨',2,-2,'ward'),card('Kıran yemin','✥',1,1,'break')]},
 {name:'Büyücü',hp:26,attack:5,crit:15,color:'#7cbdff',cards:[
  card('Safir küre','◉',1,0,'spark'),card('Buz mührü','❄',2,-2,'freeze'),card('Gece laneti','☾',3,-1,'curse'),card('Yıldız yağmuru','✷',4,2,'double')]},
 {name:'Mühendis',hp:31,attack:4,crit:12,color:'#e4ae70',cards:[
  card('Perçin atışı','➤',1,1,'pierce'),card('Nöbetçi taret','⚙',3,-2,'turret'),card('Aşırı yük','ϟ',1,2,'break'),card('Bakım kiti','✚',2,-1,'heal')]},
 {name:'Okçu',hp:27,attack:4,crit:32,color:'#8dd89e',cards:[
  card('Çevik ok','➶',1,1,'opening'),card('İkiz atış','Ⅱ',4,2,'double'),card('Avcı nişanı','◎',2,1,'precise'),card('Kırağı oku','❄',3,-1,'freeze')]},
 {name:'Şifacı',hp:30,attack:4,crit:10,color:'#f3db84',cards:[
  card('Şafak ışığı','☀',1,1,'mend'),card('Can bağı','✚',2,-1,'heal'),card('Altın mühür','⛨',3,-1,'ward'),card('Kefaret','☾',4,0,'curse')]}
];
export const effects={spark:'1 kalkan kazan.',pierce:'Vuruştan önce hedefin 2 kalkanını kır.',opening:'Hedef tam candaysa +2 temel hasar.',mend:'1 can yenile.',double:'İki kez vurur.',ward:'4 kalkan kazan.',break:'Rakibin 2 kartını ve kendi diğer kartlarından 1 tanesini bir sonraki ellerinden çıkarır. Türkçeden İngilizceye yaz.',freeze:'Rakibin sonraki elinde 2 kartın temel hasarı 1 olur.',curse:'Rakibin sonraki elinde 2 kart lanetlenir. Kullanırsa 2 can kaybeder.',turret:'Bu tur ve sonraki 2 başarılı hamlede taret 3 hasar verir.',heal:'6 can yenile.',precise:'Kritik şansına 40 puan ekler.',strike:''};
export function perm(xs){const a=[...xs];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function fighter(job){return {job,hp:classes[job].hp,shield:0,turret:0,hand:perm([0,1,2,3]),freeze:[],curse:[],broken:[]}}
export function initial(){return {units:[null,null],turn:0,phase:'class',progress:0,card:-1,deal:0,serial:0,last:null}}
export function resolve(d,success,reason){
 const actor=d.turn,foe=1-actor,a=d.units[actor],b=d.units[foe],skill=classes[a.job].cards[d.card];
 const result={actor,success,reason,damage:0,critical:false,turret:false,card:d.card};
 const disabledNext=[];
 if(success){
  const effect=skill.effect,bonus=effect==='opening'&&b.hp===classes[b.job].hp?2:0,base=a.freeze.includes(d.card)?1:classes[a.job].attack+skill.power+bonus;
  const crit=!a.freeze.includes(d.card)&&Math.random()*100<classes[a.job].crit+(effect==='precise'?40:0);
  result.critical=crit;
  let damage=(crit?base*2:base)*(effect==='double'?2:1);
  if(effect==='spark')a.shield=Math.min(8,a.shield+1);
  if(effect==='pierce')b.shield=Math.max(0,b.shield-2);
  if(effect==='mend')a.hp=Math.min(classes[a.job].hp,a.hp+1);
  if(effect==='turret')a.turret=3;
  if(a.turret>0){damage+=3;a.turret--;result.turret=true}
  if(effect==='heal')a.hp=Math.min(classes[a.job].hp,a.hp+6);
  if(effect==='ward')a.shield=Math.min(8,a.shield+4);
  if(effect==='freeze'||effect==='curse')b[effect]=perm([0,1,2,3]).slice(0,2);
  if(effect==='break'){b.broken=perm([0,1,2,3]).slice(0,2);disabledNext.push(perm([0,1,2,3].filter(i=>i!==d.card))[0])}
  result.damage=Math.max(0,damage-b.shield);b.shield=Math.max(0,b.shield-damage);
  b.hp=Math.max(0,b.hp-result.damage);
 }
 a.freeze=[];a.curse=[];a.broken=disabledNext;
 d.last=result;d.phase='impact';d.serial++;
}
export function nextHand(d){
 if(d.units.some(u=>u.hp<=0)){d.phase='finished';return}
 d.turn=1-d.turn;d.units[d.turn].hand=perm([0,1,2,3]);d.deal++;d.phase='hand';d.card=-1;d.progress=0;
}
