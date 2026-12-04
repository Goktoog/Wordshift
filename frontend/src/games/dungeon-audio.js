import {soundEnabled} from '../features/settings.js';

let context;
const clips=new Map();
const attacks=['steel','magic','rivet','bow','sun','magic'];
const rememberMusic='wordshift-dungeon-music';

function load(name){
 if(!clips.has(name)){
  const path=name==='blast'?'./assets/sounds/hit.mp3':'./assets/dungeon/audio/'+name+'.mp3';
  const clip=fetch(path).then(r=>{
   if(!r.ok)throw Error('Audio '+name);
   return r.arrayBuffer();
  }).then(bytes=>context.decodeAudioData(bytes)).catch(()=>{clips.delete(name);return null});
  clips.set(name,clip);
 }
 return clips.get(name);
}

export function dungeonAudio(host){
 let stopped=false,music=null,loading=false,wantsMusic=localStorage.getItem(rememberMusic)!=='off';
 const sources=new Set();
 const audible=()=>!stopped&&host.isConnected&&!document.hidden&&soundEnabled&&context?.state==='running';
 function source(buffer,volume,loop=false,delay=0){
  const node=context.createBufferSource(),gain=context.createGain();
  node.buffer=buffer;node.loop=loop;gain.gain.value=volume;
  node.connect(gain);gain.connect(context.destination);sources.add(node);
  node.onended=()=>{sources.delete(node);node.disconnect();gain.disconnect()};
  node.start(context.currentTime+delay);return node;
 }
 async function sync(){
  if(!audible()||!wantsMusic){if(music){music.stop();music=null}return}
  if(music||loading)return;
  loading=true;
  try{const b=await load('crypt');if(b&&audible()&&wantsMusic&&!music)music=source(b,.23,true)}finally{loading=false}
 }
 function unlock(){
  if(!soundEnabled||stopped)return;
  const AudioCtx=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtx)return;
  try{context||=new AudioCtx();context.resume().then(sync).catch(()=>{})}catch{}
 }
 async function cue(name,delay=0){
  if(!audible())return;
  const b=await load(name);if(b&&audible())source(b,name==='death'?.62:.46,false,delay);
 }
 const musicButton=host.querySelector('.dg-music');
 function label(){musicButton.setAttribute('aria-pressed',String(wantsMusic));musicButton.textContent='♫ Müzik '+(wantsMusic?'açık':'kapalı')}
 label();musicButton.onclick=()=>{
  wantsMusic=!wantsMusic;localStorage.setItem(rememberMusic,wantsMusic?'on':'off');label();unlock();void sync();
 };
 host.addEventListener('pointerdown',unlock,true);host.addEventListener('keydown',unlock,true);
 document.addEventListener('visibilitychange',sync);void sync();
 return {sync,cue,impact(d){
  const r=d.last;
  if(r.success){
   const actor=d.units[r.actor];const name=attacks[actor.job]||'steel';void cue(name,.10);
   if(r.turret)void cue('turret',.46);
   if(r.launched)void cue('blast',.62);
   return;
  }
  void cue('fizzle');
 },stop(){
  stopped=true;host.removeEventListener('pointerdown',unlock,true);host.removeEventListener('keydown',unlock,true);
  document.removeEventListener('visibilitychange',sync);for(const n of sources)n.stop();music=null;
 }};
}
