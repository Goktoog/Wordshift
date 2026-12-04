import {soundEnabled,motion} from '../features/settings.js';
import {turnSound} from '../ui/feedback.js';

// The existing room protocol has five reaction slots, shared by guests and members.
const reactions={
 clap:{label:'Çift başparmak',pose:'thumbs',sound:'rex-yes'},
 laugh:{label:'Gülme',pose:'laugh',sound:'penguen-kahkaha'},
 cry:{label:'Ağlama',pose:'cry',sound:'kaptan-aglama'},
 growl:{label:'Kızma',pose:'growl',sound:'tavuk-kizma'},
 flag:{label:'Uyuklama',pose:'sleep',sound:'baykus-uyku'}
};
const bubbleDuration=1750;
const samples=new Map();
function sample(kind){
 if(!samples.has(kind)){
  const clip=new Audio('./assets/sounds/'+reactions[kind].sound+'.mp3');
  clip.preload='auto';clip.volume=.48;samples.set(kind,clip);
 }
 return samples.get(kind);
}
function playReaction(kind){
 if(!soundEnabled||typeof Audio==='undefined')return;
 const clip=sample(kind).cloneNode(true);
 clip.volume=.48;
 const stop=setTimeout(()=>clip.pause(),bubbleDuration);
 clip.onended=()=>clearTimeout(stop);
 void clip.play().catch(()=>clearTimeout(stop));
}
export function scrollQuestion(el) {
 if(!el||el.closest('[hidden]')||document.querySelector('dialog[open]'))return;
 const box=el.getBoundingClientRect?.();if(!box)return;
 const sticky=el.closest('#pvpStage')?.parentElement?.querySelector('.pvp-scoreboard.in-game');
 const inset=sticky&&window.getComputedStyle(sticky).position==='sticky'?sticky.getBoundingClientRect().height:0;
 if(box.height>0 && (box.top<inset+8 || box.top+Math.min(box.height,150)>window.innerHeight-16))
  el.scrollIntoView?.({block:'center',behavior:motion==='full'?'smooth':'auto'});
}
export function questionNode(host,mode,shoot=false){
 const selectors={dungeon:'[data-dungeon-question]',battle:shoot?'#enemyBoard,[data-shot]':'[data-battle-prompt]',runner:'#onlineQuestion,#runQuestion',buzzer:'.bng-prompt',tower:'#towerClue,.race-tower + h3',crossing:'#crossingPrompt,#crossingQuestion',detective:'.detective-clue',meteor:'.target-word,.solo-target',blocks:'.word-blocks,.two-columns',sentences:'#sentenceSolo,#onlineSentence',draw:'.studio-secret,[data-pad],#wordGuess,#soloPad',taboo:'.studio-secret,[data-clues],#wordGuess'};
 const el=host.querySelector(selectors[mode]||'h2');
 if(mode==='sentences')return el?.parentElement?.querySelector('h3,h2')||el;
 return mode==='battle'&&!shoot?(host.querySelector('[data-actual-question]')||el):el;
}
export function mountTurnHud(){
 // Each seat can react independently. Polls and avatar refreshes must not replay a sound.
 const displayed=[null,null];
 let lastTurn='',nextSend=0,opened=false;
 function showReaction(card,event,seat,t){
  const bubble=card.querySelector('.reaction-bubble');
  if(!bubble)return;
  const kind=event?.kind;
  if(!event||!Object.hasOwn(reactions,kind)){bubble.hidden=true;return}
  const id=event.id||event.at;
  let entry=displayed[seat-1];
  if(entry?.id!==id){
   const age=t-Date.parse(event.at);
   if(!Number.isFinite(age)||Math.abs(age)>=bubbleDuration){bubble.hidden=true;return}
   entry=displayed[seat-1]={id,start:t};
   playReaction(kind);
  }
  const elapsed=Math.max(0,t-entry.start);
  bubble.hidden=elapsed>=bubbleDuration;
  if(bubble.hidden)return;
  const ring=bubble.parentElement.getBoundingClientRect();
  bubble.classList.toggle('below-avatar',ring.top<110);
  if(bubble.dataset.event===id)return;
  bubble.dataset.event=id;
  bubble.setAttribute('aria-label',reactions[kind].label);
  bubble.style.setProperty('--reaction-delay',(-elapsed)+'ms');
  const art=document.createElement('span');
  art.className='reaction-rex rex-'+reactions[kind].pose;
  art.setAttribute('aria-hidden','true');
  bubble.replaceChildren(art);
 }

 function bind(host,send){
  const open=host.querySelector('[data-show-emotes]'),picker=host.querySelector('[data-emotes]');
  if(!open)return;
  open.onclick=()=>{
   picker.hidden=!picker.hidden;open.setAttribute('aria-expanded',String(!picker.hidden));
   if(!picker.hidden&&soundEnabled&&typeof Audio!=='undefined')Object.keys(reactions).forEach(sample);
  };
  picker.querySelectorAll('button').forEach(b=>b.onclick=async()=>{
   if(Date.now()<nextSend)return;
   nextSend=Date.now()+3000;picker.hidden=true;open.setAttribute('aria-expanded','false');
   const result=await send('emote',-1,b.dataset.emote);
   if(!result)nextSend=0;
  });
 }
 function update(root,s,t){
  const playing=s.status==='active',placing=s.status==='placing',race=['tower','detective','crossing'].includes(s.mode);
  const exclusive=s.mode==='dungeon'||s.mode==='battle'||(s.mode==='buzzer'&&s.phase==='claimed');
  const studio=['draw','taboo'].includes(s.mode);
  if(!playing&&!placing){lastTurn='';opened=false;return}
  if(playing&&!opened&&exclusive&&s.turn!==s.me){
   opened=true;scrollQuestion(questionNode(root,s.mode));
  }
  for(const seat of [1,2]){
   const me=seat===s.me,card=root.querySelector(me?'#whoMe':'#whoOpp');if(!card)continue;
   const start=Date.parse(s.clockStarts?.[seat-1]||s.startsAt),end=Date.parse(s.clockEnds?.[seat-1]||s.deadline);
   const fraction=end>start?Math.min(1,Math.max(0,(end-t)/(end-start))):0;
   const done=race?(s.seatFeedback?.[seat-1]||s.lives[seat-1]===0):s.mode==='blocks'||studio||(s.mode==='battle'&&s.phase==='shoot')?false:me?!!s.answer:!!s.opponentAnswered;
   const active=placing?!s.ready?.[seat-1]:(!exclusive||s.turn===seat)&&!done&&(race||s.phase!=='feedback')&&!(s.mode==='dungeon'&&s.phase==='impact')&&t>=start&&t<end;
   const text=placing?(active?'Hazırlanıyor':'Hazır'):active?(studio?(s.turn===seat?'Anlatıyor':'Tahmin ediyor'):exclusive?(me?'Sıra sende':'Rakibin sırası'):'Oynuyor'):'Bekliyor';
   const label=card.querySelector('.turn-caption');if(label&&label.textContent!==text)label.textContent=text;
   const ring=card.querySelector('.turn-ring');if(ring){ring.style.setProperty('--remaining',(active?fraction*360:0)+'deg');ring.title=active?Math.ceil((end-t)/1000)+' saniye':text}
   if(me&&!active)lastTurn='';
   if(me&&active&&playing){
    const token=[s.mode,s.round,s.phase,exclusive||studio?s.turn:0].join('/');
    if(token!==lastTurn){opened=true;lastTurn=token;turnSound();if(motion==='full')ring?.animate?.([{opacity:.45},{opacity:1}],{duration:280});
     scrollQuestion(questionNode(root,s.mode,s.mode==='battle'&&s.phase==='shoot'))}
   }
   showReaction(card,s.reactions?.[seat-1],seat,t);
  }
  const open=root.querySelector('[data-show-emotes]');if(open)open.disabled=Date.now()<nextSend;
 }
 return {bind,update};
}
export const pickerMarkup='<button type="button" data-show-emotes aria-label="Rakibe tepki gönder" aria-expanded="false">☺ ⁺</button><span data-emotes hidden>'+Object.entries(reactions).map(([key,{label,pose}])=>`<button type="button" data-emote="${key}" aria-label="${label}" title="${label}"><span class="rex-choice rex-${pose}" aria-hidden="true"></span></button>`).join('')+'</span>';

// Solo renderers advance at different times (especially the Runner approach).
// Observe the visible question, without rebuilding its inputs or moving focus.
let tracked=null;
export function watchSolo(s,view,stillPlaying,portrait){
 if(tracked===s||!window.setInterval)return;
 tracked=s;let marker='',maximum=0;
 function tick(){
  if(!stillPlaying()){window.clearInterval(timer);if(tracked===s)tracked=null;return}
  const shoot=s.m==='battle'&&s.phase==='shoot';
  const node=questionNode(view,s.m,shoot);
  if(!node||node.closest('[hidden]')){marker='';return}
  const owner=s.m==='buzzer'?node.dataset.owner||'both':s.m==='battle'&&s.phase==='reveal'?'bot':'me';
  const clock=view.querySelector('#turnTime,#gateTime,#sentenceClock,#bngClock');
  const value=clock?.textContent.match(/\d+/)?.[0],seconds=value==null?null:Number(value);
  const clue=view.querySelector('.studio-secret,.bng-prompt,#detectiveClue,#towerClue,#crossingQuestion');
  const signature=[s.m,s.i,s.phase,owner,node.id,shoot?'shot':clue?.textContent].join('|');
  let hud=view.querySelector('.solo-turn');
  if(!hud){
   const head=view.querySelector('.top');if(!head)return;
   hud=document.createElement('div');hud.className='solo-turn';hud.innerHTML='<span class="turn-ring">'+portrait+'</span><span class="turn-caption"></span>';head.after(hud);
  }
  if(signature!==marker){marker=signature;maximum=seconds||0;if(owner!=='bot'){scrollQuestion(node);turnSound()}}
  maximum=Math.max(maximum,seconds||0);
  const ring=hud.querySelector('.turn-ring'),label=hud.querySelector('.turn-caption');
  ring.style.setProperty('--remaining',((seconds===null||!maximum?1:seconds/maximum)*360)+'deg');
  label.textContent=(owner==='bot'?'Botun sırası':owner==='both'?'İkiniz de cevaplayabilirsiniz':'Sıra sende')+(seconds===null?'':' · '+seconds+' sn');
 }
 const timer=window.setInterval(tick,220);
}
