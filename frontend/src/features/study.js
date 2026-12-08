import {answerSound} from '../ui/feedback.js';
import {mountCard} from './flashcards.js';
import {offerReport} from './answer-reports.js';
import {audioControl} from '../features/speech.js';
import { questionMedia, answerExplanation } from './starters.js';
import { $, escape } from '../core/utils.js';
import { session, timer, setTimer, page, user } from '../core/state.js';
import { noteMistake } from './mistakes.js';
import { record, skipItem, finish, topStudy, exitBind, answerMarkup, bindAnswer, matchesAnswer } from './session.js';
import { typeNames } from './sets.js';

function resultPanel(status,item){
 const title={correct:'✓ Doğru!',incorrect:'✕ Yanlış',skipped:'— Boş bıraktın'}[status];
 return `<div class="round-result ${status}" role="status"><strong>${title}</strong><small>Doğru cevap</small><b>${escape(item.back)}</b><p>${escape(answerExplanation(item))}</p></div><button class="primary" id="next">Sonraki</button>`;
}
export function study(){
 const s=session;if(s.i>=s.pool.length){finish();return}
 const x=s.pool[s.i],mode=s.m;
 clearInterval(timer);
 $('view').innerHTML=topStudy(({cards:'Kartlar',learn:'Öğrenme',test:'Test',exam:'Deneme'}[mode]))+
 `<div class="top muted"><span>${s.i+1} / ${s.pool.length}${s.reviewOnly?' · Tekrar kümesi':''}</span><span id="clock">Doğru: ${s.score} · Boş: ${s.skipped}</span></div><div class="progress"><i style="width:${s.i/s.pool.length*100}%"></i></div><div class="card" id="question"></div>`;
 exitBind();const q=$('question');let locked=false;
 const alive=()=>page==='study'&&session===s&&$('question')===q;
 if(mode==='exam'){
  const tick=()=>{if(!alive()){clearInterval(interval);return}const n=Math.max(0,Math.ceil((s.deadline-Date.now())/1000));$('clock').textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0');if(!n){for(const item of s.pool.slice(s.i))skipItem(item);finish()}};
  const interval=setInterval(tick,500);setTimer(interval);tick();if(!alive())return;
 }
 function next(){if(!alive())return;s.i++;s.flip=false;study()}
 if(mode==='cards'){
  mountCard(q,x,{mode,explanation:answerExplanation(x),onGrade(ok){record(x,ok,false);answerSound(ok?true:null);if(ok)s.score++},onNext:next});return;
 }
 q.innerHTML=`<span class="badge">${escape(x.level)}</span><p class="muted">${typeNames[x.type]||'Soru'}</p><div class="spoken-line"><h2 style="white-space:pre-wrap">${escape(x.front)}</h2>${audioControl(x.front)}</div>${questionMedia(x)}<div id="answers">${answerMarkup(x,mode==='learn'&&s.i%2===0)}</div><button id="skip" class="section">Boş bırak / Geç →</button>`;
 $('skip').onclick=()=>{
  if(locked||!alive())return;locked=true;answerSound(null);noteMistake(user,x,null);skipItem(x);
  // Show the right answer first; the learner moves on with "Sonraki".
  $('skip').disabled=true;$('answers').querySelectorAll('button,input').forEach(el=>el.disabled=true);
  $('answers').insertAdjacentHTML('beforeend',resultPanel('skipped',x));
  $('next').onclick=next;
 };
 bindAnswer(x,(value,button)=>{
  if(locked||!alive())return;
  if(mode==='exam'&&Date.now()>=s.deadline){for(const item of s.pool.slice(s.i))skipItem(item);finish();return}
  locked=true;const ok=matchesAnswer(value,x,!button);record(x,ok);if(ok)s.score++;
  if(button)button.classList.add(ok?'good':'bad');$('skip').disabled=true;
  $('answers').querySelectorAll('button,input').forEach(el=>el.disabled=true);
  $('answers').insertAdjacentHTML('beforeend',resultPanel(ok?'correct':'incorrect',x));
  if(!button&&!ok)offerReport($('answers'),x,value);
  $('next').onclick=next;
 });
}
