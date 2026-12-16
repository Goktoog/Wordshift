import {myRank} from '../services/social.js';
import {soundEnabled} from './settings.js';
import {mountStory} from './rewind-story.js';
import {buildWeek,rewindOptions,weeklyQuiz} from './rewind-data.js';
import {archiveOf} from '../data/catalog-identity.js';
import {escape} from '../core/utils.js';
import {user,save,page} from '../core/state.js';
import {starterSets} from '../data/starter-sets.js';
import {refreshBeforeStudy} from '../services/catalog.js';
import {audioControl} from './speech.js';
import {noteRewindAnswer} from './mistakes.js';
import {countWord} from './daily-streak.js';
import {answerSound} from '../ui/feedback.js';

const previewSeen=new WeakMap(),previewSort=new WeakMap();
const earlyPreview=()=>new URLSearchParams(window.location.search).get('rewind')==='dene';
function displayedWeek(account,date=new Date()){
 const preview=earlyPreview();
 const week=buildWeek(account,date,preview);
 if(!preview)return week;
 week.preview=true;
 if(week.studied.length)return week;
 const items=starterSets.find(set=>set.name===(account.level||'A1'))?.items.filter(item=>item.type==='word').slice(0,12)||[];
 week.example=true;week.studied=items;week.correct=items.slice(0,8);week.learned=items.slice(0,4);
 week.misses=items.slice(8).map(item=>({item,count:1,wrong:1,blank:0}));week.hardest=week.misses;
 return week;
}
export function rewindCard(account,date=new Date()){
 const week=displayedWeek(account,date);
 if(!week.studied.length)return '';
 const seen=(week.preview?previewSeen.get(account):account.rewindSeen?.start)===week.start;
 const title=week.preview?'Haftalık özetini dene':'Haftalık Özetin Hazır';
 const action=seen?'<span data-replay-arrow aria-hidden="true" style="display:inline-block">↻</span> Tekrar oynat':'Özetimi gör';
 const firstDay=new Date(week.start*86400000);
 const lastDay=new Date((week.start+6)*86400000);
 const dates=new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'long',timeZone:'UTC'}).formatRange(firstDay,lastDay);
 return '<section class="card section rewind-card"><span class="rw-symbol" aria-hidden="true"><i>◀</i><i>◀</i></span><div><small class="eyebrow">WORDSHIFT REWIND</small><h2>'+title+'</h2><p>'+(week.example?'Örnek veriler · ':'')+dates+' · '+week.studied.length+' farklı kelime.</p></div><button id="openRewind"'+(seen?'':' class="primary"')+'>'+action+'</button><button id="openWeeklyQuiz">Haftalık testi çöz</button></section>';
}
export function bindRewind(){
 for(const id of ['openRewind','openWeeklyQuiz'])bindAction(id);
}
function bindAction(id){
 const button=document.getElementById(id);if(!button)return;
 const account=user;
 button.onclick=async ()=>{
  if(button.disabled)return;
  button.disabled=true;
  try{
   const arrow=button.querySelector('[data-replay-arrow]');
   const motion=document.documentElement.dataset.motion;
   if(arrow?.animate&&motion!=='off'&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
    const turns=motion==='reduced'?1:2;
    await arrow.animate([{transform:'rotate(0deg)'},{transform:'rotate('+turns*360+'deg)'}],{duration:turns*320,easing:'ease-in-out'}).finished;
   }
   if(!button.isConnected||user!==account||page!=='home')return;
   await refreshBeforeStudy(()=>{
    if(button.isConnected&&user===account&&page==='home'&&!document.querySelector('.rewind-dialog'))openWeek(account,displayedWeek(account),id==='openWeeklyQuiz');
   },message=>{button.title=message});
  }finally{button.disabled=false}

 };
}
function openWeek(account,week,quizOnly){
 const dlg=document.createElement('dialog');dlg.className='goal-dialog rewind-dialog';
 dlg.setAttribute('aria-label','WordShift Rewind');document.body.append(dlg);
 const music=new Audio(new URL('../../assets/sounds/weekly-rewind-lofi.mp3',import.meta.url).href);
 music.loop=true;music.volume=.23;
 let musicOn=soundEnabled;
 function paintMusic(){
  const b=dlg.querySelector('[data-music]');if(!b)return;
  const waves=musicOn?'<path d="M14.5 8.5a5 5 0 0 1 0 7m2.8-10a9 9 0 0 1 0 13"/>':'<path d="m16 10 5 5m0-5-5 5"/>';
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M3 9h4l5-4v14l-5-4H3z"/>'+waves+'</svg>';
  b.setAttribute('aria-label','Arka plan müziği');b.setAttribute('aria-pressed',String(musicOn));
  b.title=musicOn?'Müziği kapat':'Müziği aç';
 }
 function syncMusic(){
  if(!musicOn||document.hidden||!dlg.open){music.pause();return}
  music.play()?.catch(()=>{if(dlg.open&&!document.hidden&&music.paused){musicOn=false;paintMusic()}});
 }
 document.addEventListener('visibilitychange',syncMusic);
 dlg.addEventListener('close',()=>{
  document.removeEventListener('visibilitychange',syncMusic);music.pause();
  dlg.remove();
  const button=document.getElementById('openRewind');
  if(user!==account||page!=='home'||!button)return;
  button.closest('.rewind-card').outerHTML=rewindCard(account);
  bindRewind();document.getElementById(quizOnly?'openWeeklyQuiz':'openRewind')?.focus();
 },{once:true});
 const date=n=>new Intl.DateTimeFormat('tr',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(n*86400000));
 const title='<div class="top"><small class="eyebrow">WORDSHIFT REWIND · '+(week.preview?(week.example?'ÖRNEK VERİ · ':'ÖNİZLEME · '):'')+date(week.start)+' – '+date(week.start+6)+'</small><div class="rs-tools"><button data-music type="button"></button><button data-close aria-label="Kapat">×</button></div></div>';
 function screen(body){
  dlg.innerHTML=title+body;paintMusic();
  const toggle=dlg.querySelector('[data-music]');toggle.disabled=!soundEnabled;toggle.onclick=()=>{musicOn=!musicOn;paintMusic();syncMusic()};
  dlg.querySelector('[data-close]').onclick=()=>dlg.close();
 }
 const sortKey=item=>JSON.stringify([archiveOf(item),item.id||item.front,item.id?null:item.back]);
 const stored=week.preview?previewSort.get(account):account.rewindSort;
 const choices=stored?.start===week.start?{...stored.choices}:{};
 const assigned=new Map();
 for(const item of week.studied){
  const side=choices[sortKey(item)];
  if(side==='again'||side==='known')assigned.set(item,side);
 }
 function rememberSort(item,side){
  choices[sortKey(item)]=side;
  const record={start:week.start,choices};
  if(week.preview)previewSort.set(account,record);
  else {account.rewindSort=record;save()}
 }
 const showStory=mountStory(dlg,week,screen,startQuiz,async()=>account.guest?null:myRank('global',''),assigned,rememberSort);
 function startQuiz(items){
  musicOn=false;
  music.pause();
  week.deck=items;
  round(0,0);
 }
 function round(index,correct){
  if(user!==account){dlg.close();return}
  if(index>=week.deck.length){
   screen('<h2>Haftalık testi tamamladın</h2><p>'+week.deck.length+' kelimeden '+correct+' doğru.</p><button class="primary" data-summary>Bitir</button>');
   dlg.querySelector('[data-summary]').onclick=()=>dlg.close();return;
  }
  const item=week.deck[index],pool=starterSets.find(s=>s.name===(item.level||account.level))?.items||[];
  screen('<div class="window-scroll"><p class="muted">Haftalık test · Soru '+(index+1)+' / '+week.deck.length+'</p><progress aria-label="Tamamlanan kelimeler" value="'+index+'" max="'+week.deck.length+'"></progress><div class="spoken-line"><h2>'+escape(item.front)+'</h2>'+audioControl(item.front)+'</div><p>Türkçe karşılığını seç.</p><div class="rewind-options"></div><div data-quiz-result role="status"></div></div><footer class="window-actions"><button data-skip>Bilmiyorum</button><button type="button" class="primary" data-next-question hidden>Devam et</button></footer>');
  const host=dlg.querySelector('.rewind-options');let scored=false;
  function grade(ok){
   if(scored||!dlg.open||user!==account)return;
   scored=true;answerSound(ok);if(!week.preview){noteRewindAnswer(account,item,ok);countWord(account);save()}
   for(const b of host.children){b.disabled=true;if(b.textContent===item.back)b.classList.add('good')}
   dlg.querySelector('[data-skip]').hidden=true;
   dlg.querySelector('[data-quiz-result]').innerHTML='<div class="round-result '+(ok?'correct':ok===null?'skipped':'incorrect')+'"><strong>'+(ok?'✓ Doğru!':ok===null?'— Boş bıraktın':'✕ Yanlış')+'</strong><small>Doğru cevap</small><b>'+escape(item.back)+'</b></div>';
   const next=dlg.querySelector('[data-next-question]');
   next.hidden=false;
   dlg.querySelector('[data-quiz-result]').scrollIntoView?.({block:'nearest'});
   next.onclick=()=>round(index+1,correct+Number(ok===true));
  }
  for(const option of rewindOptions(item,week,pool)){
   const b=document.createElement('button');b.textContent=option;host.append(b);
   b.onclick=()=>{if(option!==item.back)b.classList.add('bad');grade(option===item.back)};
  }
  dlg.querySelector('[data-skip]').onclick=()=>grade(null);
 }
 dlg.showModal();
 if(quizOnly){startQuiz(weeklyQuiz(week,assigned));return}
 showStory(0);syncMusic();
 if(week.preview)previewSeen.set(account,week.start);
 else if(account.rewindSeen?.start!==week.start){
  account.rewindSeen={start:week.start};
  save();
 }
}
