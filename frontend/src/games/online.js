import {audioControl} from '../features/speech.js';
import {battleCell,fleetPieces,ownBoardCells,primeShotAudio,shotImpact} from './battle-shots.js';
import {mountDungeon} from './dungeon.js';
import {mountTurnHud,pickerMarkup} from './duel-hud.js';
import { mountInvitePicker } from '../features/room-invites.js';
import { mountRematch } from './rematch.js';
import { mountStudio } from './studio.js';
import { arcadeModes, mountArcade } from './online-arcade.js';
import { gameTitles, mountPools, poolLabel, poolForSet } from './pvp-panels.js';
import {duelGallows} from './gallows.js';
import { animals, bindMascots, avatarPicker, buzzerTable, pressBuzzer, buzzerAnswers, bindBuzzerAnswers } from './buzzer.js';
import {sentences as sentenceArchive} from '../data/sentences.js';
import { mountSentence } from './sentences.js';
import { $, escape } from '../core/utils.js';
import { user,page,setTimer,timer,save } from '../core/state.js';
import { go } from '../core/router.js';
import { starterSets } from '../features/starters.js';
import { lobby, room, gameWords, roomPlayers } from '../services/pvp.js';
import { avatar } from '../ui/components.js';
import { sound, bonkSound, matchFoundSound, countdownBeep } from '../ui/feedback.js';
import { mountMeteor } from './online-meteor.js';
import { shipCells, canPlace, rotateShip, randomLayout, placementBoard, fleetTray, bindShipDrag, returnShip, shipsFromCells } from './fleet-layout.js';
import { creditOnline, wrongWordsMarkup } from '../features/pvp-credit.js';
const titles=gameTitles;
// Browsers slow timers in background tabs; a worker keeps polling once a second so the match-found sound and countdown beeps still arrive.
function backgroundTick(callback){
 try{
  const url=URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),1000)'],{type:'text/javascript'})),worker=new Worker(url);
  worker.onmessage=()=>{if(document.hidden)callback()};
  return()=>{worker.terminate();URL.revokeObjectURL(url)};
 }catch{return()=>{}}
}
let closeRoom=null,leaveRoom=null,departure=null;
export function stopOnline(){closeRoom?.();closeRoom=null;leaveRoom=null;departure=null}
export function leaveOnline(){
 if(departure)return departure;
 const request=leaveRoom?.();
 if(!request)return null;
 const pending=request.finally(()=>{if(departure===pending)departure=null});
 departure=pending;return pending;
}
let selectionOwner=null,preferredSet=null,preferredMode='runner',preferredPool='';
const examSets={YDS:'starter-yds',YOKDIL:'starter-yokdil'};
export function openOnline(set=null,mode='runner',autoQuick=false,pool){selectionOwner=user;preferredSet=set;preferredMode=mode;if(pool!==undefined)preferredPool=pool;go('online',{autoQuick})}
export const getPool=()=>preferredPool;
export const setPool=value=>{preferredPool=value};
export function online(autoQuick=false){
 stopOnline();
 const v=$('view');v.innerHTML=`<div class="top"><div><p class="eyebrow">İKİ KİŞİLİK ÇEVRİMİÇİ</p><h1>Birlikte oyna.</h1></div><button id="onlineBack">Oyunlara dön</button></div><div id="onlineRoot"></div><section class="section" id="onlinePools"></section>`;
 $('onlineBack').onclick=()=>go('games');const root=$('onlineRoot'),account=user;
 const active=()=>page==='online'&&user===account&&$('onlineRoot')===root;
 if(selectionOwner!==user){selectionOwner=user;preferredSet=null;preferredPool='';preferredMode='runner'}
 if(preferredSet)preferredPool=poolForSet(preferredSet);
 const sets=[...user.sets,...starterSets],defaultSet=preferredSet||starterSets.find(s=>s.id==='starter-'+(user.level||'A1').toLowerCase())||starterSets[0];if(preferredSet&&!sets.some(s=>s.id===preferredSet.id))sets.unshift(preferredSet);
 root.innerHTML=`<div class="card"><div class="pvp-setup"><label>Oyun<select id="onlineMode">${Object.entries(titles).map(([id,title])=>`<option value="${id}" ${id===preferredMode?'selected':''}>${title}</option>`).join('')}</select></label><label>Çalışma seti<select id="onlineSet">${sets.map((s,i)=>`<option value="${i}" ${s.id===defaultSet?.id?'selected':''}>${escape(s.name)}</option>`).join('')}</select></label><label>Eşleşme havuzu<select id="onlinePool"><option value="">Seviyem · ${escape(user.level||'A1')}</option><option value="YDS">YDS</option><option value="YOKDIL">YÖKDİL</option></select></label></div><p>Hızlı eşleşme, seçtiğin havuzdaki oyuncuları aynı oyunda buluşturur: kendi seviyen (<strong>${escape(user.level||'A1')}</strong>), <strong>YDS</strong> veya <strong>YÖKDİL</strong>. YDS ve YÖKDİL havuzlarında kelimeler ilgili hazır setten gelir ve seviyeden bağımsız eşleşirsin. Oda koduyla farklı seviyelerdeki arkadaşlarınla da oynayabilirsin.</p><p class="muted">Çiz ve Bil ve Yasak Kelime’de oyuncular sırayla anlatır ve tahmin eder. Doğru tahmin +100, başarılı anlatım +50 puandır. İki oyuncu da oda sahibinin setinden aynı kelimeleri görür. Seçilen en fazla 20 kelime rakiple paylaşılır; Kelime Blokları 8 çift kullanır. Cümle Düellosu seviyene uygun hazır cümleler kullanır.</p><div class="actions"><button class="primary" id="quickMatch">Hızlı eşleş</button><button id="createRoom">Arkadaş için oda oluştur</button></div><form id="joinRoom" class="pvp-join"><label>Oda kodu<input id="roomCode" maxlength="10" minlength="10" autocomplete="off" required placeholder="10 karakterlik kod"></label><button>Odaya katıl</button></form><p class="muted">Kule ve Geçit üç canla başlar. Kule’de ilk elenen kaybeder. Geçit’te bir oyuncunun son canı bittiğinde rakibi kazanır. Herkes kendi hızında ilerler. Kelime Kulesi: doğru platform bir kat kazandırır. Kelime Geçidi: kelimeyi bil, trafik açıldığında şeridi geç. Kelime Dedektifi: her yanlış harfte bir parça çizilir. Yedi parçada oyun biter. Kafanı Kırarım: Maskot seçimi için 15 saniyen var. İkiniz de seçince üç canla başlarsınız. Düğmeye ilk basan aynı soruyu önce cevaplar, yanlışta sıra rakibe geçer. Runner ve Meteor Avı: 3 can, her cevap için 10 saniye. Amiral Battı: cevap ve atış için ayrı ayrı 10 saniye. Kelime Blokları: 60 saniye. Cümle Düellosu: süre, kelime sayısı ve cümlenin yapısına göre belirlenir. İlk doğru tamamlayan cümleyi alır, kimse tamamlayamazsa kimse puan almaz. Bağlantı 30 saniye kesilirse rakibin kazanır; iki taraf da koparsa maç berabere kapanır. Doğru cevapların XP kazandırır ve seviye ilerlemene sayılır; yanlış bildiklerin “Yanlış bildiklerim” listene eklenir.</p><p id="lobbyStatus" role="status">Devam eden maçın kontrol ediliyor…</p></div>`;
 $('onlineMode').value=preferredMode;$('onlineSet').value=String(Math.max(0,sets.indexOf(defaultSet)));
 let pending=false,changeMode=null,matchSet=defaultSet;
 mountPools($('onlinePools'),mode=>{if(changeMode){void changeMode(mode);return}$('onlineMode').value=mode;$('onlineMode').onchange();void enter('quick')},()=>$('onlinePool')?.value||'');
 const levelSet=()=>Math.max(0,sets.findIndex(s=>s.id==='starter-'+(user.level||'A1').toLowerCase()));
 let lastSet=poolForSet(sets[+$('onlineSet').value])?String(levelSet()):$('onlineSet').value;
 $('onlinePool').value=preferredPool;
 const syncPool=()=>{const sentence=$('onlineMode').value==='sentences',exam=examSets[$('onlinePool').value];$('onlinePool').disabled=sentence;if(exam&&!sentence){const at=sets.findIndex(s=>s.id===exam);if(at>=0)$('onlineSet').value=String(at)}$('onlineSet').disabled=sentence||!!exam&&!sentence};
 $('onlinePool').onchange=()=>{preferredPool=$('onlinePool').value;if(!examSets[preferredPool])$('onlineSet').value=lastSet;syncPool()};
 $('onlineSet').onchange=()=>{const guess=poolForSet(sets[+$('onlineSet').value]);if(guess){preferredPool=guess;$('onlinePool').value=guess;syncPool()}else lastSet=$('onlineSet').value};
 $('onlineMode').onchange=syncPool;syncPool();
 const buttons=()=>[...root.querySelectorAll('button,select,input')];
 let opening=null;
 const leaveOpening=()=>{
  if(!opening)return null;
  return opening.then(async id=>{
   if(!id||!active())return;
   if(leaveRoom!==leaveOpening)await leaveRoom?.();else await room(id,'leave');
  });
 };
 leaveRoom=leaveOpening;
 async function enter(action){if(pending||!active())return;pending=true;buttons().forEach(b=>b.disabled=true);const status=$('lobbyStatus');status.textContent=action==='resume'?'Devam eden maçın kontrol ediliyor…':'Odaya bağlanılıyor…';
  matchSet=sets[+$('onlineSet').value]||defaultSet;
  try{opening=lobby(action,{mode:$('onlineMode').value,set:sets[+$('onlineSet').value],code:$('roomCode').value,pool:$('onlineMode').value==='sentences'||!['quick','create'].includes(action)?'':$('onlinePool').value});const id=await opening;if(!active()){if(id&&action!=='resume')void room(id,'leave').catch(()=>{});return}if(id){await connect(id);return}status.textContent='Hazır. Bir oyun seç veya oda kodunu gir.'}
  catch(e){if(active())status.textContent=e.message}
  finally{opening=null;pending=false;if(active()&&$('lobbyStatus')){buttons().forEach(b=>b.disabled=false);$('onlineMode').onchange()}}
 }
 $('quickMatch').onclick=()=>void enter('quick');$('createRoom').onclick=()=>void enter('create');$('joinRoom').onsubmit=e=>{e.preventDefault();void enter('join')};void enter(autoQuick?'quick':'resume');
 async function connect(id){
  const hud=mountTurnHud();
  let state=null,players=null,playersLoading=false,announced=false,stopBackground=null,busy=false,mutating=false,inFlight=null,ownTick=null,offset=0,lastPoll=0,key='',scene=null,pick=null,feedbackKey='',opponentFeedbackKey='',fleet=[3,2,1].map(length=>({length,direction:0,cells:[]})),selected=0;
  let closed=false,finishAt=0;
  const cleanup=()=>{closed=true;clearInterval(ownTick);stopBackground?.();scene?.stop()};
  closeRoom=cleanup;
  clearInterval(timer);root.innerHTML='<p>Maç yükleniyor…</p>';
  leaveRoom=async function leaveThisRoom(){
   if(inFlight)await inFlight;
   if(closed){if(active()&&leaveRoom!==leaveThisRoom)await leaveRoom?.();return}
   const offer=state?.offer;
   if(state?.status==='finished'&&!offer)return;
   const action=state?.status==='finished'?(offer.by===state.me?'cancel_offer':'decline_offer'):'leave';
   const result=await room(id,action,state?.round||0,-1,offer?.id||null);
   if(result.nextRoom)await room(result.nextRoom,'leave');
  };
  const leaveMessage=()=>'Odadan ayrılmak istiyor musun? Başlamış maçta rakibin kazanır.';
  $('onlineBack').textContent='Odadan ayrıl';$('onlineBack').onclick=async()=>{if(state?.status!=='finished'&&!confirm(leaveMessage()))return;const left=await send('leave');if(left&&active())go('games')};
  const now=()=>Date.now()+offset;
  changeMode=async mode=>{if(state&&['active','placing'].includes(state.status)&&!confirm(leaveMessage()))return;const left=await send('leave');if(!left)return;preferredMode=mode;clearInterval(timer);online(true)};
  async function send(action='poll',value=-1,extra=null,token=state?.round||0){
   if(closed||!active())return null;
   if(busy){if(action==='poll')return null;await inFlight;return send(action,value,extra,token)}
   busy=true;mutating=action!=='poll';let release;inFlight=new Promise(resolve=>{release=resolve});const start=Date.now();
   try{
    const cursor=action==='poll'&&['draw','taboo'].includes(state?.mode)&&Array.isArray(state.log)?state.log.length:value;
    const next=await room(id,action,token,cursor,extra);
    if(next.logFrom!==undefined)next.log=(state?.log||[]).slice(0,next.logFrom).concat(next.logDelta||[]);if(!active()||closed)return null;
    if(next.nextRoom){cleanup();void connect(next.nextRoom);return next}offset=Date.parse(next.serverNow)+(Date.now()-start)/2-Date.now();const previous=state;state=next;if(!announced&&['placing','active'].includes(next.status)){announced=true;matchFoundSound()}creditState(next);
    const shots=next.mode==='battle'&&previous?.status==='active'?newShots(previous,next):[];
    if(next.status==='finished'&&shots.length){
     finishAt=Date.now()+650;
     setTimeout(()=>{if(!closed&&active()&&state.status==='finished'){finishAt=0;draw()}},660);
    }
    draw();
    for(const {board,cell,part,hit} of shots){
     const target=$(board)?.children[cell];
     if(target&&next.status==='finished'){
      target.disabled=true;target.className=hit?'battle-hit':'miss';
      if(hit&&board==='ownBoard'){
       const cells=ownBoardCells(ownFleet(next),next.incoming,boardKey(next));
       Array.from($(board).children).forEach((button,i)=>button.innerHTML=cells[i]);
      }else target.innerHTML=battleCell(part,true,hit,boardKey(next,board==='enemyBoard'),cell);
     }
     shotImpact(target,hit);
    }
    const status=root.querySelector('#connectionStatus');if(status)status.textContent='Bağlı · '+(Math.round((Date.now()-start)))+' ms';return next}
   catch(e){if(active()){let status=root.querySelector('#connectionStatus');if(!status){root.innerHTML='<p id="connectionStatus" role="status"></p><button id="retryRoom">Yeniden bağlan</button>';$('retryRoom').onclick=()=>void send()}status=root.querySelector('#connectionStatus');status.textContent='Bağlantı kurulamadı: '+e.message+' · Yeniden deneniyor.'}return null}
   finally{busy=false;mutating=false;release()}
  }
  function boardKey(s,enemy=false){
   return s.id+'/'+(enemy?3-s.me:s.me);
  }
  function ownFleet(s){
   const ships=shipsFromCells(s.fleet||[]);
   ships.forEach((ship,i)=>{
    const dir=s.ownHeadings?.[i];
    if(Number.isInteger(dir)){
     if(dir>=2)ship.cells.reverse();
     ship.direction=dir;
    }else if(ship.cells.length&&ship.cells.every(c=>fleet[i].cells.includes(c))){
     ships[i]=fleet[i];
    }
   });
   return ships;
  }
  function newShots(before,after){
   const events=[];
   for(const cell of after.shots||[])if(!before.shots?.includes(cell)){
    events.push({board:'enemyBoard',cell,hit:after.hits.includes(cell),part:after.wrecks?.[cell]});
   }
   for(const cell of after.incoming||[])if(!before.incoming?.includes(cell)){
    const part=fleetPieces(ownFleet(after))[cell];events.push({board:'ownBoard',cell,hit:!!part,part});
   }
   return events;
  }
  function creditState(s){
   if(s?.mode==='dungeon'&&s.dungeon?.reply?.seat===s.me){const r=s.dungeon.reply;creditOnline({room:s.id,round:r.serial,kind:'a',archiveId:r.archiveId,itemId:r.itemId,front:r.front,back:r.back,ok:r.ok});return}
   if(!s||!s.id||!s.question||!s.answer||s.answer.lost||s.status==='waiting')return;
   const mine=arcadeModes.includes(s.mode)||['runner','meteor','sentences','buzzer','draw','taboo'].includes(s.mode)||(s.mode==='battle'&&s.turn===s.me);
   if(s.mode==='buzzer'&&!s.answer.ok&&s.phase!=='feedback')return;
   if(mine)creditOnline({room:s.id,round:s.round,kind:'a',archiveId:s.question.archiveId,itemId:s.question.itemId,front:s.mode==='detective'?s.correct:s.question.front,back:s.mode==='detective'?s.question.front:s.correct||'',ok:!!s.answer.ok});
  }
  function frame(){if(closed||departure)return;if(!active()){clearInterval(ownTick);stopBackground?.();scene?.stop();return}if(Date.now()-lastPoll>=((['buzzer','draw','taboo','dungeon'].includes(state?.mode)||arcadeModes.includes(state?.mode))&&state.status==='active'?350:1000)){lastPoll=Date.now();void send()}update()}
  await send();if(!active()||closed)return;ownTick=setInterval(frame,100);setTimer(ownTick);stopBackground=backgroundTick(frame);
  // Profile card above each score: photo, name, level and XP (yours from your account, the opponent's from the server).
  function whoMarkup(seat,self){
   const name=state.names[seat-1]||'Rakip bekleniyor',info=seat===state.me?{avatar:user.avatar,level:user.level,xp:user.xp}:(players?.[seat-1]||null);
   const meta=info?.level?escape(info.level)+' · '+Number(info.xp||0)+' XP':'';
   return '<span class="pvp-who"><span class="turn-ring">'+avatar({avatar:info?.avatar||'',name:state.names[seat-1]||'?'})+'<span class="reaction-bubble" role="img" hidden></span></span><span class="pvp-who-text"><small class="turn-caption"></small><b>'+escape(name)+(self?' · Sen':'')+'</b>'+(meta?'<small class="pvp-who-meta">'+meta+'</small>':'')+'</span></span>';
  }
  function paintWho(){if($('whoMe'))$('whoMe').innerHTML=whoMarkup(state.me,true);if($('whoOpp'))$('whoOpp').innerHTML=whoMarkup(3-state.me,false)}
  function draw(){
   if(state.status==='finished'&&Date.now()<finishAt)return;
   const s=state;const newKey=s.status+':'+(s.mode==='dungeon'?'dungeon':s.mode==='tower'?'course':s.round)+':'+(['battle','buzzer'].includes(s.mode)?s.phase+':'+s.turn:'')+(s.mode==='buzzer'?':'+s.avatars.join(',')+':'+s.ready.join(','):'');
   if(newKey!==key||!$('pvpStage')){const previousKey=key;key=newKey;scene?.stop();scene=null;pick=null;
    root.innerHTML=`<div class="pvp-scoreboard"><div><span id="whoMe"></span>${s.names.length===2&&['active','placing'].includes(s.status)?pickerMarkup:''}<strong id="myScore">0</strong><small id="myLives"></small></div><span>VS</span><div><span id="whoOpp"></span><strong id="theirScore">0</strong><small id="theirLives"></small></div></div><p id="connectionStatus" role="status">Bağlanılıyor…</p><div id="pvpStage"></div>`;
    paintWho();hud.bind(root,send);
    if(s.names.length===2&&!players&&!playersLoading){playersLoading=true;roomPlayers(id).then(rows=>{players=rows.map(r=>({avatar:r.avatar,level:r.level,xp:r.xp}));paintWho()}).catch(()=>{players=[]}).finally(()=>{playersLoading=false})}
    const stage=$('pvpStage');
    if(s.status==='waiting'){
     stage.innerHTML=`<div class="hero"><h2>Rakip bekleniyor</h2><p>${titles[s.mode]} · ${escape(poolLabel(s.level))} · ${escape(s.title)}</p><p>Oda kodu</p><strong class="room-code">${escape(s.code)}</strong><button id="copyCode">Kodu kopyala</button><p class="muted">Kodu arkadaşına gönder; Oyunlar → Çevrimiçi PvP → Odaya katıl. Bekleme en fazla 10 dakika sürer. Hızlı eşleşmede aynı seviyede oyuncu gelmesi gerekir.</p></div>`;

     if(!user.guest){
      stage.insertAdjacentHTML('beforeend','<div class="card"><button class="primary" id="friendInvite" aria-expanded="false">Arkadaş davet et</button><div id="invitePicker" hidden></div></div>');
      $('friendInvite').onclick=()=>{const panel=$('invitePicker');panel.hidden=!panel.hidden;$('friendInvite').setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden&&!panel.childElementCount)mountInvitePicker(panel,s.id)};
     }
     $('copyCode').onclick=async()=>{const button=$('copyCode');try{await navigator.clipboard.writeText(s.code);if(button.isConnected)button.textContent='Kopyalandı'}catch{if(button.isConnected)button.textContent='Kodu seçip kopyala'}};
    }else if(s.status==='finished'){
     if(user.guest&&s.names.length===2){
      const matches=user.localMatches||=[];
      if(!matches.some(m=>m.id===s.id)){
       matches.unshift({id:s.id,mode:s.mode,winner:s.winner,me:s.me,scores:s.scores,opponent:s.names[2-s.me],date:s.serverNow});
       save();
      }
     }
     scene=mountRematch(stage,s,{send,words:mode=>gameWords(mode,matchSet),title:matchSet?.name||'Hazır set',history:()=>go('profile'),
      newMatch:async()=>{await send('leave');if(active()&&!closed)online()},wrongWords:wrongWordsMarkup(s.id),
      gallows:s.mode==='detective'&&s.names.length===2?'<div class="gallows-pair">'+duelGallows(s)+'</div>':''});
     $('onlineBack').textContent='Oyunlara dön';
    }else if(s.mode==='dungeon'){scene=mountDungeon(stage,send);scene.update({...s,now:now()})
    }else if(s.status==='placing'&&s.mode==='buzzer'){
     const me=s.me-1,other=1-me;
     stage.innerHTML=`<div class="card"><div class="top"><h2>Maskotunu seç</h2><span class="timer" id="pvpClock"></span></div>
      ${s.ready[me]?'<p>Maskotun: '+animals[s.avatars[me]]+'. Rakip bekleniyor…</p>':avatarPicker()}
      <p>Rakip: ${s.ready[other]?animals[s.avatars[other]]+' · hazır':'seçim yapıyor…'}</p></div>`;
     bindMascots(stage,i=>{if(!mutating)void send('avatar',i)});
    }else if(s.status==='placing')drawFleet();
    else if(s.mode==='buzzer'){
     const mine=s.turn===s.me, answering=s.phase==='claimed',feedback=s.phase==='feedback',hitBy=feedback&&s.event?.hit?s.event.by-1:-1;
     const note=feedback?(hitBy>=0?s.names[hitBy]+' doğru bildi. Bıng!':'Tur sona erdi.')+' Doğru cevap: '+(s.correct||''):
       answering?(mine?'Cevap sırası sende.':'Rakibin cevaplıyor…'):'Soruyu oku ve butona bas.';
     stage.innerHTML=buzzerTable({names:s.names,avatars:s.avatars,lives:s.lives,front:s.question.front,canBuzz:s.phase==='question',hitBy,clockId:'pvpClock'})+
       `<div class="bng-status"><p role="status">${escape(note)}</p></div>`+
       (answering&&mine?buzzerAnswers(s.question.options):'');
     if(answering&&previousKey.startsWith('active:'+s.round+':question:'))pressBuzzer(stage,s.turn-1);

     $('bngBuzz').onclick=()=>void send('buzz',-1,null,s.round);
     bindBuzzerAnswers(stage,async(choice,text)=>{
      const result=await send('answer',choice,text,s.round);
      if(result?.round===s.round&&result.answer?.ok===false)sound(false);
     });
     if(hitBy>=0&&feedbackKey!==s.round){feedbackKey=s.round;bonkSound()}
    }
    else if(s.mode==='blocks'){
     stage.innerHTML=`<div class="top"><h2>Kelime Blokları</h2><span class="timer" id="pvpClock"></span></div><p>Doğru eşleşme +100, yanlış eşleşme −15. Eşit puanda ilk tamamlayan kazanır.</p><p id="pairStatus" role="status"></p><div class="word-blocks">${['left','right'].map(side=>`<section><h3>${side==='left'?'İngilizce':'Türkçe'}</h3>${s[side].map(c=>`<button class="word-block" data-side="${side}" data-key="${c.key}">${escape(c.text)}</button>`).join('')}</section>`).join('')}</div>`;
     stage.querySelectorAll('[data-side]').forEach(b=>b.onclick=async()=>{if(mutating||now()<Date.parse(state.startsAt))return;const c={side:b.dataset.side,key:+b.dataset.key};if(!pick||pick.side===c.side){pick=c;update();return}const left=c.side==='left'?c.key:pick.key,right=c.side==='right'?c.key:pick.key;pick=null;const source=state.left.find(c=>c.key===left),pairFront=source?.text,pairBack=state.right.find(c=>c.key===right)?.text;const result=await send('pair',left,right);if(result?.answer&&pairFront)creditOnline({room:result.id,round:Date.parse(result.answer.at)||0,kind:'p',archiveId:source.archiveId,itemId:source.itemId,front:pairFront,back:result.answer.ok?pairBack:'',ok:!!result.answer.ok});if(result?.answer&&$('pairStatus')){sound(result.answer.ok);$('pairStatus').textContent=result.answer.ok?'✓ Eşleşti!':'✕ Tekrar dene'}update()});
    }else if(['draw','taboo'].includes(s.mode)){
     scene=mountStudio(stage,s,send);
    }else if(arcadeModes.includes(s.mode)){
     scene=mountArcade(stage,s,send,now);
    }else if(s.mode==='meteor'){
     stage.innerHTML='<div class="card" id="onlineMeteor"></div>';scene=mountMeteor($('onlineMeteor'),{prompt:s.question.front,options:s.question.options,startsAt:Date.parse(s.startsAt),deadline:Date.parse(s.deadline),now,onAnswer:async i=>{const result=await send('answer',i);if(!result)throw Error('Cevap gönderilemedi. Bağlantı yeniden kurulunca maç devam eder.');return {ok:!!result.answer?.ok,correct:result.correct}}});
    }else if(s.mode==='sentences'){
     stage.innerHTML=`<div class="card"><div class="top"><h2>Cümle Düellosu · ${s.round+1}/${s.total}</h2><span id="pvpClock" class="timer"></span></div><div class="spoken-line"><h3>${escape(s.question.front)}</h3>${audioControl(sentenceArchive.find(x=>x.id===s.question.itemId&&x.front===s.question.front)?.back)}</div><p class="muted">İlk doğru tamamlayan cümleyi alır ve sıradaki cümleye geçilir. Süre dolana kadar kimse tamamlayamazsa kimse puan almaz.</p><div id="onlineSentence"></div><p id="sentenceTry" role="status"></p><p id="answerStatus" role="status"></p></div>`;
     scene=mountSentence($('onlineSentence'),s.question.options,async order=>{const result=await send('sentence',-1,order);if(result){sound(!!result.answer?.ok);const el=$('sentenceTry');if(el)el.textContent=result.answer?'':'✕ Yanlış sıra. Düzeltip tekrar gönder.'}});
    }else if(s.mode==='runner'){
     stage.innerHTML=`<h2>Word Runner · Tur ${s.round+1}</h2><div class="game-screen runner-scene" id="onlineRunner"><div class="hud">Sen <span id="raceStatus"></span></div><div class="rival-label">Rakip</div><div class="runner human rival-runner"><i class="head"></i><i class="body"></i><i class="leg left"></i><i class="leg right"></i><i class="arm"></i></div><div class="ground"></div><div id="onlineHuman" class="runner human"><i class="head"></i><i class="body"></i><i class="leg left"></i><i class="leg right"></i><i class="arm"></i></div><div id="onlineObstacle" class="obstacle ${s.round%2?'high':''}"><span>${s.round%2?'↓':'↑'}</span></div><div id="runnerResult" class="run-feedback"></div></div><div class="card section" id="onlineQuestion"><div class="top"><h2>${s.round%2?'Eğilmek':'Zıplamak'} için cevapla</h2><span id="pvpClock" class="timer"></span></div>${questionMarkup(s)}</div>`;bindQuestion();
    }else if(s.mode==='battle'){
     stage.innerHTML=`<div class="top"><h2>Amiral Battı</h2><span class="timer" id="pvpClock"></span></div><p id="battleEvent" role="status"></p><div class="boards"><section><h3>Senin filon</h3><div class="board" id="ownBoard"></div></section><section><h3>Rakibin gizli filosu</h3><div class="board" id="enemyBoard"></div></section></div><div class="card section"><h2 data-battle-prompt>${s.turn===s.me?s.phase==='shoot'?'Doğru bildin. Bir kareye ateş et!':'Sıra sende':'Rakibin oynuyor…'}</h2>${s.turn===s.me&&s.phase==='question'?questionMarkup(s):''}</div>`;bindQuestion();
    }
   }
   update();
  }
  function questionMarkup(s){return `<h2 data-actual-question>${escape(s.question.front)}</h2><div class="choices">${s.question.options.map((o,i)=>`<button data-online-answer="${i}">${escape(o)}</button>`).join('')}</div><p id="answerStatus" role="status"></p>`}
  function bindQuestion(){root.querySelectorAll('[data-online-answer]').forEach(b=>b.onclick=async()=>{const before=state.round,asked=state.question;const result=await send('answer',+b.dataset.onlineAnswer);if(result){if(result.round===before)sound(!!result.answer?.ok);else if(result.mode==='battle'){sound(false);const known=/Doğrusu:\s*(.+)$/.exec(result.event?.text||'');if(asked)creditOnline({room:result.id,round:before,kind:'a',archiveId:asked.archiveId,itemId:asked.itemId,front:asked.front,back:known?known[1]:'',ok:false})}}})}
  function update(){
   if(!state||!active())return;const s=state,t=now(),start=Date.parse(s.startsAt),end=Date.parse(s.deadline),left=Math.max(0,Math.ceil((end-t)/1000));
   const board=root.querySelector('.pvp-scoreboard');if(board){board.hidden=s.status==='finished';board.classList.toggle('in-game',s.status==='active')}
   if($('myLives'))$('myLives').textContent=['runner','meteor','buzzer','crossing','tower'].includes(s.mode)?'♥ '+s.lives[s.me-1]+' / 3 can':'';if($('theirLives'))$('theirLives').textContent=['runner','meteor','buzzer','crossing','tower'].includes(s.mode)?'♥ '+s.lives[2-s.me]+' / 3 can':'';
   if($('myScore'))$('myScore').textContent=String(s.scores[s.me-1]);if($('theirScore'))$('theirScore').textContent=String(s.scores[2-s.me]);
   if(s.mode==='dungeon'&&['active','placing'].includes(s.status))scene?.update({...s,now:t});
   if(s.status==='finished')scene?.update(s);
   if(s.status==='active'&&['draw','taboo'].includes(s.mode))scene?.update(s);
   const clock=$('pvpClock');
   if(clock){
    clock.hidden=s.mode==='buzzer'&&s.phase==='feedback';
    clock.textContent=s.mode==='buzzer'?String(s.status!=='placing'&&t<start?Math.ceil((start-t)/1000):left):left+' sn';
    clock.classList.toggle('urgent-text',left<=3);
    if(!clock.hidden&&['active','placing'].includes(s.status)&&s.phase!=='feedback'&&t>=start)
     countdownBeep([s.id,s.status,s.round,s.phase,end].join(':'),left);
   }
   root.querySelectorAll('[data-online-answer]').forEach(b=>b.disabled=mutating||t<start||t>=end||s.phase!=='question'||!!s.answer);
   if(s.mode==='buzzer'&&$('bngBuzz')){
    $('bngBuzz').disabled=s.phase!=='question'||mutating||t<start||t>=end;
    root.querySelectorAll('[data-bng-choice],#bngForm button').forEach(b=>b.disabled=mutating||s.phase!=='claimed'||s.turn!==s.me||t>=end);
   }
   if($('answerStatus'))$('answerStatus').textContent=s.answer?(s.answer.ok?(s.phase==='feedback'?'✓ Doğru!':'✓ Doğru! Rakip bekleniyor…'):'✕ '+(s.answer.lost?'Rakip önce tamamladı. ':'')+(s.correct?'Doğru: '+s.correct:'Süre doldu')):'';
   if(arcadeModes.includes(s.mode)&&s.status==='active')scene?.update(s);
   if(s.mode==='sentences'&&s.status==='active')scene?.lock(mutating||t<start||t>=end||!!s.answer);
   if(s.mode==='meteor'&&s.status==='active'&&s.answer)scene?.setAnswer?.({ok:s.answer.ok,correct:s.correct});
   if(s.mode==='blocks'&&s.status==='active'){
    root.querySelectorAll('[data-side]').forEach(b=>{const done=(b.dataset.side==='left'?s.completed:s.doneRight).includes(+b.dataset.key);b.disabled=mutating||done||t<start||t>=end;b.classList.toggle('good',done);b.classList.toggle('selected',pick?.side===b.dataset.side&&pick.key===+b.dataset.key)});
   }
   if(s.mode==='runner'&&s.status==='active'&&$('onlineRunner')){
    const scene=$('onlineRunner'),human=$('onlineHuman'),obstacle=$('onlineObstacle');
    const stop=scene.clientWidth*.15+65,progress=Math.min(1,Math.max(0,1-(start-t)/2400));
    obstacle.style.left=(scene.clientWidth-60+(stop-(scene.clientWidth-60))*progress)+'px';scene.classList.toggle('waiting',t>=start&&!s.answer);$('onlineQuestion').hidden=t<start;
    $('raceStatus').textContent=t<start?'Engel yaklaşıyor…':s.answer?'Rakibin cevabı bekleniyor…':'Engelin önündesin · 10 saniye';
    const rival=scene.querySelector('.rival-runner');if(s.opponentAnswered&&rival&&opponentFeedbackKey!==s.round){opponentFeedbackKey=s.round;rival.classList.add(s.opponentCorrect?(s.round%2?'duck':'jump'):'crash');if(!s.opponentCorrect)setTimeout(()=>{if(rival.isConnected){rival.classList.remove('crash');rival.classList.add('respawning')}},600)}
    if(s.answer){const signature=s.round+':'+s.answer.ok;if(signature!==feedbackKey){feedbackKey=signature;human.classList.add(s.answer.ok?(s.round%2?'duck':'jump'):'crash');obstacle.style.opacity='0';$('runnerResult').textContent=s.answer.ok?'✓':'✕';if(!s.answer.ok)setTimeout(()=>{if(human.isConnected){human.classList.remove('crash');human.classList.add('respawning')}},600)}}
   }
   if(s.mode==='battle'&&s.status==='placing'&&s.ready[s.me-1]&&!$('fleetWaiting'))drawFleet();
   hud.update(root,s,t);
   if(s.mode==='battle'&&s.status==='placing'&&s.ready[s.me-1]&&$('fleetWaiting'))$('fleetWaiting').textContent='Filon hazır. Rakibin yerleştirmesi bekleniyor…';
   if(s.mode==='battle'&&s.status==='active'&&$('ownBoard')){
    $('battleEvent').textContent=s.event?.text||'Kelimeyi bil, atış hakkı kazan.';
    const own=$('ownBoard'),enemy=$('enemyBoard');
    const ownKey=JSON.stringify([s.fleet,s.incoming,s.ownHeadings]);
    if(own.dataset.key!==ownKey){
     own.dataset.key=ownKey;const cells=ownBoardCells(ownFleet(s),s.incoming,boardKey(s));
     own.innerHTML=Array.from({length:25},(_,cell)=>{
      const fired=s.incoming.includes(cell),occupied=s.fleet.includes(cell),hit=fired&&occupied;
      return '<button disabled class="'+(hit?'battle-hit':fired?'miss':occupied?'ship':'')+'">'+cells[cell]+'</button>';
     }).join('');
    }
    const shotKey=JSON.stringify([s.shots,s.hits,s.wrecks]);
    if(enemy.dataset.key!==shotKey){
     enemy.dataset.key=shotKey;
     enemy.innerHTML=Array.from({length:25},(_,cell)=>{
      const fired=s.shots.includes(cell),hit=s.hits.includes(cell);
      return '<button data-online-shot="'+cell+'" aria-label="Satır '+(1+Math.floor(cell/5))+', sütun '+(1+cell%5)+'" class="'+(hit?'battle-hit':fired?'miss':'')+'">'+battleCell(hit?s.wrecks?.[cell]:null,fired,hit,boardKey(s,true),cell)+'</button>';
     }).join('');
     enemy.querySelectorAll('button').forEach(button=>button.onclick=()=>{primeShotAudio();return send('shot',+button.dataset.onlineShot)});
    }
    const locked=mutating||s.turn!==s.me||s.phase!=='shoot'||t>=end||t<start;
    Array.from(enemy.children).forEach((button,cell)=>button.disabled=locked||s.shots.includes(cell));
   }
  }
  function drawFleet(){
   const stage=$('pvpStage'),s=state;
   if(s.ready[s.me-1]){stage.innerHTML='<div class="card"><h2>Filon hazır</h2><p id="fleetWaiting">Rakibin yerleştirmesi bekleniyor…</p><span class="timer" id="pvpClock"></span></div>';return}
   stage.innerHTML=`<div class="card"><div class="top"><h2>Filonu yerleştir</h2><span class="timer" id="pvpClock"></span></div><p>Gemiyi tahtaya sürükle veya seçip boş kareye dokun. Taşımak için gemiyi tuttuğun kareden sürükle. Geri almak için üstteki gemiye dokun veya gemiyi tepsiye sürükle. Hazır dediğinde kilitlenir.</p>${fleetTray(fleet,selected,'data-fleet-select')}<p id="fleetError" role="status"></p>${placementBoard(fleet,selected,'data-fleet-cell')}<button class="section" id="randomFleet">Rastgele yerleştir</button> <button class="fleet-reset section" id="resetFleet">↺ Filoyu sıfırla</button> <button class="primary section" id="fleetReady" ${fleet.every(s=>s.cells.length)?'':'disabled'}>Hazırım</button></div>`;
   const redraw=()=>drawFleet(),error=()=>$('fleetError').textContent='Gemi sınır dışına taşıyor veya başka gemiyle çakışıyor.';
   bindShipDrag(stage,fleet,'data-fleet-cell',(index,start)=>{
    const ship=fleet[index],group=shipCells(start,ship.length,ship.direction);
    if(!canPlace(fleet,index,group)){error();return}
    ship.cells=group;selected=index;redraw();
   },index=>{selected=index;returnShip(fleet,index);redraw();});
   $('randomFleet').onclick=()=>{fleet=randomLayout();redraw()};
   $('resetFleet').onclick=()=>{fleet.forEach((ship,i)=>returnShip(fleet,i));selected=0;redraw()};
   stage.querySelectorAll('[data-fleet-rotate],[data-hull-rotate]').forEach(b=>b.onclick=()=>{
    selected=Number(b.dataset.fleetRotate??b.dataset.hullRotate);
    if(!rotateShip(fleet,selected)){error();return}redraw();
   });
   stage.querySelectorAll('[data-fleet-cell]').forEach(b=>b.onclick=()=>{const cell=+b.dataset.fleetCell,owner=fleet.findIndex(s=>s.cells.includes(cell));if(owner>=0){selected=owner;redraw();return}const ship=fleet[selected],cells=shipCells(cell,ship.length,ship.direction);if(!canPlace(fleet,selected,cells)){error();return}ship.cells=cells;redraw()});
   $('fleetReady').onclick=async()=>{primeShotAudio();const result=await send('fleet',fleet[2].direction,fleet.map(s=>s.cells));if(result?.status==='placing')drawFleet()};
  }
 }
}
