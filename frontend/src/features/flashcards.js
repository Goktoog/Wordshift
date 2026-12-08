import {escape} from '../core/utils.js';
import {audioControl} from './speech.js';

const seen=new Set();
const guide='<aside class="card-guide" aria-label="Kartlar nasıl kullanılır?"><div><i>word</i><strong>← Bilmiyorum</strong>Sola sürükle</div><div><i><b>word</b><b>kelime</b></i><strong>Anlamını gör</strong>Karta dokun</div><div><i>word</i><strong>Biliyorum →</strong>Sağa sürükle</div></aside>';

export function mountCard(host,item,{mode,explanation='',onGrade,onNext}){
 const key='wordshift-card-guide-'+mode;
 let first=!seen.has(key);
 try{first=first&&!localStorage.getItem(key);localStorage.setItem(key,'1')}catch{}
 seen.add(key);
 host.innerHTML=`<div class="flash-stage" id="swipeCard"><button id="flip" class="flip-card" aria-label="Kartı çevir" aria-pressed="false"><span class="flip-inner"><span class="flip-face flip-front"><small>ÖN YÜZ</small>${escape(item.front)}</span><span class="flip-face flip-back" aria-hidden="true"><small>ARKA YÜZ</small>${escape(item.back)}<small>${escape(explanation)}</small></span></span></button><div class="card-audio">${audioControl(item.front)}</div></div><div class="actions card-actions"><button id="hard">← Bilmiyorum</button><button class="primary" id="know">Biliyorum →</button></div>${guide}`;
 const find=s=>host.querySelector(s),card=find('#swipeCard'),flip=find('#flip'),help=find('.card-guide');
 let locked=false,start=null,idle;
 function arm(){clearTimeout(idle);help.hidden=true;idle=setTimeout(()=>{if(card.isConnected)help.hidden=false},15000)}
 if(!first)arm();
 flip.onclick=()=>{
  if(locked)return;
  const show=flip.classList.toggle('is-flipped');
  flip.setAttribute('aria-pressed',String(show));
  find('.flip-front').setAttribute('aria-hidden',String(show));
  find('.flip-back').setAttribute('aria-hidden',String(!show));
  arm();
 };
 function grade(ok){
  if(locked||!card.isConnected)return;
  locked=true;clearTimeout(idle);
  onGrade(ok);
  find('#hard').disabled=find('#know').disabled=true;
  card.classList.add(ok?'swipe-right':'swipe-left');
  setTimeout(()=>{if(card.isConnected)onNext()},340);
 }
 find('#hard').onclick=()=>grade(false);find('#know').onclick=()=>grade(true);
 flip.onpointerdown=e=>{if(locked||e.button!==0)return;start=[e.clientX,e.clientY];flip.setPointerCapture?.(e.pointerId)};
 flip.onpointercancel=()=>{start=null};
 flip.onpointerup=e=>{
  if(!start)return;
  const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;
  if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy))grade(dx>0);
 };
}
