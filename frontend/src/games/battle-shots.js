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
export function ownBoardCells(ships,shots,boardKey){
 const pieces=fleetPieces(ships);
 const healthy=ships.filter(ship=>!ship.cells.some(cell=>shots.includes(cell)));
 return Array.from({length:25},(_,cell)=>{
  if(healthy.some(ship=>ship.cells.includes(cell)))return hullAt(healthy,cell);
  const part=pieces[cell],fired=shots.includes(cell);
  return battleCell(part,fired,fired&&!!part,boardKey,cell);
 });
}

// A cell's cracks stay in place across turns, reconnects and both players' views.
function wreckRandom(key){
 let state=2166136261;
 for(const char of key)state=Math.imul(state^char.charCodeAt(0),16777619);
 return ()=>{
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  return state/4294967296;
 };
}

function sectionImage([size,index]){
 const fit=size===1?'contain':'fill';
 return `<img draggable="false" alt="" src="./assets/fleet/ship-${size}.png" style="width:${100*size}%;left:${-100*index}%;object-fit:${fit}">`;
}

function wreck(part,boardKey,cell){
 const random=wreckRandom(boardKey+'/'+cell);
 const count=2+Math.floor(random()*3);
 const across=random()<0.5;
 const point=(along,cross)=>across?`${along}% ${cross}%`:`${cross}% ${along}%`;
 const edge=at=>[point(0,at),point(100,at)];
 const cuts=[edge(0)];
 const width=100/count;
 for(let i=1;i<count;i++){
  const center=i*width;
  const tilt=(random()-.5)*width*.7;
  cuts.push([0,23,39,49,57,78,100].map(along=>{
   const tooth=(random()-.5)*width*.34;
   return point(along,Math.round(center+tilt*(along/50-1)+tooth));
  }));
 }
 cuts.push(edge(100));

 // Older rooms report hits without the ship section. Use fleet artwork only on confirmed hits.
 if(!part){
  const sample=wreckRandom('hull/'+boardKey+'/'+cell);
  const size=1+Math.floor(sample()*3);
  part=[size,Math.floor(sample()*size),Math.floor(sample()*4)];
 }
 const image=sectionImage(part);
 const fragments=[];
 for(let i=0;i<count;i++){
  const polygon=[...cuts[i],...cuts[i+1].slice().reverse()].join(',');
  const outward=Math.round(12*((i+.5)/count-.5));
  const drift=Math.round((random()-.5)*9);
  const angle=Math.round((random()-.5)*22);
  const origin=point(50,Math.round((i+.5)*width));
  const move=across?`${drift}%,${outward}%`:`${outward}%,${drift}%`;
  fragments.push(`<i class="timber" style="clip-path:polygon(${polygon});transform-origin:${origin};transform:translate(${move}) rotate(${angle}deg) scale(.78)">${image}</i>`);
 }
 return `<span class="deck-tile wreck" role="img" aria-label="Parçalanmış gemi" style="transform:rotate(${part[2]*90}deg)">${fragments.join('')}</span>`;
}

export function battleCell(part,fired,hit,boardKey,cell){
 if(hit)return wreck(part,boardKey,cell);
 if(fired)return '·';
 if(!part)return '';
 return `<span class="deck-tile" aria-hidden="true" style="transform:rotate(${part[2]*90}deg)">${sectionImage(part)}</span>`;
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
