import {motion,soundEnabled} from '../features/settings.js';

export function fleetPieces(fleet){
 const pieces={};
 for(const ship of fleet){
  ship.cells.forEach((cell,index)=>{pieces[cell]=[ship.length,index,ship.direction]});
 }
 return pieces;
}

// Use the same cell-sized crop for the intact deck and the two splintered halves.
function tile(part,damaged){
 const [size,index,direction]=part;
 const horizontal=size===1?50:100*index/(size-1);
 return '<span aria-hidden="true" class="deck-tile'+(damaged?' wreck':'')+'" style="--rotation:'+direction*90+'deg;--deck:url(./assets/fleet/ship-'+size+'.png);--crop:'+(size===1?'contain':size*100+'% 100%')+';--slice:'+horizontal+'%"></span>';
}
export function battleCell(part,fired,hit){
 if(hit)return part?tile(part,true):'<span aria-label="İsabet">İsabet</span>';
 if(fired)return '·';
 return part?tile(part,false):'';
}

// Unlock on Ready or on a target tap so a later server reply can play on mobile.
let audioContext;
const buffers=new Map();
export function primeShotAudio(){
 const AudioEngine=window.AudioContext||window.webkitAudioContext;
 if(!soundEnabled||!AudioEngine)return;
 try{
  audioContext||=new AudioEngine();
  if(audioContext.state==='suspended')void audioContext.resume().catch(()=>{});
  for(const name of ['hit','miss']){
   if(buffers.has(name))continue;
   buffers.set(name,null);
   fetch('./assets/sounds/'+name+'.mp3').then(response=>{
    if(!response.ok)throw Error('Ses dosyası yüklenemedi.');
    return response.arrayBuffer();
   }).then(bytes=>audioContext.decodeAudioData(bytes)).then(buffer=>buffers.set(name,buffer)).catch(()=>buffers.delete(name));
  }
 }catch{}
}
export function shotImpact(button,hit){
 if(soundEnabled){
  try{
   const name=hit?'hit':'miss',buffer=buffers.get(name);
   if(buffer&&audioContext?.state==='running'){
    const source=audioContext.createBufferSource(),gain=audioContext.createGain();
    source.buffer=buffer;gain.gain.value=.48;source.connect(gain);gain.connect(audioContext.destination);source.start();
   }else{
    const clip=new Audio('./assets/sounds/'+name+'.mp3');
    clip.volume=.48;void clip.play().catch(()=>{});
   }
  }catch{}
 }
 if(!hit||!button||motion==='off')return;
 const burst=document.createElement('span');
 burst.className='battle-burst'+(motion==='reduced'?' quiet':'');burst.setAttribute('aria-hidden','true');
 if(motion==='full'){
  for(let i=0;i<8;i++){
   const spark=document.createElement('i');
   spark.style.setProperty('--angle',45*i+'deg');burst.append(spark);
  }
 }
 button.append(burst);
 setTimeout(()=>burst.remove(),650);
}
