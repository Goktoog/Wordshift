import { $, escape } from '../core/utils.js';
import { user, page } from '../core/state.js';
function bindAccountMenu(){
 const toggle=$('accountToggle'),links=$('accountLinks'),box=toggle.parentElement;
 if(toggle.onclick)return;
 let openedByHover=false;
 function open(fromHover=false){
  openedByHover=fromHover;
  links.hidden=false;
  toggle.setAttribute('aria-expanded','true');
 }
 function close(){
  openedByHover=false;
  links.hidden=true;
  toggle.setAttribute('aria-expanded','false');
 }
 toggle.onclick=()=>{
  if(links.hidden||openedByHover)open();
  else close();
 };
 box.onpointerenter=e=>{
  if(e.pointerType==='mouse'&&links.hidden&&window.matchMedia('(any-hover: hover)').matches)open(true);
 };
 box.onpointerleave=e=>{
  if(e.pointerType==='mouse'&&openedByHover&&!links.contains(document.activeElement))close();
 };
 // Touch releases can emit pointerleave and focusout before the native click.
 // Dismiss on a confirmed outside interaction or after a menu action.
 document.addEventListener('pointerdown',e=>{if(!links.hidden&&!box.contains(e.target))close()});
 document.addEventListener('focusin',e=>{if(!links.hidden&&!box.contains(e.target))close()});
 links.onclick=e=>{if(e.target.closest('button'))close()};
 $('accountLogout').onclick=()=>$('logout').click();
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!links.hidden){close();toggle.focus()}
 });
 window.addEventListener('popstate',close);
}
export function header(){
 bindAccountMenu();
 $('miniName').textContent=user.name;$('miniLevel').textContent=user.level;
 $('miniAvatar').innerHTML=user.avatar?'<img alt="" src="'+escape(user.avatar)+'">':escape(user.name[0]?.toUpperCase());
 document.querySelectorAll('.nav[data-page]').forEach(b=>b.classList.toggle('active',(b.dataset.page===page||(b.dataset.page==='games'&&page==='online'))));
 $('pageLabel').textContent=({home:'GENEL BAKIŞ',sets:'BENİM SETLERİM',explore:'KEŞFET',starter:'Başlangıç seti',shared:'TOPLULUK SETİ',user:'KULLANICI PROFİLİ',detail:'ÇALIŞMA SETİ',games:'OYUNLAR',online:'ÇEVRİMİÇİ OYUN',leaderboard:'LİDERLİK',mistakes:'YANLIŞLARIM',profile:'PROFİL',settings:'AYARLAR',study:'ÇALIŞMA',play:'OYUN'}[page]||page);
 const setsLabel=document.querySelector('[data-page="sets"] span');
 if(setsLabel)setsLabel.textContent=user.guest?'Hazır setler':'Benim setlerim';
 $('sidebarSet').hidden=!!user.guest;
 if(user.guest)$('cloudStatus').innerHTML='Misafir · İlerlemen bu tarayıcıda saklanır. Çıkışta silinir. <button id="guestJoin">Giriş yap / Üye ol</button>';
 if($('guestJoin'))$('guestJoin').onclick=()=>$('logout').click();
}
