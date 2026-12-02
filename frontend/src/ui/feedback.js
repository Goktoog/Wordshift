import { $ } from '../core/utils.js';

import { soundEnabled } from '../features/settings.js';

let toastTimer;
export function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2000)}
export function sound(ok){if(!soundEnabled)return;try{let ctx=new (window.AudioContext||window.webkitAudioContext)();let o=ctx.createOscillator(),g=ctx.createGain();o.type=ok?'sine':'triangle';o.frequency.setValueAtTime(ok?660:210,ctx.currentTime);o.frequency.exponentialRampToValueAtTime(ok?990:120,ctx.currentTime+.22);g.gain.setValueAtTime(.08,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.3);o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+.32);o.onended=()=>ctx.close()}catch{}}

// Shared audio context so short alerts also work when the tab is in the background.
let audio;
function context(){try{audio||=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')void audio.resume();return audio}catch{return null}}
function tone(freq,delay,length,volume=.1,type='sine'){
 if(!soundEnabled)return;
 const c=context();if(!c)return;
 const o=c.createOscillator(),g=c.createGain(),t=c.currentTime+delay;
 o.type=type;o.frequency.value=freq;
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+length);
 o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+length+.03);
}
// Short tick for the last three seconds of a timer.
export function bonkSound(){tone(220,0,.12,.12,'triangle');tone(530,.03,.30,.08,'sine');tone(780,.055,.18,.035,'sine')}
// Sohbet "pop" sesi (assets/sounds/pop.mp3). Arka arkaya çalmasın diye kısa bir bekleme süresi var.
let lastPop=0,popAudio;
export function popSound(){
 if(!soundEnabled)return;
 const now=Date.now();if(now-lastPop<900)return;lastPop=now;
 try{popAudio||=new Audio('./assets/sounds/pop.mp3');popAudio.currentTime=0;popAudio.volume=.7;void popAudio.play().catch(()=>{})}catch{}
}
export function beep(){tone(1040,0,.13,.09,'triangle')}
// "Dın dın dın": a match was found.
export function matchFoundSound(){[0,.24,.48].forEach(d=>tone(880,d,.17,.13,'sine'))}
let countdownId=null;
const playedSeconds=new Set();
// Call on every timer tick: plays one beep per whole second left (3, 2, 1) for the given timer id.
export function countdownBeep(id,secondsLeft){
 if(!(secondsLeft>=1&&secondsLeft<=3))return;
 if(id!==countdownId){countdownId=id;playedSeconds.clear()}
 if(playedSeconds.has(secondsLeft))return;
 playedSeconds.add(secondsLeft);beep();
}

export function inviteSound(){tone(587,0,.15,.07);tone(784,.16,.23,.08)}
export function declineSound(){tone(392,0,.14,.06);tone(294,.13,.2,.06)}

export function explosionSound(){if(!soundEnabled)return;try{const c=new(window.AudioContext||window.webkitAudioContext)(),o=c.createOscillator(),g=c.createGain();o.type='sawtooth';o.frequency.setValueAtTime(100,c.currentTime);o.frequency.exponentialRampToValueAtTime(25,c.currentTime+.18);g.gain.setValueAtTime(.035,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.2);o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+.22);o.onended=()=>c.close()}catch{}}

export function guessSound(hint){
 if(hint==='Doğru!'){sound(true);return}
 if(hint==='Tekrar dene.'){sound(false);return}
 tone(440,0,.14,.08);tone(554,.15,.17,.08);
}

export function turnSound(){tone(720,0,.12,.042);tone(1020,.10,.25,.035)}
export function flagSound(){tone(420,0,.10,.035);tone(420,.14,.10,.035);tone(320,.28,.14,.035)}

// Short offline substitutes when a remote voice recording cannot start in time.
export function reactionFallback(kind){
 if(!soundEnabled)return;
 const c=context();if(!c)return;
 if(kind==='clap'){
  const buffer=c.createBuffer(1,Math.ceil(c.sampleRate*.085),c.sampleRate);
  const wave=buffer.getChannelData(0);
  for(let i=0;i<wave.length;i++)wave[i]=(Math.random()*2-1)*Math.exp(-5*i/wave.length);
  for(const delay of [0,.14,.31,.47]){
   const source=c.createBufferSource(),gain=c.createGain();
   source.buffer=buffer;gain.gain.value=.10;source.connect(gain);gain.connect(c.destination);source.start(c.currentTime+delay);
  }
  return;
 }
 const syllables={laugh:[[0,.15,220,140],[.18,.14,246,150],[.36,.22,205,120]],cry:[[0,.38,340,540],[.38,.36,535,295]],growl:[[0,.58,86,52]]};
 for(const [delay,duration,from,to] of syllables[kind]||[]){
  const source=c.createOscillator(),filter=c.createBiquadFilter(),gain=c.createGain(),start=c.currentTime+delay;
  source.type='sawtooth';source.frequency.setValueAtTime(from,start);source.frequency.exponentialRampToValueAtTime(to,start+duration);
  filter.type='lowpass';filter.frequency.value=kind==='growl'?460:1250;
  gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.055,start+.035);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
  source.connect(filter);filter.connect(gain);gain.connect(c.destination);source.start(start);source.stop(start+duration);
 }
}
