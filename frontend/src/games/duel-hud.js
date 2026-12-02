import {soundEnabled,motion} from '../features/settings.js';
import {turnSound,flagSound,reactionFallback} from '../ui/feedback.js';

const reactions={clap:['👏','Alkış'],laugh:['😂','Gülme'],cry:['😢','Ağlama'],growl:['😠','Kızgın'],flag:['🏳️','Beyaz bayrak']};
const samples={"clap": "https://upload.wikimedia.org/wikipedia/commons/3/32/Sound_Effects_-_Applause_after_a_concert.ogg", "laugh": "https://upload.wikimedia.org/wikipedia/commons/c/c6/Laughter.ogg", "cry": "https://upload.wikimedia.org/wikipedia/commons/2/2b/Crying_newborn_baby.ogg", "growl": "https://upload.wikimedia.org/wikipedia/commons/4/44/Dogs%27-Expectation-about-Signalers%27-Body-Size-by-Virtue-of-Their-Growls-pone.0015175.s007.ogg"};
let currentAudio,loadTimer;
function playReaction(kind){
 clearTimeout(loadTimer);
 if(currentAudio){currentAudio.onplaying=null;currentAudio.pause();currentAudio=null}
 if(!soundEnabled)return;
 if(kind==='flag'){flagSound();return}
 try{
  const clip=new Audio(samples[kind]+'#t=0.3,1.7');currentAudio=clip;clip.volume=.22;
  function fallback(){
   if(currentAudio!==clip)return;
   currentAudio=null;clip.onplaying=null;clip.pause();clearTimeout(loadTimer);
   reactionFallback(kind);
  }
  clip.onplaying=()=>{clearTimeout(loadTimer);setTimeout(()=>clip.pause(),1450)};
  loadTimer=setTimeout(fallback,950);
  void clip.play().catch(fallback);
 }catch{reactionFallback(kind)}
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
 const selectors={battle:shoot?'#enemyBoard,[data-shot]':'[data-battle-prompt]',runner:'#onlineQuestion,#runQuestion',buzzer:'.bng-prompt',tower:'#towerClue,.race-tower + h3',crossing:'#crossingPrompt,#crossingQuestion',detective:'.detective-clue',meteor:'.target-word,.solo-target',blocks:'.word-blocks,.two-columns',sentences:'#sentenceSolo,#onlineSentence',draw:'.studio-secret,[data-pad],#wordGuess,#soloPad',taboo:'.studio-secret,[data-clues],#wordGuess'};
 const el=host.querySelector(selectors[mode]||'h2');
 if(mode==='sentences')return el?.parentElement?.querySelector('h3,h2')||el;
 return mode==='battle'&&!shoot?(host.querySelector('[data-actual-question]')||el):el;
}
export function mountTurnHud(){
 const seen=new Set();let lastTurn='',nextSend=0,opened=false;
 function bind(host,send){
  const open=host.querySelector('[data-show-emotes]'),picker=host.querySelector('[data-emotes]');
  if(!open)return;
  open.onclick=()=>{picker.hidden=!picker.hidden;open.setAttribute('aria-expanded',String(!picker.hidden))};
  picker.querySelectorAll('button').forEach(b=>b.onclick=async()=>{
   if(Date.now()<nextSend)return;
   nextSend=Date.now()+3000;picker.hidden=true;open.setAttribute('aria-expanded','false');
   const result=await send('emote',-1,b.dataset.emote);
   if(!result)nextSend=0;
  });
 }
 function update(root,s,t){
  const playing=s.status==='active',placing=s.status==='placing',race=['tower','detective','crossing'].includes(s.mode);
  const exclusive=s.mode==='battle'||(s.mode==='buzzer'&&s.phase==='claimed');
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
   const active=placing?!s.ready?.[seat-1]:(!exclusive||s.turn===seat)&&!done&&(race||s.phase!=='feedback')&&t>=start&&t<end;
   const text=placing?(active?'Hazırlanıyor':'Hazır'):active?(studio?(s.turn===seat?'Anlatıyor':'Tahmin ediyor'):exclusive?(me?'Sıra sende':'Rakibin sırası'):'Oynuyor'):'Bekliyor';
   const label=card.querySelector('.turn-caption');if(label&&label.textContent!==text)label.textContent=text;
   const ring=card.querySelector('.turn-ring');if(ring){ring.style.setProperty('--remaining',(active?fraction*360:0)+'deg');ring.title=active?Math.ceil((end-t)/1000)+' saniye':text}
   if(me&&!active)lastTurn='';
   if(me&&active&&playing){
    const token=[s.mode,s.round,s.phase,exclusive||studio?s.turn:0].join('/');
    if(token!==lastTurn){opened=true;lastTurn=token;turnSound();if(motion==='full')ring?.animate?.([{opacity:.45},{opacity:1}],{duration:280});
     scrollQuestion(questionNode(root,s.mode,s.mode==='battle'&&s.phase==='shoot'))}
   }
   const event=s.reactions?.[seat-1],kind=event?.kind,bubble=card.querySelector('.reaction-bubble');
   const fresh=event&&Object.hasOwn(reactions,kind)&&Math.abs(t-Date.parse(event.at))<3000;
   if(bubble){bubble.hidden=!fresh;if(fresh){const [icon,title]=reactions[kind];if(bubble.textContent!==icon)bubble.textContent=icon;bubble.setAttribute('aria-label',title)}}
   if(fresh&&!seen.has(event.id)){seen.add(event.id);playReaction(kind)}
  }
  const open=root.querySelector('[data-show-emotes]');if(open)open.disabled=Date.now()<nextSend;
 }
 return {bind,update};
}
export const pickerMarkup='<button type="button" data-show-emotes aria-label="Rakibe tepki gönder" aria-expanded="false">☺ ⁺</button><span data-emotes hidden>'+Object.entries(reactions).map(([key,[icon,text]])=>'<button type="button" data-emote="'+key+'" aria-label="'+text+'" title="'+text+'">'+icon+'</button>').join('')+'</span>';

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
