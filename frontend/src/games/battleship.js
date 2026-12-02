import {battleCell,fleetPieces,ownBoardCells,primeShotAudio,shotImpact} from './battle-shots.js';
import { $, escape, shuffle } from '../core/utils.js';
import { session, timer, setTimer, user, page, current } from '../core/state.js';
import { record, begin, opts, finish, topStudy, exitBind, answerMarkup, bindAnswer, equal } from '../features/session.js';
import { toast } from '../ui/feedback.js';

import { shipCells as cells, canPlace, randomLayout, rotateShip, placementBoard, fleetTray, bindShipDrag, returnShip, shipsFromCells } from './fleet-layout.js';
import { botProfile, answerChance, chooseShot } from './bot-skill.js';
import { turnTimer, timerMarkup } from './turn-timer.js';

function placement() {
 const s = session;
 s.fleet ||= [3, 2, 1].map(length => ({length, direction: 0, cells: []}));
 s.selectedShip ??= 0;
 const selected = s.fleet[s.selectedShip];
 const ready = s.fleet.every(ship => ship.cells.length);
 $('view').innerHTML = topStudy('Filonu yerleştir') + `<div class="card">
 <p>Bot seviyesi: <strong>${botProfile(s.difficulty).label}</strong></p>
 <p>Gemiyi tahtaya sürükle veya seçip boş kareye dokun. Taşımak için gemiyi tuttuğun kareden sürükle. Geri almak için üstteki gemiye dokun veya gemiyi tepsiye sürükle.</p>
 ${fleetTray(s.fleet,s.selectedShip,'data-select-ship')}
 <p id="fleetHint" role="status">Seçili: ${selected.length} hücrelik gemi. Geminin üzerindeki ↻ ile 90° döndür.</p>
 ${placementBoard(s.fleet,s.selectedShip,'data-place')}
 <div class="actions section"><button id="randomFleet">Rastgele yerleştir</button><button id="resetFleet" class="fleet-reset">↺ Filoyu sıfırla</button><button class="primary" id="startBattle" ${ready ? '' : 'disabled'}>Savaşa başla</button></div></div>`;
 exitBind();
 $('view').querySelectorAll('[data-rotate-ship],[data-hull-rotate]').forEach(b=>b.onclick=()=>{
   s.selectedShip=Number(b.dataset.rotateShip??b.dataset.hullRotate);
   const ok=rotateShip(s.fleet,s.selectedShip);placement();
   if(!ok)$('fleetHint').textContent='Döndürmek için yer yok. Gemiyi boş bir alana taşı.';
 });
 bindShipDrag($('view'),s.fleet,'data-place',(index,start)=>{
  const ship=s.fleet[index],group=cells(start,ship.length,ship.direction);
  if(!canPlace(s.fleet,index,group)){toast('Gemi buraya sığmıyor.');return}
  ship.cells=group;s.selectedShip=index;placement();
 },index=>{s.selectedShip=index;returnShip(s.fleet,index);placement();});
 $('randomFleet').onclick=()=>{s.fleet=randomLayout();placement()};
 $('view').querySelectorAll('[data-place]').forEach(b => b.onclick = () => {
   const start = +b.dataset.place, owner = s.fleet.findIndex(ship => ship.cells.includes(start));
   if (owner >= 0) {s.selectedShip = owner; placement(); return}
   const group = cells(start, selected.length, selected.direction);
   if (!canPlace(s.fleet, s.selectedShip, group)) {toast('Gemi bu alana sığmıyor veya başka gemiyle çakışıyor.'); return}
   selected.cells = group;
   placement();
 });
 $('resetFleet').onclick = () => {s.fleet = null; s.selectedShip = 0; placement()};
 $('startBattle').onclick = () => {
   if (!s.fleet.every(ship => ship.cells.length)) return;
   primeShotAudio();
   s.mine = s.fleet.flatMap(ship => ship.cells); s.enemyFleet = randomLayout(); s.enemy = s.enemyFleet.flatMap(ship=>ship.cells);
   s.wreckSeed = Math.random().toString(36).slice(2);
   s.placed = true; battle();
 };
}

export function battle(){clearInterval(timer);let s=session;if(!s.placed){placement();return}let won=s.enemy.every(i=>s.shots.includes(i)),lost=s.mine.every(i=>s.botShots.includes(i));if(won||lost){$('view').innerHTML=topStudy(won?'Zafer!':'Bot kazandı.')+'<div class="hero"><h2>'+s.score+' doğru cevap</h2><button id="again" class="primary">Yeni maç</button></div>';exitBind();$('again').onclick=()=>begin('battle',current(),s.difficulty,false,s.settings);return}let x=s.pool[s.i%s.pool.length];function boardKey(enemy){return s.wreckSeed+'/'+(enemy?'bot':'player')}
function board(fleet,shots,enemy){
 const pieces=fleetPieces(fleet),own=enemy?null:ownBoardCells(fleet,shots,boardKey(false));
 const buttons=Array.from({length:25},(_,cell)=>{
  const fired=shots.includes(cell),part=pieces[cell],hit=fired&&!!part;
  const disabled=!enemy||s.phase!=='shoot'||fired;
  return '<button '+(enemy?'data-shot':'data-incoming')+'="'+cell+'" aria-label="Satır '+(1+Math.floor(cell/5))+', sütun '+(1+cell%5)+'" '+(disabled?'disabled':'')+' class="'+(hit?'battle-hit':fired?'miss':part&&!enemy?'ship':'')+'">'+(enemy?battleCell(hit?part:null,fired,hit,boardKey(true),cell):own[cell])+'</button>';
 });
 return '<div class="board">'+buttons.join('')+'</div>';
}
$('view').innerHTML=topStudy('Amiral Battı')+'<div class="boards"><div><h3>Senin filon</h3>'+board(s.fleet,s.botShots,false)+'</div><div><h3>Bot filosu</h3><small>'+botProfile(s.difficulty).label+'</small>'+board(s.enemyFleet||shipsFromCells(s.enemy),s.shots,true)+'</div></div><div class="card section"><p data-battle-prompt class="muted">'+escape(s.message||'Kelimeyi bil, atış hakkı kazan.')+'</p>'+(s.phase==='reveal'?'':timerMarkup())+(s.phase==='shoot'?'<h2>Bir hedef seç!</h2>':s.phase==='reveal'?'<h2>'+escape(x.front)+'</h2><p class="feedback bad answer-reveal" role="status">✕ Doğru cevap: '+escape(x.back)+'</p><p class="muted">Sıra rakibe geçiyor…</p>':'<h2 data-actual-question>'+escape(x.front)+'</h2>'+answerMarkup(x))+'</div>';exitBind();function afterShot(target,part,proceed){
  s.phase='impact';
  $('view').querySelectorAll('[data-shot]').forEach(button=>button.disabled=true);
  target.className=part?'battle-hit':'miss';
  if(target.hasAttribute('data-incoming')&&part){
   const own=ownBoardCells(s.fleet,s.botShots,boardKey(false));
   $('view').querySelectorAll('[data-incoming]').forEach(button=>button.innerHTML=own[+button.dataset.incoming]);
  }else target.innerHTML=battleCell(part,true,!!part,boardKey(true),target.dataset.shot);
  shotImpact(target,!!part);
  setTimeout(()=>{if(session===s&&page==='play'&&s.phase==='impact')proceed()},650);
 }
 function nextQuestion(){s.i++;s.phase='question';battle()}
 function botTurn(){
  if(s.enemy.every(i=>s.shots.includes(i))){battle();return}
  const botItem=s.pool[(s.i+1)%s.pool.length];
  if(Math.random()>=answerChance(botProfile(s.difficulty),botItem)){
   s.message='Bot soruyu bilemedi. Atış hakkı kazanamadı.';nextQuestion();return;
  }
  const hits=s.botShots.filter(i=>s.mine.includes(i)),cell=chooseShot(s.botShots,hits,s.difficulty);
  s.botShots.push(cell);
  const part=fleetPieces(s.fleet)[cell];
  s.message=part?'Bot soruyu bildi ve isabet etti!':'Bot soruyu bildi ama atışı ıskaladı.';
  afterShot($('view').querySelector('[data-incoming="'+cell+'"]'),part,nextQuestion);
 }
 function fire(cell){
  if(s.phase!=='shoot'||s.shots.includes(cell))return;
  clearInterval(timer);s.shots.push(cell);
  const part=fleetPieces(s.enemyFleet||shipsFromCells(s.enemy))[cell];
  afterShot($('view').querySelector('[data-shot="'+cell+'"]'),part,botTurn);
 }
if(s.phase==='shoot'){$('view').querySelectorAll('[data-shot]').forEach(b=>b.onclick=()=>fire(+b.dataset.shot));turnTimer(s,10,()=>{if(session!==s)return;const free=Array.from({length:25},(_,i)=>i).filter(i=>!s.shots.includes(i));toast('Süre doldu, rastgele bir yere atış yapıldı.');fire(shuffle(free)[0])})}
else if(s.phase==='reveal'){clearInterval(timer);setTimeout(()=>{if(session===s&&page==='play'&&s.phase==='reveal')botTurn()},3800)}
else{bindAnswer(x,v=>{clearInterval(timer);let ok=equal(v,x.back);record(x,ok);if(ok){s.score++;s.phase='shoot';s.message='Doğru! 10 saniyen var, hedefini seç.';battle()}else{s.phase='reveal';s.message='Yanlış cevap, atış hakkı yok.';battle()}});turnTimer(s,10,()=>{if(session!==s)return;record(x,false);s.phase='reveal';s.message='Süre doldu, atış hakkı yok.';battle()})}
}
