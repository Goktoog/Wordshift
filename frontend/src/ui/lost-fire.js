import {motion,soundEnabled} from '../features/settings.js';

const stage=new URL('../../assets/rewind/camp-at-dusk.svg',import.meta.url).href;
const wind=new URL('../../assets/rewind/camp-wind.wav',import.meta.url).href;
export function showLostFire(count){
 const dlg=document.createElement('dialog');
 dlg.className='camp-party lost-camp';dlg.setAttribute('aria-labelledby','lost-camp-title');
 dlg.innerHTML='<div class="loss-stage" aria-hidden="true"><img class="loss-landscape" alt=""><img class="loss-profile" alt=""><div class="loss-glow"></div><div class="loss-flame">🔥</div><div class="loss-gusts"><i></i><i></i><i></i></div><img class="loss-face" alt=""></div><h2 id="lost-camp-title">Üzgünüm, serini kaybettin.</h2><p>'+count+' günlük serin sona erdi. Bugünkü görevinle ateşi yeniden yakabilirsin.</p><div class="actions"><button data-replay>Sahneyi tekrar izle</button><button class="primary" data-close>Devam et</button></div>';
 dlg.querySelector('.loss-landscape').src=stage;
 dlg.querySelector('.loss-profile').src=new URL('../../assets/rewind/profile.svg',import.meta.url).href;
 dlg.querySelector('.loss-face').src=new URL('../../assets/rewind/sad-face.svg',import.meta.url).href;
 document.body.append(dlg);dlg.showModal();
 let audio;
 function stop(){if(audio){audio.pause();audio=null}}
 function play(){
  stop();dlg.classList.remove('playing');void dlg.offsetWidth;
  const animate=motion!=='off'&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  dlg.classList.toggle('still',!animate);dlg.classList.add('playing');
  if(soundEnabled){try{audio=new Audio(wind);audio.volume=.56;void audio.play().catch(()=>{})}catch{}}
 }
 dlg.querySelector('[data-close]').onclick=()=>dlg.close();dlg.querySelector('[data-replay]').onclick=play;
 dlg.addEventListener('close',()=>{stop();dlg.remove()},{once:true});play();
}
