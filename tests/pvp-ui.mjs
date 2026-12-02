import {registerHooks} from 'node:module';
import {Window} from 'happy-dom';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {gameModes:modes}=await import('../frontend/src/games/catalog.js');
let activeMode='runner',reply,roomCalls=[],lobbyCalls=[],resume=null;
const poolReply={level:'B1',pools:modes.map((mode,i)=>({mode,waiting:i,compatible:i?1:0,samples:0,estimateSeconds:null})).reverse()};
globalThis.pvpMock={async lobby(action,options){lobbyCalls.push({action,options});if(action==='resume')return resume;activeMode=options.mode;return 'room-1'},async room(id,action,token,value,extra){roomCalls.push({id,action,token,value,extra});if(action==='leave')reply={...reply,status:'finished',reason:'Oyuncu ayrıldı.'};if(action==='answer'||action==='sentence')reply={...reply,answer:{ok:true},scores:[100,0],correct:'bahçe'};return {...reply,serverNow:new Date().toISOString()}},async pools(){return poolReply},async matchHistory(){return [{id:'r1',mode:'runner',me:1,players:['me','other'],names:['Ayşe','<b>Selen</b>'],scores:[200,100],lives:[3,0],correct_counts:[2,1],wrong_counts:[0,3],shots:[[],[]],hits:[[],[]],winner:1,reason:'Üç can tükendi.',started_at:'2026-11-21T10:00:00Z',ended_at:'2026-11-21T10:01:30Z',rounds:3,title:'YDS',level:'B1'}]}};
registerHooks({load(url,context,next){if(url.endsWith('/services/pvp.js'))return {format:'module',shortCircuit:true,source:`export const roomPlayers=async()=>[];export const gameWords=()=>[];export const lobby=(...args)=>globalThis.pvpMock.lobby(...args);export const room=(...args)=>globalThis.pvpMock.room(...args);export const pools=()=>globalThis.pvpMock.pools();export const matchHistory=(...args)=>globalThis.pvpMock.matchHistory(...args);`};if(url.endsWith('/services/cloud.js'))return {format:'module',shortCircuit:true,source:`export const queueCloud=()=>{};export const flushCloud=async()=>{};export const client=async()=>({rpc:async()=>({data:[],error:null})});export const SITE_URL='https://goktoog.github.io/Wordshift/';export const uploadImage=async()=>'';export const resetCloud=()=>{};export const loadCloud=async()=>{};`};return next(url,context)}});
const win=new Window({url:'http://localhost:3000',settings:{disableJavaScriptEvaluation:true,disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
Object.assign(globalThis,{window:win,document:win.document,history:win.history,localStorage:win.localStorage,FormData:win.FormData,confirm:()=>true});
document.write(readFileSync(new URL('../frontend/index.html',import.meta.url),'utf8').replace(/<script[^>]*>[\s\S]*?<\/script>/g,''));
const state=await import('../frontend/src/core/state.js'),{go,initNavigation}=await import('../frontend/src/core/router.js'),{openOnline}=await import('../frontend/src/games/online.js'),{mountMatchHistory}=await import('../frontend/src/games/pvp-panels.js');
const account={id:'me',name:'Ayşe',guest:false,level:'B1',city:'Ankara',xp:0,stats:{total:0,correct:0},sets:[],folders:[]};state.setUser(account);state.db.users.push(account);initNavigation();const $=id=>document.getElementById(id),settle=async()=>{for(let i=0;i<5;i++)await new Promise(r=>setTimeout(r,0))};
const base=(mode,status='active')=>({id:'room-1',code:'1234567890',mode,level:'B1',title:'Test',status,phase:'question',me:1,names:['Ayşe','Selen'],scores:[0,0],lives:[3,3],ready:[false,false],round:0,turn:1,total:8,startsAt:new Date(Date.now()-2000).toISOString(),deadline:new Date(Date.now()+10000).toISOString(),answer:null,opponentAnswered:false,question:{front:'garden',options:['bahçe','ev','yol','çiçek']},left:[{key:0,text:'garden'},{key:1,text:'house'}],right:[{key:0,text:'ev'},{key:1,text:'bahçe'}],completed:[],doneRight:[],fleet:[0,1,2,10,15,24],shots:[],incoming:[],hits:[],winner:null});
go('games');await settle();assert.equal(document.querySelectorAll('[data-action]').length,modes.length);assert.equal(document.querySelectorAll('[data-pool]').length,modes.length);assert.match($('gamePools').textContent,/4 kişi bekliyor/);assert.match($('gamePools').textContent,/yeterli eşleşme verisi yok/);assert.equal(document.querySelector('[data-action="match"]'),null);
assert.deepEqual([...document.querySelectorAll('[data-pool]')].map(b=>b.dataset.pool),modes);
$('onlineGamePick').value='tower';$('onlineLobby').click();await settle();assert.equal($('onlineMode').value,'tower');
go('starter','starter-a1');$('onlineGamePick').value='crossing';$('setOnline').click();await settle();assert.equal($('onlineMode').value,'crossing');
// Selection, signup gate, queue entry and a reconnecting active Runner.
openOnline(null,'meteor');await settle();assert.equal($('onlineMode').value,'meteor');reply=base('meteor','waiting');$('quickMatch').click();await settle();assert.equal(lobbyCalls.at(-1).options.mode,'meteor');assert.match($('pvpStage').textContent,/1234567890/);assert.equal(document.querySelectorAll('[data-pool]').length,modes.length);
reply=base('runner');resume='room-1';openOnline();await settle();assert.ok($('onlineHuman'));assert.ok(document.querySelector('.rival-runner'));assert.match($('myLives').textContent,/3 \/ 3/);await new Promise(r=>setTimeout(r,150));document.querySelector('[data-online-answer="0"]').click();await settle();assert.equal(roomCalls.at(-1).action,'answer');assert.equal($('myScore').textContent,'100');
// Blocks preserve separate English/Turkish columns.
reply=base('blocks');openOnline();await settle();assert.deepEqual([...document.querySelectorAll('.word-blocks h3')].map(x=>x.textContent),['İngilizce','Türkçe']);
// Fleet editing uses valid geometry; ready is disabled until all three ships are placed.
reply=base('battle','placing');openOnline();await settle();assert.equal($('fleetReady').disabled,true);document.querySelector('[data-fleet-cell="0"]').click();assert.equal(document.querySelector('[data-fleet-rotate]'),null);document.querySelector('[data-hull-rotate="0"]').click();assert.match(document.querySelector('.fleet-hull').style.transform,/90deg/);document.querySelector('[data-fleet-select="1"]').click();document.querySelector('[data-fleet-cell="3"]').click();document.querySelector('[data-fleet-select="2"]').click();document.querySelector('[data-fleet-cell="24"]').click();assert.equal($('fleetReady').disabled,false);
const cellAt=n=>document.querySelector('[data-fleet-cell="'+n+'"]');
const shipTray=i=>document.querySelector('[data-fleet-select="'+i+'"]');
function dragFleetCell(from,target){
 const source=cellAt(from),p={pointerId:7,button:0,clientX:35,clientY:40};
 source.onpointerdown(p);source.onpointermove({...p,clientY:55});
 document.elementFromPoint=()=>target;
 source.onpointerup({...p,clientY:55});
}
const occupied=i=>Array.from(document.querySelectorAll('[data-hull-ship="'+i+'"]'),b=>Number(b.dataset.fleetCell));
dragFleetCell(5,cellAt(11));assert.deepEqual(occupied(0),[6,11,16]);
dragFleetCell(11,cellAt(3));assert.deepEqual(occupied(0),[6,11,16]);
dragFleetCell(11,cellAt(9));assert.deepEqual(occupied(0),[6,11,16]); // would overlap the ship at 4
shipTray(1).click();assert.deepEqual(occupied(1),[]);assert.equal($('fleetReady').disabled,true);
cellAt(2).click();assert.deepEqual(occupied(1),[2,3]);assert.equal($('fleetReady').disabled,false);
dragFleetCell(24,shipTray(0));assert.deepEqual(occupied(2),[]);assert.deepEqual(occupied(0),[6,11,16]);assert.equal($('fleetReady').disabled,true);
cellAt(24).click();assert.ok(cellAt(24).querySelector('.single-hull'));assert.equal($('fleetReady').disabled,false);
$('randomFleet').click();assert.equal(document.querySelectorAll('.fleet-board .ship').length,6);
assert.equal(document.querySelectorAll('[data-hull-rotate]').length,3);
document.querySelector('[data-hull-rotate="2"]').click();assert.equal($('fleetReady').disabled,false);
// Sentence tokens can be selected and undone; final submission sends token indices.
reply=base('sentences');reply.question={front:'Ben bir öğrenciyim.',options:['am','I','a','student.']};openOnline(null,'sentences');await settle();await new Promise(r=>setTimeout(r,150));document.querySelector('[data-token="1"]').click();assert.equal(document.querySelectorAll('[data-undo]').length,1);document.querySelector('[data-undo="1"]').click();assert.equal(document.querySelectorAll('[data-undo]').length,0);for(const i of [1,0,2,3])document.querySelector(`[data-token="${i}"]`).click();document.querySelector('.sentence-submit').click();await settle();const sent=roomCalls.findLast(x=>x.action==='sentence');assert.deepEqual(sent.extra,[1,0,2,3]);
reply={...base('buzzer','placing'),avatars:[0,1]};openOnline(null,'buzzer');await settle();
assert.equal(document.querySelectorAll('[data-mascot] img').length,7);assert.equal($('bngBuzz'),null);
document.querySelector('[data-mascot="6"]').click();await settle();assert.equal(roomCalls.at(-1).action,'avatar');
reply={...base('buzzer'),avatars:[0,6]};openOnline(null,'buzzer');await settle();
assert.equal(document.querySelectorAll('.bng-head').length,2);
$('bngBuzz').click();await settle();assert.equal(roomCalls.at(-1).action,'buzz');
reply={...reply,phase:'claimed',turn:2};openOnline(null,'buzzer');await settle();
assert.equal(document.querySelector('[data-bng-choice]'),null);
reply={...reply,turn:1};openOnline(null,'buzzer');await settle();
document.querySelector('[data-bng-choice="0"]').click();await settle();assert.equal(roomCalls.at(-1).action,'answer');
// The three arcade modes mount their actual game controls, including reconnect state.
reply=base('tower');openOnline(null,'tower');await settle();
assert.equal(document.querySelectorAll('#towerAnswers [data-choice]').length,4);
document.querySelector('[data-choice="0"]').click();await settle();assert.equal(roomCalls.at(-1).action,'answer');
const shaft=document.querySelector('.race-tower'),floors=()=>[...shaft.querySelectorAll('.race-floor small')].map(el=>el.textContent);
assert.deepEqual(floors(),['1. kat','2. kat','3. kat','4. kat']);
const advanceUI=()=>new Promise(resolve=>setTimeout(resolve,600));
reply={...base('tower'),round:7,scores:[600,0],question:{front:'new prompt',options:['A','B']}};
await advanceUI();assert.equal(shaft,document.querySelector('.race-tower'));
assert.equal(document.querySelector('#pvpStage h3').textContent,'new prompt');
assert.deepEqual(floors(),['4. kat','5. kat','6. kat','7. kat']);
assert.equal(shaft.querySelector('[data-seat="1"]').hidden,true);
document.querySelector('[data-choice="1"]').click();await settle();
assert.equal(roomCalls.filter(c=>c.action==='answer').at(-1).token,7);
reply={...base('tower'),round:8,scores:[600,400]};await advanceUI();assert.equal(shaft.querySelector('[data-seat="1"]').hidden,false);
assert.deepEqual(floors(),['4. kat','5. kat','6. kat','7. kat']);
reply={...base('tower'),round:8,scores:[600,1200]};await advanceUI();assert.equal(shaft.querySelector('[data-seat="1"]').hidden,true);
assert.deepEqual(floors(),['4. kat','5. kat','6. kat','7. kat']);
reply={...base('detective'),mask:'______',letters:[],missed:0,extraLetters:[]};openOnline(null,'detective');await settle();
assert.equal($('detectiveWord').textContent,'______');document.querySelector('#detectiveKeys button').click();await settle();
assert.equal(roomCalls.at(-1).action,'letter');assert.equal(roomCalls.at(-1).extra,'a');
assert.equal(document.querySelector('.detective-game input'),null);
const startLetters=roomCalls.length;
for(const key of 'bc')document.body.dispatchEvent(new win.KeyboardEvent('keydown',{key,bubbles:true}));
await settle();
assert.deepEqual(roomCalls.slice(startLetters).filter(x=>x.action==='letter').map(x=>x.extra),['b','c']);
reply={...base('crossing'),lanes:[1,0],answer:{ok:true}};openOnline(null,'crossing');await settle();
assert.equal($('crossingGo').hidden,false);$('crossingGo').click();await settle();assert.equal(roomCalls.at(-1).action,'hop');
reply={...base('crossing','finished'),winner:2,lives:[0,1],scores:[300,0],reason:'Üç can tükendi.'};await advanceUI();
assert.equal($('crossingGo'),null);assert.equal($('pvpClock'),null);assert.match($('pvpStage').textContent,/Üç can tükendi/);
reply=base('runner','waiting');openOnline();await settle();
const beforeLeave=roomCalls.length;document.querySelector('.home-brand').click();await settle();assert.equal(state.page,'home');
assert.equal(roomCalls.slice(beforeLeave).filter(x=>x.action==='leave').length,1);
reply=base('runner');openOnline();await settle();
const beforePanel=roomCalls.length;document.querySelector('[data-page="settings"]').click();await settle();
assert.equal(state.page,'settings');assert.equal(roomCalls.slice(beforePanel).filter(x=>x.action==='leave').length,1);
// Private history safely renders details and links opponents through the existing people route.
go('home');$('view').innerHTML='<section id="historyTest"></section>';mountMatchHistory($('historyTest'));await settle();assert.match($('historyTest').textContent,/Kazandın/);assert.match($('historyTest').textContent,/200 : 100/);assert.equal($('historyTest').querySelector('b'),null);assert.match($('historyTest').textContent,/1 dk 30 sn/);
state.setUser({...account,guest:true});resume=null;openOnline();await settle();assert.equal($('onlineMode').options.length,modes.length);assert.ok($('quickMatch'));
clearInterval(state.timer);await win.happyDOM.abort();console.log('PASS PvP UI: eleven modes/pool counts and buzzer turns, honest ETA, lobby selection, Runner lives/answer, two-column blocks, fleet rotation/readiness, sentence ordering, safe detailed history, guest lobby.');
