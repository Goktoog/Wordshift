import {buildWeek,rewindOptions} from './rewind-data.js';
import {escape,shuffle} from '../core/utils.js';
import {user,save,page} from '../core/state.js';
import {starterSets} from '../data/starter-sets.js';
import {refreshBeforeStudy} from '../services/catalog.js';
import {audioControl} from './speech.js';
import {noteMistake} from './mistakes.js';
import {countWord} from './daily-streak.js';
import {answerSound} from '../ui/feedback.js';

export function rewindCard(account){
 const week=buildWeek(account);
 if(!week.deck.length)return '';
 return '<section class="card section rewind-card"><div><small class="eyebrow">WORDSHIFT REWIND</small><h2>Haftalık özetin hazır</h2><p>'+week.learned.length+' kelimeyi farklı günlerde hatırladın.</p></div><button id="openRewind" class="primary">Özetimi gör</button></section>';
}
export function bindRewind(){
 const button=document.getElementById('openRewind');if(!button)return;
 const account=user;
 button.onclick=()=>{
  button.disabled=true;
  refreshBeforeStudy(()=>{
   button.disabled=false;
   if(user===account&&page==='home'&&!document.querySelector('.rewind-dialog'))openWeek(account,buildWeek(account));
  },message=>{button.disabled=false;button.title=message;button.textContent='Yeniden dene'});
 };
}
function openWeek(account,week){
 const dlg=document.createElement('dialog');dlg.className='goal-dialog rewind-dialog';
 dlg.setAttribute('aria-label','WordShift Rewind');document.body.append(dlg);
 dlg.addEventListener('close',()=>dlg.remove(),{once:true});
 const date=n=>new Intl.DateTimeFormat('tr',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(n*86400000));
 const title='<div class="top"><small class="eyebrow">WORDSHIFT REWIND · '+date(week.start)+' – '+date(week.start+6)+'</small><button data-close aria-label="Kapat">×</button></div>';
 function screen(body){
  dlg.innerHTML=title+body;dlg.querySelector('[data-close]').onclick=()=>dlg.close();
 }
 function row(item,detail=''){
  return '<li><strong lang="en">'+escape(item.front)+'</strong> · '+escape(item.back)+(detail?' <small>'+detail+'</small>':'')+'</li>';
 }
 function summary(){
  screen('<h2>Bu hafta öğrendiklerin</h2>'+(week.learned.length?'<ul>'+week.learned.map(i=>row(i)).join('')+'</ul>':'<p>Bu haftada farklı günlerde doğru hatırladığın kelime kaydı yok.</p>')+'<h3>En çok zorlandıkların</h3>'+(week.hardest.length?'<ol>'+week.hardest.map(r=>row(r.item,r.count+' yanlış veya boş')).join('')+'</ol>':'<p>Bu hafta için kayıtlı yanlış veya boş yanıt yok.</p>')+(week.deck.length?'<button class="primary" data-play>Haftayı yeniden oyna</button>':''));
  const play=dlg.querySelector('[data-play]');if(play)play.onclick=()=>{week.deck=shuffle(week.deck);round(0,0)};
 }
 function round(index,correct){
  if(user!==account){dlg.close();return}
  if(index>=week.deck.length){
   screen('<h2>Haftayı tamamladın</h2><p>'+week.deck.length+' kelimeden '+correct+' doğru.</p><button class="primary" data-summary>Özete dön</button>');
   dlg.querySelector('[data-summary]').onclick=summary;return;
  }
  const item=week.deck[index],pool=starterSets.find(s=>s.name===(item.level||account.level))?.items||[];
  screen('<p class="muted">Kelime '+(index+1)+' / '+week.deck.length+'</p><div class="spoken-line"><h2>'+escape(item.front)+'</h2>'+audioControl(item.front)+'</div><p>Türkçe karşılığını seç.</p><div class="rewind-options"></div><button data-skip>Bilmiyorum</button><div role="status"></div>');
  const host=dlg.querySelector('.rewind-options');let scored=false;
  function grade(ok){
   if(scored||!dlg.open||user!==account)return;
   scored=true;answerSound(ok);noteMistake(account,item,ok);countWord(account);save();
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
}
