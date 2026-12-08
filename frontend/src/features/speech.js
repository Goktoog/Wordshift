import {escape} from '../core/utils.js';

let active=null;
function reset(){
 if(!active)return;
 active.button.setAttribute('aria-label','Dinle');
 active.button.title='Dinle';
 active.button.setAttribute('aria-pressed','false');
 active.observer.disconnect();
 active=null;
}
function stop(){
 if(!active)return;
 reset();
 window.speechSynthesis.cancel();
}
function handleClick(event){
 const button=event.target.closest?.('button[data-pronounce]');
 if(!button)return;
 const repeat=active?.button===button;
 stop();
 if(repeat)return;
 const engine=window.speechSynthesis;
 const message=button.nextElementSibling;
 message.textContent='';
 try{
  const utterance=new window.SpeechSynthesisUtterance(button.dataset.pronounce);
  const voices=engine.getVoices().filter(v=>/^en(?:[-_]|$)/i.test(v.lang));
  const voice=voices.find(v=>v.localService)||voices[0];
  utterance.lang=voice?.lang||'en-US';
  if(voice)utterance.voice=voice;
  const observer=new MutationObserver(()=>{if(!button.isConnected&&active?.button===button)stop()});
  active={button,utterance,observer};
  observer.observe(document.body,{subtree:true,childList:true});
  button.setAttribute('aria-label','Durdur');
  button.title='Durdur';
  button.setAttribute('aria-pressed','true');
  utterance.onend=()=>{if(active?.utterance===utterance)reset()};
  utterance.onerror=()=>{if(active?.utterance===utterance){reset();message.textContent=' İngilizce ses çalınamadı. Cihazının İngilizce ses ayarını kontrol et.'}};
  engine.speak(utterance);
 }catch{
  reset();message.textContent=' Seslendirme bu cihazda kullanılamıyor.';
 }
}
export function audioControl(text){
 if(!text)return '';
 if(typeof window==='undefined'||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return '<small class="muted">Bu tarayıcı seslendirmeyi desteklemiyor.</small>';
 document.addEventListener('click',handleClick);
 window.addEventListener('pagehide',stop);
 return '<button type="button" class="wave-button" data-pronounce="'+escape(text.replace(/_{2,}|\.{3,}/g,' … '))+'" title="Dinle" aria-label="Dinle" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4"/></svg></button><small role="status"></small>';
}
