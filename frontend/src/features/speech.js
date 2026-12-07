import {escape} from '../core/utils.js';

let active=null;
function reset(){
 if(!active)return;
 active.button.textContent='🔊 Dinle';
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
  button.textContent='■ Durdur';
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
 return '<button type="button" data-pronounce="'+escape(text)+'" aria-pressed="false">🔊 Dinle</button><small role="status"></small>';
}
