import assert from 'node:assert/strict';
import {Window} from 'happy-dom';
import {mountTurnHud,pickerMarkup} from '../frontend/src/games/duel-hud.js';
import {fleetTray,placementBoard,bindShipDrag} from '../frontend/src/games/fleet-layout.js';
const w=new Window({width:360,height:640});
Object.assign(globalThis,{window:w,document:w.document});
const host=document.body;
const seat=id=>'<div id="'+id+'"><span class="turn-ring"><span class="reaction-bubble" hidden></span></span><span class="turn-caption"></span></div>';
host.innerHTML=seat('whoMe')+seat('whoOpp')+pickerMarkup+'<h2 data-actual-question>garden</h2><div id="enemyBoard"></div>';
const now=Date.now();
const state={mode:'battle',status:'active',phase:'question',round:0,me:1,turn:1,names:['A','B'],startsAt:new Date(now-5000).toISOString(),deadline:new Date(now+5000).toISOString(),ready:[true,true],lives:[3,3]};
const q=host.querySelector('h2');
q.getBoundingClientRect=()=>({height:64,top:800});
let scrolls=0;q.scrollIntoView=()=>scrolls++;
const hud=mountTurnHud(),select=q=>host.querySelector(q);
hud.update(host,state,now);
assert.equal(select('#whoMe .turn-ring').style.getPropertyValue('--remaining'),'180deg');
assert.equal(select('#whoOpp .turn-ring').style.getPropertyValue('--remaining'),'0deg');
assert.equal(select('#whoMe .turn-caption').textContent,'Sıra sende');assert.equal(scrolls,1);
hud.update(host,state,now+2500);assert.equal(scrolls,1);
assert.equal(select('#whoMe .turn-ring').style.getPropertyValue('--remaining'),'90deg');
hud.update(host,{...state,turn:2},now);assert.equal(select('#whoOpp .turn-caption').textContent,'Rakibin sırası');
hud.update(host,state,now);assert.equal(scrolls,2);
const shot=select('#enemyBoard');shot.getBoundingClientRect=q.getBoundingClientRect;shot.scrollIntoView=()=>scrolls++;
hud.update(host,{...state,phase:'shoot',answer:{ok:true}},now);assert.equal(scrolls,3);
let sent;hud.bind(host,async(...args)=>{sent=args;return state});
select('[data-show-emotes]').click();assert.equal(select('[data-emotes]').hidden,false);
await select('[data-emote="flag"]').onclick();assert.deepEqual(sent,['emote',-1,'flag']);
const played=[];
globalThis.Audio=class {
 constructor(url){this.url=url}
 cloneNode(){return new Audio(this.url)}
 async play(){played.push(this.url)}
 pause(){}
};
for(const [kind,pose,sound] of [['clap','thumbs','rex-yes'],['laugh','laugh','penguen-kahkaha'],['cry','cry','kaptan-aglama'],['growl','growl','tavuk-kizma'],['flag','sleep','baykus-uyku']]){
 assert.ok(select('[data-emote="'+kind+'"] .rex-'+pose));
 for(const seat of [0,1]){
  const reactions=[null,null];
  reactions[seat]={kind,at:new Date(now).toISOString(),id:kind+seat};
  const before=played.length;
  hud.update(host,{...state,reactions},now);
  const bubble=select((seat?'#whoOpp':'#whoMe')+' .reaction-bubble');
  const art=bubble.querySelector('.rex-'+pose);
  assert.ok(art);assert.equal(bubble.hidden,false);
  assert.equal(played.at(-1),'./assets/sounds/'+sound+'.mp3');
  hud.update(host,{...state,reactions},now+900);
  assert.equal(bubble.firstElementChild,art);assert.equal(played.length,before+1);
  hud.update(host,{...state,reactions},now+1750);assert.equal(bubble.hidden,true);
 }
}
const fleet=[3,2,1].map(length=>({length,cells:[],direction:0}));
host.innerHTML=fleetTray(fleet,0,'data-ship')+placementBoard(fleet,0,'data-cell');
const tray=select('[data-drag-ship="1"]'),cell=select('[data-cell="10"]');
let drop;document.elementFromPoint=()=>cell;bindShipDrag(host,fleet,'data-cell',(...args)=>drop=args);
const pointer={button:0,pointerId:1,clientX:10,clientY:11};
tray.onpointerdown(pointer);tray.onpointermove({...pointer,clientY:96});assert.ok(select('.ship-ghost'));
tray.onpointerup({...pointer,clientY:96});assert.deepEqual(drop,[1,10]);assert.equal(select('.ship-ghost'),null);
await w.happyDOM.abort();
console.log('PASS local turn, opponent turn, shot phase, offscreen scrolling, decreasing ring, bidirectional reactions and ship drag.');
