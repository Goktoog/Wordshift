import {rewindCard,bindRewind} from '../features/rewind.js';
import {pathCard,openPath} from '../features/a1-path.js';
import {streakCard,bindStreak} from '../features/daily-streak.js';
import { refreshBeforeStudy } from '../services/catalog.js';
import { dailyCard, bindDaily } from '../features/daily-task.js';
import { goalCard, bindGoal } from '../features/goals.js';
import { gameTiles, onlineGamePicker } from '../games/catalog.js';
import { online, stopOnline, leaveOnline, openOnline, getPool, setPool } from '../games/online.js';
import { mountPools } from '../games/pvp-panels.js';
import { starterById } from '../data/starter-sets.js';
import { starterSection, bindStarters } from '../features/starters.js';
import { $, escape, uid } from './utils.js';
import { user, page, timer, allWords, save, setPage, setSession, setSetId, setSharedSet } from './state.js';
import { modal } from '../ui/modal.js';
import { header } from '../ui/header.js';
import { tile, bindActions } from '../ui/components.js';
import { newSet, setList, bindSets, detail } from '../features/sets.js';
import { chooseSet } from '../features/session.js';
import { study } from '../features/study.js';
import { play } from '../games/index.js';
import { profile } from '../features/profile.js';
import { leaderboard } from '../features/leaderboard.js';
import { discoverySearch, bindDiscovery, explore, openShared } from '../features/explore.js';
import { openChat } from '../features/messages.js';
import { openUser } from '../features/people.js';
import { mistakesPage } from '../features/mistakes-page.js';
import { settings, setTheme } from '../features/settings.js';
import { toast } from '../ui/feedback.js';
import { initHosting, siteTopic, pageTitle, markTopic, plainPath, clearOffer, renderSiteInfo, addDailyInvite } from '../features/site-info.js';
export let routeArg=null;
const baseTitle=document.title;
let paused=null;
let formKey=0;
function scrollTopNow() { window.scrollTo(0,0); }
function setPublicPane(key) {
 const pane=$('authDocs'),body=$('publicArticle');
 $('auth').toggleAttribute('data-reading',!!key);
 pane.hidden=!key;
 if(key) {
   const resume=!$('signupAgreements').hidden?'Kayda devam et':document.querySelector('.auth-tabs')?.hidden?'Forma dön':'Giriş yap';
   $('publicReturn').textContent=resume;
   renderSiteInfo(body,key);
 } else {
   body.replaceChildren();
   document.title=baseTitle;
   markTopic(null);
 }
}
function openPublic(key,push=true) {
 if(push && key!==siteTopic())history.pushState({page:'public',arg:key},'',plainPath()+(key?'#bilgi/'+key:''));
 setPublicPane(key);
 if(!key) { scrollTopNow();$('authTitle').tabIndex=-1;$('authTitle').focus({preventScroll:true}); }
}
function forgetDialog() {
 if(!paused) return;
 if(paused.node.classList.contains('ws-report')) paused.node.remove();
 delete paused.node.dataset.wsReading;
 paused=null;
}
function pauseForm(link) {
 const node=link.closest('dialog[open]');
 if(!node) return;
 forgetDialog();
 const id=++formKey;
 paused={node,id,account:user};
 history.replaceState({...history.state,wsForm:id},'');
 node.dataset.wsReading='true';
 node.close();
}
export function resetSiteInfo() {
 clearOffer();
 forgetDialog();
 setPublicPane(null);
 if(siteTopic())history.replaceState({page:'home'},'',plainPath());
}
export function showSiteOnLoad() {
 const key=siteTopic();
 setPublicPane(null);
 if (!key) return false;
 history.replaceState({page:'info',arg:key},'');
 go('info',key,false);
 return true;
}
function followSiteLink(event) {
 if(event.defaultPrevented||event.button>0||event.altKey||event.metaKey||event.ctrlKey||event.shiftKey)return;
 const a=event.target.closest?.('a');
 if(!a || a.hasAttribute('data-entry-doc') || a.closest('.ws-doc-reader'))return;
 if(a.hasAttribute('data-ws-home')){
   event.preventDefault();
   if(user){go('home');scrollTopNow();}
   else openPublic(null);
   return;
 }
 if(a.hasAttribute('data-ws-mail')&&user){
   event.preventDefault();
   if(user.guest){
     const button=$('guestJoin');
     if(button){button.scrollIntoView({block:'center'});button.focus({preventScroll:true});}
     return;
   }
   go('settings');
   $('mail-streak')?.closest('.mail-preference')?.scrollIntoView({block:'center'});
   return;
 }
 const key=siteTopic(a.getAttribute('href')||'');
 if(!key)return;
 event.preventDefault();
 if(!user) {
   if(key===siteTopic()) {scrollTopNow();$('publicArticle').querySelector('h1')?.focus({preventScroll:true});return;}
   openPublic(key);return;
 }
 if(page==='info' && routeArg===key && siteTopic()===key) {
    scrollTopNow(); $('view').querySelector('.ws-info h1')?.focus({preventScroll:true});return;
 }
 pauseForm(a);
 go('info',key);
}
function initSiteLinks() {
 initHosting();
 const first=siteTopic();
 history.replaceState(first?{page:'public',arg:first}:{page:'home'},'');
 if(first) setPublicPane(first);
 document.addEventListener('click',followSiteLink);
 window.addEventListener('popstate',event=>{
   const key=siteTopic();
   if(!user){openPublic(key,false);return;}
   if(key){go('info',key,false);return;}
   const saved=event.state||{};
   const resume=paused && paused.id===saved.wsForm && paused.account===user?paused.node:null;
   if(resume)paused=null;
   go(saved.page && !['info','public'].includes(saved.page)?saved.page:'home',saved.arg,false);
   if(resume?.isConnected && !resume.open){
     delete resume.dataset.wsReading;
     resume.showModal();
   }
 });
}

let navigation=0;
export function initNavigation(){
 initSiteLinks();
 // Discard the old navigation item if a previous Pages document was restored.
 document.querySelector('.sidebar [data-page="messages"]')?.remove();
 $('sidebarSet').onclick=newSet;
 $('theme').onclick=()=>setTheme(document.body.dataset.theme==='dark'?'light':'dark',user);
 document.querySelectorAll('[data-page]').forEach(b=>b.onclick=event=>{
  if(b.tagName==='A'){
   if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   event.preventDefault();
  }
  go(b.dataset.page);
 });
}
export function go(p,arg,push=true){
 if(p==='messages'){openChat(arg?.id);return}
 const ticket=++navigation;
 if(page==='online'&&p!=='online'){
  const departure=leaveOnline();
  if(departure)return departure.then(()=>{
   if(ticket===navigation&&page==='online')navigate(p,arg,push);
  }).catch(error=>{if(ticket===navigation)toast(error.message)});
 }
 navigate(p,arg,push);
}
function navigate(p,arg,push){
 if(page==='online')stopOnline();
 const entering=p==='info', leaving=page==='info'&&!entering;
 if(!entering)forgetDialog();
 if(push){
   if(entering||siteTopic())history.pushState({page:p,arg},'',plainPath()+(entering?'#bilgi/'+arg:''));
   else history.pushState({page:p,arg},'');
 }
 if(leaving)scrollTopNow();
 clearInterval(timer);setPage(p);setSession(null);setSharedSet(null);routeArg=arg;
 if(p==='detail')setSetId(arg);
 if(p==='starter'){setSharedSet(starterById(arg)||null);setSetId(arg)}
 render();
 if(p==='home'||p==='starter'){
  const ticket=navigation;
  refreshBeforeStudy(changed=>{
   if(!changed||ticket!==navigation||page!==p||!user)return;
   if(p==='starter')setSharedSet(starterById(arg)||null);
   render();
  },message=>console.warn(message));
 }
}
export function render(){
 header();const v=$('view');
 if(page==='info'){
  $('pageLabel').textContent=pageTitle(routeArg).toLocaleUpperCase('tr-TR');
  renderSiteInfo(v,routeArg);
  return;
 }
 markTopic(null);
 document.title=baseTitle;
 if(page==='home'){
  document.dispatchEvent(new Event('ws-home-visible'));
  const acc=user.stats.total?Math.round(user.stats.correct/user.stats.total*100):0;
  v.innerHTML=`<div class="hero"><p class="eyebrow">ÇALIŞMA PANELİ</p><h1>Merhaba, ${escape(user.name)}.</h1><p class="muted">Bugün nasıl çalışmak istersin?</p>${discoverySearch()}</div>
  ${pathCard(user)}${dailyCard(user)}${rewindCard(user)}
  <div class="grid"><div class="card stat"><span class="muted">Kütüphanendeki kelimeler</span><strong>${allWords().length}</strong></div><div class="card stat"><span class="muted">Doğruluk</span><strong>${acc}%</strong></div><div class="card stat"><span class="muted">Toplam XP</span><strong>${user.xp}</strong></div></div>${streakCard(user)}
  <div class="section"><h2>Bugün nasıl çalışalım?</h2><div class="grid">${tile('▱','Kartlar','Çevir, kaydır, tekrar et','cards')+tile('✎','Öğren','Sorularla pekiştir','learn')+tile('◎','Test','Karma sorular','test')+tile('✦','Oyunlar','Kelimelerle oyna','games')}</div></div>
  ${goalCard(user)}${starterSection()}`;
  if($('startA1'))$('startA1').onclick=()=>openPath(render);
  bindRewind();bindStreak(user);bindDaily(render);addDailyInvite(user);bindGoal(render);bindDiscovery();bindSets();bindStarters();bindActions(m=>m==='games'?go('games'):chooseSet(m));return;
 }
 if(page==='sets'&&user.guest){v.innerHTML=starterSection();bindStarters();return}
 if(page==='sets'){
  v.innerHTML=`<div class="top"><div><p class="eyebrow">SENİN KÜTÜPHANEN</p><h1>Benim çalışma setlerim</h1><p class="muted">Oluşturduğun ve kütüphanene kopyaladığın setler. Bir setin içinde adını değiştirebilir veya silebilirsin.</p></div><div class="actions"><button class="primary" id="setBtn">＋ Set oluştur</button></div></div>
  <div class="card">${discoverySearch()}<p class="muted">Bu arama toplulukta paylaşılmış setleri bulur.</p></div>
  <div class="section">${setList(user.sets)}</div>${starterSection()}`;
  $('setBtn').onclick=newSet;bindSets();bindDiscovery();bindStarters();return;
 }
 if(page==='explore'){explore(routeArg);return}
 if(page==='shared'){void openShared(routeArg);return}
 if(page==='user'){void openUser(routeArg);return}
 if(page==='detail'||page==='starter'){detail();return}
 if(page==='online'){online(routeArg?.autoQuick);return}
 if(page==='games'){
  v.innerHTML='<p class="eyebrow">OYUN SALONU</p><h1>Oyna ve öğren.</h1><h2>Tek oyunculu / botlara karşı</h2><p class="muted">Kendi setini seç veya Keşfet’te bir set açıp oyun başlat.</p><div class="grid">'+gameTiles()+'</div><section class="section card"><h2>Çevrimiçi PvP</h2><p>İki oyuncu, ortak başlangıç ve sunucuda tutulan maç sonuçları.</p><label>Eşleşme havuzu <select id="gamePool"><option value="">Seviyem · '+escape(user.level||'A1')+'</option><option value="YDS">YDS</option><option value="YOKDIL">YÖKDİL</option></select></label><p class="muted">YDS ve YÖKDİL seviye değil sınavdır: bu havuzlarda oyuncuların A1–C2 seviyesi fark etmeden, kod olmadan eşleşirsin. “Seviyem” havuzunda yalnızca kendi seviyendeki oyuncularla eşleşirsin.</p>' + onlineGamePicker() + '<button class="primary" id="onlineLobby">Oda oluştur / Koda katıl</button><div class="section" id="gamePools"></div></section>';
  const poolBox=$('gamePool');poolBox.value=getPool();let stopPools=()=>{};
  const showPools=()=>{stopPools();stopPools=mountPools($('gamePools'),mode=>openOnline(null,mode,true,poolBox.value),()=>poolBox.value)};
  poolBox.onchange=()=>{setPool(poolBox.value);showPools()};showPools();
  $('onlineLobby').onclick=()=>openOnline(null,$('onlineGamePick').value,false,poolBox.value);bindActions(chooseSet);return;
 }
 if(page==='leaderboard'){leaderboard();return}
 if(page==='mistakes'){mistakesPage();return}
 if(page==='settings'){settings(user);return}
 if(page==='profile'){profile(user);return}
 if(page==='study'){study();return}
 if(page==='play'){play();return}
}
