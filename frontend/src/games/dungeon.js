import {dungeonAudio} from './dungeon-audio.js';
import {classes,effects,initial,fighter,perm,canPlay,resolve,nextHand} from './dungeon-rules.js';
import {escape as h} from '../core/utils.js';
import {session,user,page,current} from '../core/state.js';
import {record,topStudy,exitBind,begin} from '../features/session.js';
import {botProfile,answerChance} from './bot-skill.js';

const media='./assets/dungeon/';
const unitArt=(job,attack=false)=>media+'unit-'+(job*2+Number(attack))+'.webp';
const levelRank=w=>['A1','A2','B1','B2','C1','C2'].indexOf(w.level);
const skillText=(job,c)=>[
 c.damage?c.damage+(c.effect==='double'?' × 2':'')+' hasar.':'',effects[c.effect],
 job===0&&c.damage&&c.effect!=='slash'?'Cana ulaşırsa 2 tur kanatır.':'',
 ['turret','assault'].includes(c.effect)?'Gelen hasarı önce taret karşılar. Üçüncü taret en eskiyi değiştirir.':''
].filter(Boolean).join(' ');
function classMenu(ready){
 return '<div class="dg-intro"><h2>Kahramanını seç</h2><p>Kartının istediği kelimeleri art arda bil. Yanlış cevapta sıra rakibe geçer.</p></div><div class="dg-guilds">'+classes.map((c,i)=>`<button class="dg-class" style="--ink:${c.color}" data-job="${i}" ${ready?'disabled':''}><img src="${unitArt(i)}" alt=""><strong>${c.name}</strong><small>♥ ${c.hp} · Atak ${c.attack} · ${c.crit?'Kritik %'+c.crit+' (×2)':'Sabit hasar'}</small><span>${c.cards.map(k=>k.name).join(' · ')}</span></button>`).join('')+'</div>';
}
function towerSprite(t,seat,index,launch=false){
 return `<div class="dg-tower side-${seat} slot-${index}${launch?' rushing':''}"><img src="${unitArt(5,launch)}" alt="Taret">${launch?'':`<small title="Can ve kalan rakip turu">♥ ${t.hp} · ${t.turns} tur</small>`}</div>`;
}
function sprite(u,seat,name){
 const c=classes[u.job],statuses=[];
 if(u.poison)statuses.push(`<span class="dg-poison" title="Her tur sonunda yük kadar can kaybı">☠ ${u.poison} · ${u.poison} tur</span>`);
 if(u.bleed)statuses.push(`<span class="dg-bleed" title="Tur sonunda 1 can kaybı">🩸 ${u.bleed} tur</span>`);
 return `<div class="dg-status side-${seat}" style="--ink:${c.color}"><b>${h(name)} · ${c.name}</b><span>♥ ${u.hp}/${c.hp}${u.shield?' · Kalkan '+u.shield:''}</span><progress max="${c.hp}" value="${u.hp}"></progress>${statuses.join('')}</div>
 <div class="dg-track side-${seat}${u.job===4&&u.shield?' barrier':''}"><div class="dg-fighter" data-unit="${u.job}"><img class="dg-idle" src="${unitArt(u.job)}" alt="${c.name}"><img class="dg-hit" src="${unitArt(u.job,true)}" alt=""></div></div>
 ${(u.turrets||[]).map((t,i)=>towerSprite(t,seat,i)).join('')}`;
}
function resultText(r,d){
 if(!r)return '';
 const parts=[r.success?classes[d.units[r.actor].job].cards[r.card].name:r.reason||'Beceri boşa çıktı.'];
 if(r.success){
  const effect=classes[d.units[r.actor].job].cards[r.card].effect;
  const detail={freeze:'İki kart dondu',curse:'İki kart lanetlendi',break:'Kartlar kırıldı',poison:'+3 zehir',turret:'Nöbetçi kuruldu',assault:'Hücum tareti kuruldu'};
  if(detail[effect])parts.push(detail[effect]);
 }
 if(r.launched)parts.push(r.launched+' taret patladı');
 if(r.intercepted)parts.push('Taretler '+r.intercepted+' hasarı karşıladı');
 if(r.blocked)parts.push('Kalkan '+r.blocked+' hasarı tuttu');
 if(r.damage)parts.push((r.critical?'Kritik! ':'')+r.damage+' hasar');
 if(r.healed)parts.push('+'+r.healed+' can');
 if(r.shieldGain)parts.push('+'+r.shieldGain+' kalkan');
 if(r.turret)parts.push('Taret ateşi');
 if(r.poisonTick)parts.push('Zehir −'+r.poisonTick+' can');
 if(r.bleedTick)parts.push('Kanama −'+r.bleedTick+' can');
 return parts.join(' · ');
}
const frameNames=['iron','crystal','brass','leaf','sun'];
function cardFace(job,i,mark=''){
 const c=classes[job],k=c.cards[i],cost=k.need+({write:' zor kelime · İngilizcesini yaz',hard:' zor kelime',easy:' kolay kelime'}[k.mode]||' kelime');
 return `<span class="dg-cost" aria-label="${k.need} kelime">${k.need}</span><strong>${k.name}</strong>
 <img class="dg-illustration" src="${media}card-${job}-${i}.webp" alt="">
 <small>${cost}</small>
 <span class="dg-rule">${skillText(job,k)}</span>${mark?'<b>'+mark+'</b>':''}`;
}
function hand(d,me){
 const u=d.units[me],c=classes[u.job],mine=d.turn===me,ids=u.hand.filter(i=>!u.broken.includes(i));
 return ids.map((i,n)=>{
  const pos=n-(ids.length-1)/2;
  const mark=!canPlay(u,i)?'Önce taret kur':u.freeze.includes(i)?'❄ Temel vuruş en çok 1':u.curse.includes(i)?'☾ Lanet · kullanınca −2 can':'';
  return `<button class="dg-card ${frameNames[u.job]}" style="--ink:${c.color};--n:${n};--tilt:${pos*5}deg;--drop:${pos*pos*5}px" data-card="${i}" ${!mine||d.phase!=='hand'?'disabled':''}>${cardFace(u.job,i,mark)}</button>`;
 }).join('');
}
// Both transports use the same presentation. HUD polling must not restart an attack or clear typed text.
export function mountDungeon(host,act){
 host.innerHTML='<section class="dungeon"><header class="dg-bar"><span class="dg-turn">Zindan Düellosu</span><span class="dg-clock"></span><button type="button" class="dg-music"></button></header><div class="dg-select"></div><div class="dg-game" hidden><div class="dg-arena"></div><div class="dg-center" aria-hidden="true"></div><div class="dg-message" role="status"></div><div class="dg-prompt" data-dungeon-question></div><div class="dg-hand"></div></div></section>';
 const audio=dungeonAudio(host);
 const q=s=>host.querySelector(s);
 let old='',handKey='',arenaKey='',pending=false,latest,stopped=false;
 const buttons='[data-job],[data-card],[data-answer-dg]';
 async function send(type,value,extra){
  if(pending||stopped)return;
  pending=true;
  try{await act(type,value,extra,latest.token)}finally{pending=false}
 }
 host.onclick=e=>{const b=e.target.closest(buttons);if(!b||!host.contains(b)||b.disabled)return;
  if(b.hasAttribute('data-job'))void send('class',+b.dataset.job);
  else if(b.hasAttribute('data-card'))void send('card',+b.dataset.card);
  else void send('rune',+b.dataset.answerDg);
 };
 function update(v){
  if(stopped||!v?.dungeon)return;
  const d=v.dungeon,me=v.me-1;latest={token:v.round};
  const seconds=Math.max(0,Math.ceil((Date.parse(v.deadline)-(v.now??Date.now()))/1000));
  q('.dg-clock').textContent=Number.isFinite(seconds)&&!['finished','impact'].includes(d.phase)?seconds+' sn':'';
  void audio.sync();
  const key=v.round+':'+d.phase+':'+d.units.map(u=>u?.job??'-').join();
  if(key===old)return;old=key;
  const select=q('.dg-select'),game=q('.dg-game');
  select.hidden=d.phase!=='class';game.hidden=!select.hidden;
  if(d.phase==='class'){
   q('.dg-turn').textContent='Zindan Düellosu';
   select.innerHTML=d.units[me]?'<h2>'+classes[d.units[me].job].name+' hazır</h2><p>Rakibin sınıf seçimi bekleniyor…</p>':classMenu(false);return;
  }
  if(!d.units.every(Boolean))return;
  const arena=q('.dg-arena');
  const poseKey=JSON.stringify([d.units.map(u=>[u.job,u.hp,u.shield,u.turrets,u.poison,u.bleed]),d.phase==='impact'?d.serial:null]);
  if(arenaKey!==poseKey){arenaKey=poseKey;arena.innerHTML=sprite(d.units[me],0,v.names[me])+sprite(d.units[1-me],1,v.names[1-me])}
  const activeJob=d.units[d.turn].job,activeCard=d.card;
  q('.dg-turn').textContent='Tur '+(d.deal+1)+' · '+(d.turn===me?'Sen':v.names[d.turn]);
  const center=q('.dg-center');
  center.innerHTML=activeCard>=0&&['quiz','impact'].includes(d.phase)?`<div class="dg-played ${frameNames[activeJob]}" style="--ink:${classes[activeJob].color}">${cardFace(activeJob,activeCard)}</div>`:'';
  if(d.phase==='quiz'&&d.progress===0)void audio.cue('play');
  if(d.phase==='impact'&&d.last){
   audio.impact(d);
   const dead=d.units.findIndex(u=>u.hp===0);
   if(dead>=0){arena.querySelector('.dg-track.side-'+(dead===me?0:1)).classList.add('fallen');void audio.cue('death',.24)}
  }
  if(d.phase==='impact'&&d.last?.success){
   const side=d.last.actor===me?0:1,actor=arena.querySelector('.dg-track.side-'+side);
   const job=d.units[d.last.actor].job;
   const skill=classes[job].cards[d.last.card];
   actor.classList.add('attacking','job-'+job,job===0&&skill.damage?'melee':'ranged');
   const effect=classes[job].cards[d.last.card].effect;
   if(effect==='double'){actor.classList.add('double');void audio.cue(['steel','magic','rivet','bow','sun'][job],.55)}
   if(['heal','restore'].includes(effect))actor.classList.add('heal');
   if(['guard','ward'].includes(effect))actor.classList.add('ward');
   if(d.last.damage)arena.querySelector('.dg-track.side-'+(1-side)).classList.add('wounded');
   if(job!==0&&(skill.damage||effect==='poison'))arena.insertAdjacentHTML('beforeend',`<i aria-hidden="true" class="dg-shot side-${side} job-${job} ${effect}"></i>`);
   if(effect==='double'&&job!==0)arena.insertAdjacentHTML('beforeend',`<i aria-hidden="true" class="dg-shot second side-${side} job-${job}"></i>`);
   for(let i=0;i<(d.last.launched||0);i++)arena.insertAdjacentHTML('beforeend',towerSprite(null,side,i,true));
   if(d.last.turret)for(const t of arena.querySelectorAll('.dg-tower.side-'+side)){
    t.firstElementChild.src=unitArt(5,true);t.classList.add('firing');
    arena.insertAdjacentHTML('beforeend','<i class="dg-shot bolt side-'+side+'"></i>');
   }
  }
  const mine=d.turn===me,active=classes[d.units[d.turn].job].cards[d.card];
  const message=q('.dg-message');
  message.textContent=d.phase==='impact'?resultText(d.last,d):(mine?'Sıra sende':'Rakibin sırası')+(d.phase==='quiz'?' · '+active.name+' · '+(d.progress+1)+'/'+active.need:d.phase==='hand'?' · Kart seçimi':'');
  const prompt=q('.dg-prompt');prompt.replaceChildren();
  if(d.phase==='quiz'&&mine&&v.question){
   const word=v.question;
   prompt.innerHTML='<h3>'+h(word.front)+'</h3>'+(word.typed?'<form><input maxlength="200" autocomplete="off" autocapitalize="off" spellcheck="false" required aria-label="İngilizce karşılığı" placeholder="İngilizce karşılığını yaz"><button class="primary">Yanıtla</button></form>':'<div class="choices">'+word.options.map((x,i)=>'<button data-answer-dg="'+i+'">'+h(x)+'</button>').join('')+'</div>');
   if(word.typed){const form=prompt.querySelector('form');form.onsubmit=e=>{e.preventDefault();void send('rune',-1,form.querySelector('input').value.trim())};form.querySelector('input').focus()}
  }
  const hk=[me,Math.floor((d.deal+Number(mine))/2),d.units[me].job,d.units[me].broken,d.units[me].freeze,d.units[me].curse,d.units[me].turrets?.length].join('/');
  const cards=q('.dg-hand');if(hk!==handKey){handKey=hk;cards.innerHTML=hand(d,me);void audio.cue('deal')}
  for(const b of cards.children)b.disabled=!mine||d.phase!=='hand'||!canPlay(d.units[me],Number(b.dataset.card));
 }
 return {update,stop(){stopped=true;audio.stop();host.onclick=null}};
}

export function dungeonSolo(){
 const s=session,host=document.getElementById('view'),bot=botProfile(s.difficulty),d=initial();
 host.innerHTML=topStudy('Zindan Düellosu')+'<div id="dungeonSolo"></div>';exitBind();
 const panel=host.querySelector('#dungeonSolo');
 const names=[user.name||'Sen',bot.label],pool=[...new Map(perm(s.pool).map(w=>[w.front.trim().toLowerCase(),w])).values()];
 let turnPool=[],word,question,deadline=0,round=0,botAt=0;
 const scene=mountDungeon(panel,act);
 function setupWord(){
  word=turnPool[d.progress%turnPool.length];const typed=classes[d.units[d.turn].job].cards[d.card].mode==='write';
  question=typed?{front:word.back,typed:true}:{front:word.front,options:perm([word.back,...perm([...new Set(pool.map(x=>x.back))].filter(x=>x!==word.back)).slice(0,3)])};
  if(!typed&&question.options.length===1)question={front:word.back,typed:true};
 }
 function act(action,value,extra){
  if(d.phase==='class'&&action==='class'){d.units=[fighter(value),fighter(Math.floor(Math.random()*5))];d.turn=Math.floor(Math.random()*2);d.phase='hand'}
  else if(d.phase==='hand'&&action==='card'){
   const u=d.units[d.turn];if(!canPlay(u,value))return;
   d.card=value;d.progress=0;
   if(u.curse.includes(value)){u.hp=Math.max(0,u.hp-2);if(!u.hp){resolve(d,false,'Lanet son 2 canı aldı.');advance();return}}
   const drawn=perm(pool),mode=classes[u.job].cards[value].mode;
   if(mode!=='normal'){
    // CEFR takes priority. Within the same level, vary the mix of shorter and longer prompts.
    const weight=new Map(drawn.map(w=>[w,100*levelRank(w)+Math.min(18,w.front.length)+Math.random()*8]));
    drawn.sort((a,b)=>(mode==='easy'?1:-1)*(weight.get(a)-weight.get(b)));
   }
   turnPool=drawn;d.phase='quiz';setupWord();
  }else if(d.phase==='quiz'&&action==='rune'){
   const ok=question.typed?String(extra||'').toLowerCase().trim()===word.front.toLowerCase().trim():question.options[value]===word.back;
   if(!d.turn){record(word,ok);if(ok)s.score++}
   if(ok&&++d.progress<classes[d.units[d.turn].job].cards[d.card].need)setupWord();
   else resolve(d,ok,ok?'':'Doğru cevap: '+(question.typed?word.front:word.back));
  }else return;
  advance();
 }
 function advance(){round++;deadline=Date.now()+(d.phase==='impact'?1350:30000);botAt=Date.now()+bot.read;paint()}
 function paint(){scene.update({dungeon:d,me:1,round,deadline:deadline?new Date(deadline).toISOString():null,names,question})}
 function tick(){
  if(page!=='play'||s!==session||!panel.isConnected){clearInterval(timer);scene.stop();return}
  const now=Date.now();
  if(d.phase==='impact'&&now>=deadline){
   nextHand(d);
   if(d.phase==='finished'){clearInterval(timer);scene.stop();panel.innerHTML='<div class="hero"><h2>'+(d.units[0].hp?'Zafer!':'Bot kazandı')+'</h2><p>'+s.score+' doğru cevap</p><button class="primary">Yeniden oyna</button></div>';panel.querySelector('button').onclick=()=>begin('dungeon',current(),s.difficulty,false,s.settings);return}
   advance();
  }else if(d.turn===1&&['hand','quiz'].includes(d.phase)&&now>=botAt){
   if(d.phase==='hand'){
    const u=d.units[1],options=perm(u.hand.filter(i=>canPlay(u,i)));
    if(Math.random()<bot.hunt){
     const merit=i=>{
      const c=classes[u.job].cards[i],missing=classes[u.job].hp-u.hp;
      let value=(u.freeze.includes(i)?Math.min(1,c.damage):c.damage)*(c.effect==='double'?2:1);
      if(c.effect==='restore'||c.effect==='heal')value+=Math.min(missing,c.effect==='restore'?10:6);
      if(c.effect==='assault'||c.effect==='turret')value+=u.turrets.length<2?10:2;
      if(c.effect==='overload')value+=6*u.turrets.length;
      if(c.effect==='poison')value+=6+d.units[0].poison;
      if(['guard','spark','ward'].includes(c.effect))value+=Math.min(8-u.shield,c.effect==='guard'?5:c.effect==='ward'?4:2);
      return value*Math.pow(bot.knowledge,c.need-1)-(u.curse.includes(i)?3:0);
     };
     options.sort((a,b)=>merit(b)-merit(a));
    }
    if(options.length)act('card',options[0]);
    else{resolve(d,false,'Oynanabilir kart kalmadı.');advance()}
   }else{const ok=Math.random()<answerChance(bot,word);act('rune',ok?question.options?.indexOf(word.back):-1,ok?word.front:'')}
  }else if(['hand','quiz'].includes(d.phase)&&now>=deadline){resolve(d,false,'Süre doldu.');advance()}
  else paint();
 }
 paint();const timer=setInterval(tick,150);
}
