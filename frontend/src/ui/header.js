import { $, escape } from '../core/utils.js';
import { user, page } from '../core/state.js';
function bindAccountMenu(){
 const toggle=$('accountToggle'),links=$('accountLinks'),box=toggle.parentElement;
 const open=value=>{links.hidden=!value;toggle.setAttribute('aria-expanded',String(value))};
 open(false);
 if(toggle.onclick)return;
 let hovered=false;
 toggle.onclick=()=>{open(hovered||links.hidden);hovered=false};
 box.onpointerenter=e=>{
  if(e.pointerType==='mouse'&&links.hidden){hovered=true;open(true)}
 };
 box.onpointerleave=()=>{hovered=false;if(!box.contains(document.activeElement)||document.activeElement===toggle)open(false)};
 box.onfocusout=e=>{if(!box.contains(e.relatedTarget)){hovered=false;open(false)}};
 links.onclick=()=>{hovered=false;open(false)};
 $('accountLogout').onclick=()=>$('logout').click();
 document.addEventListener('pointerdown',e=>{if(!links.hidden&&!box.contains(e.target)){hovered=false;open(false)}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!links.hidden){hovered=false;open(false);toggle.focus()}});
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
