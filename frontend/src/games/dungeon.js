import {floorCount,selectTarget,advanceWaveTurn,dungeonBotChance,offeredCard,startClimb,finishEncounter,takeGift} from './dungeon-crawl.js';
import {dungeonAudio} from './dungeon-audio.js';
import {classes,effects,initial,kit,perm,canPlay,commitCard,matchesTurkish,resolve} from './dungeon-rules.js';
import {escape as h} from '../core/utils.js';
import {session,user,page,current} from '../core/state.js';
import {record,topStudy,exitBind,begin} from '../features/session.js';
import {botProfile} from './bot-skill.js';

const media='./assets/dungeon/';
const dragonLines=['You are too weak!', 'Even the mountain fears my steps.', 'My scales have outlasted kingdoms.', 'Is that all you have?'];
const unitArt=(job,attack=false)=>job===5?media+'penguin-'+(attack?'throw':'idle')+'.webp':media+'unit-'+(job*2+Number(attack))+'.webp';
const levelRank=w=>['A1','A2','B1','B2','C1','C2'].indexOf(w.level);
const skillText=(job,c)=>[
 c.area?'Her düşmana '+c.damage+' hasar.':c.damage?c.damage+(c.effect==='double'?' × 2':'')+' hasar.':'',effects[c.effect],
 c.shield?c.shield+' kalkan kazan.':'',c.healing?c.healing+' can yenile.':'',
 job<0&&c.damage?'C1/C2 kelimesiyle +1 hasar.':'',
 c.burn?'Cana ulaşırsa 2 tur yakar. Her tur sonunda 1 can kaybettirir.':'',
 job===0&&c.damage&&c.effect!=='slash'?'Cana ulaşırsa 2 tur kanatır.':'',
 c.effect==='turret'?'Vuruşu önce taret karşılar. Tekrar kurarsan mevcut taret yenilenir.':''
].filter(Boolean).join(' ');
function classMenu(selected,solo=false){
 const guilds=classes.map((c,i)=>`<button type="button" class="dg-class" style="--ink:${c.color}" data-job="${i}" aria-pressed="${selected===i}"><img src="${unitArt(i)}" alt=""><strong>${c.name}</strong><small>♥ ${c.hp} · ${c.crit?'Kritik %'+c.crit+' (×2)':'Sabit hasar'}</small></button>`).join('');
 const c=classes[selected];
 const preview=c?`<section class="dg-loadout" style="--ink:${c.color}"><header><h3>${c.name}</h3><button type="button" class="primary" data-confirm-job="${selected}">Seçimi onayla</button></header><div class="dg-preview-cards">${c.cards.map((_,i)=>`<article class="dg-card ${frameNames[selected]}">${cardFace(selected,i)}</article>`).join('')}</div></section>`:'';
 return '<div class="dg-intro"><h2>Kahramanını seç</h2><p>'+(solo?'İlk beş katın her zaferinde en fazla 3 can yenilersin. Tüccar 2. ve 4. katın sonunda bekliyor.':'Kartlarını incelemek için bir kahramana dokun.')+'</p></div><div class="dg-guilds">'+guilds+'</div>'+preview;
}
function towerSprite(t,seat,index,launch=false){
 return `<div class="dg-tower side-${seat} slot-${index}${launch?' rushing':''}"><img src="${media+(launch?'unit-11.webp':'unit-10.webp')}" alt="Taret">${launch?'':`<small title="Can ve kalan rakip turu">♥ ${t.hp} · ${t.turns} tur</small>`}</div>`;
}
function sprite(u,seat,name){
 const c=kit(u);
 const badge=(key,label,value)=>value?`<span class="dg-badge dg-${key}" role="img" aria-label="${label} ${value}" title="${label} · ${value}"><i aria-hidden="true"></i>${value}</span>`:'';
 return `<div class="dg-status side-${seat}" style="--ink:${c.color}"><b>${u.job<0?c.name:h(name)+' · '+c.name}</b><div class="dg-badges"><span>♥ ${u.hp}/${c.hp}</span>${badge('shield','Kalkan',u.shield)}${badge('poison','Zehir',u.poison)}${badge('bleed','Kanama',u.bleed)}${badge('burn','Yanma · kalan tur',u.burn)}</div><progress max="${c.hp}" value="${u.hp}"></progress></div>
 ${u.wall?`<div class="dg-ice-wall side-${seat}" aria-label="Buz duvarı · ${u.wall} can"><span class="dg-wall-stack" aria-hidden="true"><i class="base"></i><i class="middle"></i><i class="cap"></i></span><b>♥ ${u.wall}</b></div>`:''}
 <div class="dg-track side-${seat}${u.job===4&&u.shield?' barrier':''}"><div class="dg-fighter" ${c.id?'data-mob="'+c.id+'"':''} data-unit="${u.job}"><img class="dg-idle" src="${c.art?media+c.art:unitArt(u.job)}" alt="${c.name}"><img class="dg-hit" src="${c.art?media+c.art:unitArt(u.job,true)}" alt=""></div></div>
 ${(u.turrets||[]).map((t,i)=>towerSprite(t,seat,i)).join('')}`;
}
function enemyGroup(d){
 const canAim=d.phase==='hand'&&d.turn===0;
 return `<div class="dg-pack" style="--count:${d.pack.length}">${d.pack.map((mob,i)=>{
  const active=d.units[1]===mob,title=kit(mob).name;
  const struck=d.phase==='impact'&&d.last?.hits?.some(hit=>hit.index===i);
  const hidden=!mob.hp&&!struck&&!(active&&d.phase==='impact');
  return `<div class="dg-slot${active?' active':''}" ${hidden?'style="visibility:hidden"':''}>${sprite(mob,1,title)}
   <button type="button" class="dg-target" data-target="${i}" aria-label="${h(title)} · ${mob.hp} can · hedef seç" aria-pressed="${active}" ${canAim&&mob.hp?'':'disabled'}>${active?(d.turn===0?'▼ Hedef':'▼ Sırada'):''}</button></div>`;
 }).join('')}</div>`;
}
function resultText(r,d,me){
 if(!r)return '';
 const reason=r.actor!==me&&r.reason?.startsWith('Doğru cevap:')?'Yanlış cevap.':r.reason;
 const parts=[r.success?kit(d.units[r.actor]).cards[r.card].name:reason||'Beceri boşa çıktı.'];
 if(!r.success&&r.reason==='Yanlış cevap.'&&r.actor===me&&d.reply?.back)parts.push('Doğru cevap: '+d.reply.back);
 if(r.success){
  const effect=kit(d.units[r.actor]).cards[r.card].effect;
  const detail={freeze:'İki kart dondu',curse:'İki kart lanetlendi',break:'Kartlar kırıldı',poison:'+3 zehir',turret:'Nöbetçi kuruldu',hex:'Üç karta kadar lanetlendi',wall:'Buz duvarı örüldü'};
  if(detail[effect])parts.push(detail[effect]);
 }
 if(r.launched)parts.push(r.launched+' taret patladı');
 if(r.intercepted)parts.push('Taretler '+r.intercepted+' hasarı karşıladı');
 if(r.wallBlocked)parts.push('Buz duvarı '+r.wallBlocked+' hasarı tuttu');
 if(r.blocked)parts.push('Kalkan '+r.blocked+' hasarı tuttu');
 if(r.damage)parts.push((r.critical?'Kritik! ':'')+(r.hits?r.hits.length+' hedef · toplam ':'')+r.damage+' hasar');
 if(r.healed)parts.push('+'+r.healed+' can');
 if(r.shieldGain)parts.push('+'+r.shieldGain+' kalkan');
 if(r.turret)parts.push('Taret ateşi');
 if(r.poisonTick)parts.push('Zehir −'+r.poisonTick+' can');
 if(r.burnTick)parts.push('Yanma −'+r.burnTick+' can');
 if(r.bleedTick)parts.push('Kanama −'+r.bleedTick+' can');
 return parts.join(' · ');
}
const frameNames=['iron','crystal','brass','leaf','sun','frost'];
function cardFace(job,i,mark='',c=classes[job]){
 const k=c.cards[i],art=k.art||c.art||'card-'+job+'-'+i+'.webp',cost=k.need+({write:' zor kelime · Türkçesini yaz',hard:' zor kelime',easy:' kolay kelime'}[k.mode]||' kelime');
 return `<span class="dg-cost" aria-label="${k.need} kelime">${k.need}</span><strong>${k.name}</strong>
 <img class="dg-illustration" src="${media+art}" alt="">
 <small>${cost}</small>
 <span class="dg-rule">${skillText(job,k)}</span>${mark?'<b>'+mark+'</b>':''}`;
}
function hand(d,me){
 const u=d.units[me],c=kit(u),mine=d.turn===me,ids=u.hand.filter(i=>!u.broken.includes(i)&&!u.spent?.includes(i));
 return ids.map((i,n)=>{
  const pos=n-(ids.length-1)/2;
  const mark=!canPlay(u,i)?'Önce taret kur':u.freeze.includes(i)?'❄ Temel vuruş en çok 1':u.curse.includes(i)?'☾ Lanet · kullanınca −2 can':'';
  return `<button class="dg-card ${frameNames[u.job]}" style="--ink:${c.color};--n:${n};--tilt:${pos*5}deg;--drop:${pos*pos*5}px" data-card="${i}" ${!mine||d.phase!=='hand'?'disabled':''}>${cardFace(u.job,i,mark,c)}</button>`;
 }).join('');
}
function areaEffect(effect,delay){
 const flakes=Array.from({length:5},(_,i)=>'<i style="--i:'+i+'"></i>').join('');
 return '<span aria-hidden="true" class="dg-area-fx '+effect+'" style="--contact:'+delay+'s">'+flakes+'</span>';
}
function merchant(d){
 const hero=d.units[0],c=kit(hero),gift=offeredCard(hero),missing=c.hp-hero.hp;
 return `<section class="dg-market"><header><img src="${media}crawl-merchant.webp" alt=""><div><small>${d.floor}. kat temizlendi · ♥ ${hero.hp}/${c.hp}</small><h2>Gezgin tüccar</h2><p>${d.floorNotice?d.floorNotice+' · ':''}Birini seç ve ${d.floor+1}. kata geç.</p></div></header>
 <div class="dg-offers">
 <button type="button" data-gift="card"><img src="${media+gift.art}" alt=""><strong>${gift.name}</strong><span>Yeni kart · ${gift.need} kelime</span><small>${skillText(hero.job,gift)} İlk eline gelir.</small></button>
 <button type="button" data-gift="heal" ${missing?'':'disabled'}><span class="dg-offer-icon potion" aria-hidden="true">♥</span><strong>Şifa iksiri</strong><span>${missing?'+'+missing+' can':'Canın dolu'}</span><small>Canını ${c.hp} puana tamamlar.</small></button>
 <button type="button" data-gift="ward"><span class="dg-offer-icon charm" aria-hidden="true">⛨</span><strong>Nöbetçi tılsımı</strong><span>Kat başına +2 kalkan</span><small>Kalan her savaşa ${d.ward+2} kalkanla başlarsın.</small></button>
 </div></section>`;
}
// Both transports use the same presentation. HUD polling must not restart an attack or clear typed text.
export function mountDungeon(host,act){
 host.innerHTML='<section class="dungeon"><header class="dg-bar"><span class="dg-turn">Zindan Düellosu</span><span class="dg-clock"></span><button type="button" class="dg-music"></button></header><div class="dg-select"></div><div class="dg-game" hidden><div class="dg-arena"></div><div class="dg-dragon-speech" role="status" lang="en" hidden></div><div class="dg-center" aria-hidden="true"></div><div class="dg-message" role="status"></div><div class="dg-prompt" data-dungeon-question></div><div class="dg-hand"></div></div></section>';
 const audio=dungeonAudio(host);
 const q=s=>host.querySelector(s);
 let old='',handKey='',arenaKey='',pending=false,latest,stopped=false,selected=-1,previousHP=null;
 let spokenTurn=-1,speechTimer;
 function dragonSpeech(d){
  if(d.phase!=='hand'||d.deal===spokenTurn||!d.pack||kit(d.units[1]).id!=='dragon')return;
  // Speak on entry, then on every third dragon turn. Quiz and timer updates never repeat a line.
  if(d.deal!==0&&d.deal%6!==5)return;
  spokenTurn=d.deal;
  const bubble=q('.dg-dragon-speech');
  bubble.textContent=d.deal===0?'I am the undefeated dragon!':dragonLines[Math.floor(d.deal/6)%dragonLines.length];
  bubble.hidden=false;
  clearTimeout(speechTimer);
  speechTimer=setTimeout(()=>{bubble.hidden=true},2800);
 }
 const buttons='[data-job],[data-confirm-job],[data-gift],[data-target],[data-card],[data-answer-dg]';
 async function send(type,value,extra){
  if(pending||stopped)return;
  pending=true;
  try{await act(type,value,extra,latest.token)}finally{pending=false}
 }
 host.onclick=e=>{const b=e.target.closest(buttons);if(!b||!host.contains(b)||b.disabled)return;
  if(b.hasAttribute('data-job')){
   if(pending)return;
   selected=Number(b.dataset.job);q('.dg-select').innerHTML=classMenu(selected,latest.solo);
   q('[data-job="'+selected+'"]').focus({preventScroll:true});
   q('.dg-loadout')?.scrollIntoView?.({block:'nearest'});
  }else if(b.hasAttribute('data-confirm-job'))void send('class',selected);
  else if(b.hasAttribute('data-gift'))void send('gift',b.dataset.gift);
  else if(b.hasAttribute('data-target'))void send('target',Number(b.dataset.target));
  else if(b.hasAttribute('data-card'))void send('card',+b.dataset.card);
  else void send('rune',+b.dataset.answerDg);
 };
 function update(v){
  if(stopped||!v?.dungeon)return;
  const d=v.dungeon,me=v.me-1;latest={token:v.round,solo:!!v.solo};
  const seconds=Math.max(0,Math.ceil((Date.parse(v.deadline)-(v.now??Date.now()))/1000));
  q('.dg-clock').textContent=Number.isFinite(seconds)&&!['finished','impact','merchant'].includes(d.phase)?seconds+' sn':'';
  void audio.sync();
  const key=v.round+':'+d.phase+':'+d.units.map(u=>u?.job??'-').join();
  if(key===old)return;old=key;
  const select=q('.dg-select'),game=q('.dg-game');
  select.hidden=!['class','merchant'].includes(d.phase);game.hidden=!select.hidden;
  if(d.phase==='merchant'){
   q('.dg-turn').textContent='Zindan seferi · Tüccar';select.innerHTML=merchant(d);return;
  }
  if(d.phase==='class'){
   q('.dg-turn').textContent='Zindan Düellosu';
   select.innerHTML=d.units[me]?'<h2>'+classes[d.units[me].job].name+' hazır</h2><p>Rakibin sınıf seçimi bekleniyor…</p>':classMenu(selected,latest.solo);return;
  }
  if(select.childElementCount)select.replaceChildren();
  if(!d.units.every(Boolean))return;
  const arena=q('.dg-arena');
  dragonSpeech(d);
  arena.classList.remove('dg-quake');
  if(d.floor)arena.dataset.depth=String(Math.ceil(d.floor/2));
  const grouped=d.pack?.length>1;
  arena.classList.toggle('grouped',!!grouped);
  if(grouped){
   const activeIndex=d.pack.indexOf(d.units[1]);
   arena.style.setProperty('--from-right',String(1-(activeIndex+.5)/d.pack.length));
  }
  const poseKey=JSON.stringify([d.floor,d.target,d.attacker,grouped?d.turn+':'+d.phase:null,d.units.map(u=>[u.job,u.hp,u.shield,u.turrets,u.poison,u.bleed,u.wall,u.burn]),d.phase==='impact'?d.serial:null]);
  if(arenaKey!==poseKey){arenaKey=poseKey;arena.innerHTML=sprite(d.units[me],0,v.names[me])+(grouped?enemyGroup(d):sprite(d.units[1-me],1,v.names[1-me]))}
  const opponent=grouped?arena.querySelector('.dg-slot.active'):arena;
  const track=side=>(side===1?opponent:arena).querySelector('.dg-track.side-'+side);
  function floatDamage(seat,amount,kind='hp',container){
   if(!amount)return;
   const side=seat===me?0:1;
   (container||(side===1?opponent:arena)).insertAdjacentHTML('beforeend',`<span aria-hidden="true" class="dg-damage side-${side} ${kind}">−${amount}</span>`);
  }
  if(d.phase==='impact'&&d.last){
   const r=d.last;
   if(r.hits){
    const slots=arena.querySelectorAll('.dg-slot');
    for(const hit of r.hits){
     const slot=slots[hit.index]||arena;
     floatDamage(1,hit.damage,'hp',slot);
     floatDamage(1,hit.blocked+hit.intercepted+hit.wallBlocked,'absorbed',slot);
     slot.querySelector('.dg-track.side-1').classList.add(d.pack[hit.index].hp?'wounded':'fallen');
    }
   }else{
    floatDamage(1-r.actor,r.damage);
    floatDamage(1-r.actor,(r.blocked||0)+(r.intercepted||0)+(r.wallBlocked||0),'absorbed');
   }
   floatDamage(r.actor,(r.poisonTick||0)+(r.bleedTick||0)+(r.burnTick||0)||(previousHP?Math.max(0,previousHP[r.actor]-d.units[r.actor].hp):0));
  }else if(previousHP&&d.phase==='quiz'){
   d.units.forEach((u,i)=>floatDamage(i,Math.max(0,previousHP[i]-u.hp)));
  }
  previousHP=d.units.map(u=>u.hp);
  const acting=d.units[d.turn],activeJob=acting.job,activeKit=kit(acting),activeCard=d.card;
  q('.dg-turn').textContent=(d.floor?'Kat '+d.floor+'/'+floorCount+' · ':'')+'Tur '+(d.deal+1)+' · '+(d.turn===me?'Sen':v.names[d.turn]);
  const center=q('.dg-center');
  center.innerHTML=activeCard>=0&&['quiz','impact'].includes(d.phase)?`<div class="dg-played ${frameNames[activeJob]||'creature'}" style="--ink:${activeKit.color}">${cardFace(activeJob,activeCard,'',activeKit)}</div>`:'';
  if(d.phase==='quiz'&&d.progress===0)void audio.cue('play');
  if(d.phase==='impact'&&d.last){
   audio.impact(d);
   const dead=d.units.findIndex(u=>u.hp===0);
   if(dead>=0){track(dead===me?0:1).classList.add('fallen');void audio.cue('death',.24)}
  }
  if(d.phase==='impact'&&d.last?.success){
   const side=d.last.actor===me?0:1,actor=track(side);
   const job=d.units[d.last.actor].job;
   const skill=kit(d.units[d.last.actor]).cards[d.last.card];
   actor.classList.add('attacking','job-'+job,(job<=0&&skill.damage&&!skill.burn||skill.effect==='slide')?'melee':'ranged');
   const effect=skill.effect;
   if(effect==='stomp'||effect==='tailSweep'){
    actor.classList.add(effect);
    actor.querySelector('.dg-hit').src=media+(effect==='stomp'?'dragon-stomp.webp':'dragon-tail.webp');
    arena.insertAdjacentHTML('beforeend',effect==='stomp'?'<i aria-hidden="true" class="dg-ground-wave"></i>':'<i aria-hidden="true" class="dg-tail-arc"></i>');
    if(effect==='stomp')arena.classList.add('dg-quake');
   }
   if(effect==='wall')arena.querySelector('.dg-ice-wall.side-'+side)?.classList.add('building');
   if(skill.area&&d.last.hits){
    const slots=arena.querySelectorAll('.dg-slot');
    if(effect==='bellySlide'){
     actor.classList.add('sweeping');
     const lastHit=d.last.hits[d.last.hits.length-1];
     if(grouped&&lastHit){
      const end=slots[lastHit.index].getBoundingClientRect(),start=actor.getBoundingClientRect();
      actor.style.setProperty('--sweep',(end.left+end.width/2-start.left-start.width/2)+'px');
     }
    }
    for(const hit of d.last.hits){
     const location=slots[hit.index]||arena;
     const delay=.36+.34*(hit.index+1)/d.pack.length;
     location.insertAdjacentHTML('beforeend',areaEffect(effect,delay));
    }
   }
   if(skill.burn)arena.insertAdjacentHTML('beforeend','<i class="dg-fire-breath side-1" aria-hidden="true"></i>');
   if(effect==='double'){actor.classList.add('double');void audio.cue(['steel','magic','rivet','bow','sun','magic'][job]||'steel',.55)}
   if(['heal','restore'].includes(effect))actor.classList.add('heal');
   if(['guard','ward'].includes(effect))actor.classList.add('ward');
   if(!d.last.hits&&d.last.damage)track(1-side).classList.add('wounded');
   if(job>0&&!skill.area&&effect!=='slide'&&(skill.damage||effect==='poison'))arena.insertAdjacentHTML('beforeend',`<i aria-hidden="true" class="dg-shot side-${side} job-${job} ${effect}"></i>`);
   if(effect==='double'&&job>0)arena.insertAdjacentHTML('beforeend',`<i aria-hidden="true" class="dg-shot second side-${side} job-${job}"></i>`);
   for(let i=0;i<(d.last.launched||0);i++)arena.insertAdjacentHTML('beforeend',towerSprite(null,side,i,true));
   if(d.last.turret)for(const t of arena.querySelectorAll('.dg-tower.side-'+side)){
    t.firstElementChild.src=media+'unit-11.webp';t.classList.add(effect==='turret'?'deploying':'marching','firing');
    arena.insertAdjacentHTML('beforeend','<i class="dg-shot bolt side-'+side+'"></i>');
   }
  }
  const mine=d.turn===me,active=activeKit.cards[d.card];
  const message=q('.dg-message');
  message.textContent=d.phase==='impact'?resultText(d.last,d,me):(mine?'Sıra sende':'Rakibin sırası')+(d.phase==='quiz'?' · '+active.name+' · '+(d.progress+1)+'/'+active.need:d.phase==='hand'?(grouped&&mine?' · Hedefini ve kartını seç':' · Kart seçimi'):'');
  if(d.phase==='hand'&&d.deal===0&&d.floorNotice)message.textContent=d.floorNotice+' · '+message.textContent;
  const prompt=q('.dg-prompt');prompt.replaceChildren();
  if(d.phase==='quiz'&&mine&&v.question){
   const word=v.question;
   prompt.innerHTML='<h3>'+h(word.front)+'</h3>'+(word.typed?'<form><input maxlength="200" autocomplete="off" autocapitalize="off" spellcheck="false" required aria-label="Türkçe karşılığı" placeholder="Türkçe karşılığını yaz"><button class="primary">Yanıtla</button></form>':'<div class="choices">'+word.options.map((x,i)=>'<button data-answer-dg="'+i+'">'+h(x)+'</button>').join('')+'</div>');
   if(word.typed){const form=prompt.querySelector('form');form.onsubmit=e=>{e.preventDefault();void send('rune',-1,form.querySelector('input').value.trim())};form.querySelector('input').focus()}
  }
  const hk=[me,d.floor,d.units[me].hand,Math.floor((d.deal+Number(mine))/2),d.units[me].job,d.units[me].broken,d.units[me].spent,d.units[me].freeze,d.units[me].curse,d.units[me].turrets?.length].join('/');
  const cards=q('.dg-hand');if(hk!==handKey){handKey=hk;cards.innerHTML=hand(d,me);void audio.cue('deal')}
  for(const b of cards.children)b.disabled=!mine||d.phase!=='hand'||!canPlay(d.units[me],Number(b.dataset.card));
 }
 return {update,stop(){stopped=true;clearTimeout(speechTimer);audio.stop();host.onclick=null}};
}

export function dungeonSolo(){
 const s=session,host=document.getElementById('view'),bot=botProfile(s.difficulty),d=initial();
 host.innerHTML=topStudy('Zindan Düellosu')+'<div id="dungeonSolo"></div>';exitBind();
 const panel=host.querySelector('#dungeonSolo');
 const names=[user.name||'Sen',bot.label],pool=[...new Map(perm(s.pool).map(w=>[w.front.trim().toLowerCase(),w])).values()];
 let turnPool=[],word,question,deadline=0,round=0,botAt=0;
 const scene=mountDungeon(panel,act);
 function setupWord(){
  word=turnPool[d.progress%turnPool.length];const typed=kit(d.units[d.turn]).cards[d.card].mode==='write';
  question=typed?{front:word.front,typed:true}:{front:word.front,options:perm([word.back,...perm([...new Set(pool.map(x=>x.back))].filter(x=>x!==word.back)).slice(0,3)])};
  if(!typed&&question.options.length===1)question={front:word.front,typed:true};
 }
 function act(action,value,extra){
  if(d.phase==='class'&&action==='class'){
   if(!startClimb(d,value,s.difficulty))return;
  }else if(action==='target'){
   if(selectTarget(d,value)){round++;paint()}
   return;
  }else if(action==='gift'){
   if(!takeGift(d,value))return;
  }else if(d.phase==='hand'&&action==='card'){
   const u=d.units[d.turn];if(!canPlay(u,value))return;
   commitCard(u,value);d.card=value;d.progress=0;d.reply=null;d.hardMobWord=false;
   if(u.curse.includes(value)){u.hp=Math.max(0,u.hp-2);if(!u.hp){resolve(d,false,'Lanet son 2 canı aldı.');advance();return}}
   const drawn=perm(pool),mode=kit(u).cards[value].mode;
   if(mode==='normal'&&d.difficulty!=='normal'){
    // Keep all set words eligible, with a preference for the chosen tier.
    const preferred=d.difficulty==='easy'?1:4;
    const weight=new Map(drawn.map(w=>[w,Math.random()*4-Math.abs(levelRank(w)-preferred)]));
    drawn.sort((a,b)=>weight.get(b)-weight.get(a));
   }else if(mode!=='normal'){
    // CEFR takes priority. Within the same level, vary the mix of shorter and longer prompts.
    const weight=new Map(drawn.map(w=>[w,100*levelRank(w)+Math.min(18,w.front.length)+Math.random()*8]));
    drawn.sort((a,b)=>(mode==='easy'?1:-1)*(weight.get(a)-weight.get(b)));
   }
   turnPool=drawn;d.phase='quiz';setupWord();
  }else if(d.phase==='quiz'&&action==='rune'){
   const ok=question.typed?matchesTurkish(String(extra||''),word.back):question.options[value]===word.back;
   if(d.turn&&ok&&levelRank(word)>=4)d.hardMobWord=true;
   if(!d.turn){d.reply={back:word.back,ok};record(word,ok);if(ok)s.score++}
   if(ok&&++d.progress<kit(d.units[d.turn]).cards[d.card].need)setupWord();
   else resolve(d,ok,ok?'':'Yanlış cevap.');
  }else return;
  advance();
 }
 function advance(){round++;deadline=d.phase==='merchant'?0:Date.now()+(d.phase==='impact'?1350:30000);botAt=Date.now()+bot.read;paint()}
 function paint(){if(d.units[1])names[1]=kit(d.units[1]).name;scene.update({solo:true,dungeon:d,me:1,round,deadline:deadline?new Date(deadline).toISOString():null,names,question})}
 function tick(){
  if(page!=='play'||s!==session||!panel.isConnected){clearInterval(timer);scene.stop();return}
  const now=Date.now();
  if(d.phase==='impact'&&now>=deadline){
   if(d.turn===1)d.misses=d.last.success?0:d.misses+1;
   advanceWaveTurn(d);
   if(d.phase==='finished'){
    finishEncounter(d);
    if(d.phase==='finished'){
     clearInterval(timer);scene.stop();
     const won=d.units[0].hp>0;
     panel.innerHTML=`<div class="hero dg-ending"><img src="${media+(won?'crawl-chest.webp':kit(d.units[1]).art)}" alt=""><h2>${won?'Zindan temizlendi!':'Sefer sona erdi'}</h2><p>${won?floorCount+' kat temizlendi':d.floor+'. katta yenildin'} · ${s.score} doğru cevap</p><button class="primary">Yeni sefere başla</button></div>`;
     panel.querySelector('button').onclick=()=>begin('dungeon',current(),s.difficulty,false,s.settings);return;
    }
   }
   advance();
  }else if(d.turn===1&&['hand','quiz'].includes(d.phase)&&now>=botAt){
   if(d.phase==='hand'){
    const u=d.units[1],options=perm(u.hand.filter(i=>canPlay(u,i)));
    if(Math.random()<bot.hunt){
     const merit=i=>{
      const c=kit(u).cards[i];
      let value=(u.freeze.includes(i)?Math.min(1,c.damage):c.damage)*(c.effect==='double'?2:1);
      value+=Math.min(kit(u).hp-u.hp,c.healing||0)+Math.min(8-u.shield,c.shield||0);
      if(c.burn&&!d.units[0].burn)value+=c.burn;
      return value*Math.pow(dungeonBotChance(d.difficulty,'B1',d.misses),c.need-1)-(u.curse.includes(i)?3:0);
     };
     options.sort((a,b)=>merit(b)-merit(a));
    }
    if(options.length)act('card',options[0]);
    else{resolve(d,false,'Oynanabilir kart kalmadı.');advance()}
   }else{const ok=Math.random()<dungeonBotChance(d.difficulty,word.level,d.misses);act('rune',ok?question.options?.indexOf(word.back):-1,ok?word.back:'')}
  }else if(['hand','quiz'].includes(d.phase)&&now>=deadline){resolve(d,false,'Süre doldu.');advance()}
  else paint();
 }
 paint();const timer=setInterval(tick,150);
}
