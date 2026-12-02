import {hullAt} from './fleet-layout.js';
import {motion,soundEnabled} from '../features/settings.js';

export function fleetPieces(fleet){
 const pieces={};
 for(const ship of fleet){
  ship.cells.forEach((cell,index)=>{pieces[cell]=[ship.length,index,ship.direction]});
 }
 return pieces;
}

// A healthy ship uses the same continuous image and pivot as the placement board.
export function ownBoardCells(ships,shots){
 const pieces=fleetPieces(ships);
 const healthy=ships.filter(ship=>!ship.cells.some(cell=>shots.includes(cell)));
 return Array.from({length:25},(_,cell)=>{
  if(healthy.some(ship=>ship.cells.includes(cell)))return hullAt(healthy,cell);
  const part=pieces[cell],fired=shots.includes(cell);
  return battleCell(part,fired,fired&&!!part);
 });
}

function tile([size,index,direction],damaged){
 // Each clipped layer uses a real image resolved relative to the page, as in the tray.
 const src='./assets/fleet/ship-'+size+'.png';
 const image='<img draggable="false" alt="" src="'+src+'" style="width:'+(100*size)+'%;left:'+(-100*index)+'%;object-fit:'+(size===1?'contain':'fill')+'">';
 const layers=damaged?'<i class="timber timber-a">'+image+'</i><i class="timber timber-b">'+image+'</i><i class="timber timber-c">'+image+'</i>':image;
 return '<span class="deck-tile'+(damaged?' wreck':'')+'" aria-hidden="true" style="transform:rotate('+direction*90+'deg)">'+layers+'</span>';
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
 if(!button||motion==='off')return;
 if(!hit){
  const splash=document.createElement('span');
  splash.className='battle-splash'+(motion==='reduced'?' quiet':'');
  splash.setAttribute('aria-hidden','true');
  splash.innerHTML=motion==='full'?'<b></b><i></i><i></i><i></i>':'<i></i>';
  button.append(splash);setTimeout(()=>splash.remove(),650);return;
 }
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
