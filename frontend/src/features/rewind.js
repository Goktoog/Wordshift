import {buildWeek,rewindOptions} from './rewind-data.js';
import {escape,shuffle} from '../core/utils.js';
import {user,save,page} from '../core/state.js';
import {starterSets} from '../data/starter-sets.js';
import {refreshBeforeStudy} from '../services/catalog.js';
import {audioControl} from './speech.js';
import {noteRewindAnswer} from './mistakes.js';
import {countWord} from './daily-streak.js';
import {answerSound} from '../ui/feedback.js';

export function rewindCard(account){
 const week=buildWeek(account);
 if(!week.deck.length)return '';
 const seen=account.rewindSeen?.start===week.start;
 const title=seen?'Haftalık özetin':'Haftalık Özetin Hazır';
 const action=seen?'<span data-replay-arrow aria-hidden="true" style="display:inline-block">↻</span> Tekrar oynat':'Özetimi gör';
 return '<section class="card section rewind-card"><span class="rw-symbol" aria-hidden="true">◀◀</span><div><small class="eyebrow">WORDSHIFT REWIND</small><h2>'+title+'</h2><p>'+week.learned.length+' kelimeyi farklı günlerde hatırladın.</p></div><button id="openRewind"'+(seen?'':' class="primary"')+'>'+action+'</button></section>';
}
export function bindRewind(){
 const button=document.getElementById('openRewind');if(!button)return;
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
    if(button.isConnected&&user===account&&page==='home'&&!document.querySelector('.rewind-dialog'))openWeek(account,buildWeek(account));
   },message=>{button.title=message});
  }finally{button.disabled=false}

 };
}
function openWeek(account,week){
 const dlg=document.createElement('dialog');dlg.className='goal-dialog rewind-dialog';
 dlg.setAttribute('aria-label','WordShift Rewind');document.body.append(dlg);
 dlg.addEventListener('close',()=>{
  dlg.remove();
  const button=document.getElementById('openRewind');
  if(user!==account||page!=='home'||!button)return;
  button.closest('.rewind-card').outerHTML=rewindCard(account);
  bindRewind();document.getElementById('openRewind')?.focus();
 },{once:true});
 const date=n=>new Intl.DateTimeFormat('tr',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(n*86400000));
 const title='<div class="top"><small class="eyebrow">WORDSHIFT REWIND · '+date(week.start)+' – '+date(week.start+6)+'</small><button data-close aria-label="Kapat">×</button></div>';
 function screen(body){
  dlg.innerHTML=title+body;dlg.querySelector('[data-close]').onclick=()=>dlg.close();
 }
 function row(item,detail=''){
  return '<li><div><strong lang="en">'+escape(item.front)+'</strong><span>'+escape(item.back)+'</span></div>'+(detail?'<small>'+detail+'</small>':'')+'</li>';
 }
 function summary(){
  const list=(name,items,empty)=>'<details class="rw-list" open><summary>'+name+'</summary>'+(items.length?'<ul>'+items.join('')+'</ul>':'<p>'+empty+'</p>')+'</details>';
  const learned=week.learned.map(i=>row(i));
  const hardest=week.hardest.map(r=>row(r.item,r.count+' yanlış veya boş'));
  screen('<section class="rw-hero"><h2>Haftanın kelimeleri</h2><div class="rw-numbers"><div><b>'+learned.length+'</b><span>Farklı günlerde hatırladığın</span></div><div><b>'+week.misses.length+'</b><span>Zorlandığın kelime</span></div></div>'+
   (week.deck.length?'<button class="primary" data-play>Haftayı yeniden oyna <span aria-hidden="true">↗</span></button>':'')+'</section>'+
   list('Bu hafta öğrendiklerin',learned,'Bu hafta farklı günlerde hatırladığın kelime kaydı yok.')+
   list('En çok zorlandıkların',hardest,'Bu hafta kayıtlı yanlış veya boş yanıtın yok.'));
  const play=dlg.querySelector('[data-play]');if(play)play.onclick=()=>{week.deck=shuffle(week.deck);round(0,0)};
 }
 function round(index,correct){
  if(user!==account){dlg.close();return}
  if(index>=week.deck.length){
   screen('<h2>Haftayı tamamladın</h2><p>'+week.deck.length+' kelimeden '+correct+' doğru.</p><button class="primary" data-summary>Özete dön</button>');
   dlg.querySelector('[data-summary]').onclick=summary;return;
  }
  const item=week.deck[index],pool=starterSets.find(s=>s.name===(item.level||account.level))?.items||[];
  screen('<p class="muted">Kelime '+(index+1)+' / '+week.deck.length+'</p><progress aria-label="Tamamlanan kelimeler" value="'+index+'" max="'+week.deck.length+'"></progress><div class="spoken-line"><h2>'+escape(item.front)+'</h2>'+audioControl(item.front)+'</div><p>Türkçe karşılığını seç.</p><div class="rewind-options"></div><button data-skip>Bilmiyorum</button><div role="status"></div>');
  const host=dlg.querySelector('.rewind-options');let scored=false;
  function grade(ok){
   if(scored||!dlg.open||user!==account)return;
   scored=true;answerSound(ok);noteRewindAnswer(account,item,ok);countWord(account);save();
   for(const b of host.children){b.disabled=true;if(b.textContent===item.back)b.classList.add('good')}
   dlg.querySelector('[data-skip]').hidden=true;
   dlg.querySelector('[role=status]').innerHTML='<div class="round-result '+(ok?'correct':ok===null?'skipped':'incorrect')+'"><strong>'+(ok?'✓ Doğru!':ok===null?'— Boş bıraktın':'✕ Yanlış')+'</strong><b>'+escape(item.back)+'</b></div><button class="primary">Devam et</button>';
   dlg.querySelector('[role=status] button').onclick=()=>round(index+1,correct+Number(ok===true));
  }
  for(const option of rewindOptions(item,week,pool)){
   const b=document.createElement('button');b.textContent=option;host.append(b);
   b.onclick=()=>{if(option!==item.back)b.classList.add('bad');grade(option===item.back)};
  }
  dlg.querySelector('[data-skip]').onclick=()=>grade(null);
 }
 summary();dlg.showModal();
 if(account.rewindSeen?.start!==week.start){
  account.rewindSeen={start:week.start};
  save();
 }
}
