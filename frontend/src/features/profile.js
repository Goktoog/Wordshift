import {canWearNewcomer,newcomerBadge,newcomerSetting} from '../ui/newcomer.js';
import {streakCount} from './daily-streak.js';
import {streakBadge} from '../ui/campfire.js';
import { goalCard, bindGoal } from './goals.js';
import { mountMatchHistory } from '../games/pvp-panels.js';
import { uploadImage } from '../services/cloud.js';
import { $, escape } from '../core/utils.js';
import { user, save, page } from '../core/state.js';
import { avatar } from '../ui/components.js';
import { styledName, adminBadge, cleanNameStyle, badgeColors, NAME_ANIMS, NAME_GLOWS, NAME_SWATCHES } from '../ui/name-style.js';
import { userProfile } from '../services/social.js';
import { modal } from '../ui/modal.js';
import { header } from '../ui/header.js';
import { toast } from '../ui/feedback.js';
import { go } from '../core/router.js';
import { cropImage } from '../ui/image-cropper.js';
import { cityPickerMarkup, bindCityPicker } from '../ui/city-picker.js';
import { canonicalCity } from '../data/cities.js';
import { mountFollowStats } from './people.js';
import { levelProgress } from './level.js';
import { openPlacement } from './placement.js';
const pencil='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15l-1 6Z"/></svg>';
let picking=false;
export async function saveProfileMedia(account,kind,blob){
 if(user!==account||!['avatar','banner'].includes(kind))throw Error('Oturum değişti. Profilini yeniden aç.');
 if(account.guest)throw Error('Görsel değiştirmek için giriş yap.');
 const value=await uploadImage(blob,kind);
 if(user!==account)throw Error('Oturum değişti. Profilini yeniden aç.');
 const previous=account[kind];account[kind]=value;
 try{save()}catch(error){account[kind]=previous;throw Error('Görsel kaydedilemedi. Tarayıcı depolama alanını kontrol et.')}
 header();if(page==='profile')profile(account);toast(kind==='avatar'?'Profil fotoğrafın güncellendi.':'Kapak görselin güncellendi.');
}
function chooseMedia(account,kind){
 if(picking||account.guest||account!==user)return;
 const input=document.createElement('input');input.type='file';input.accept='image/png,image/jpeg,image/webp';input.hidden=true;document.body.append(input);
 input.oncancel=()=>input.remove();
 input.onchange=async()=>{
  const file=input.files?.[0];input.remove();if(!file)return;picking=true;
  try{await cropImage(file,kind,blob=>saveProfileMedia(account,kind,blob))}catch(error){toast(error.message)}finally{picking=false}
 };
 input.click();
}
let isAdminUser=false;
function nameStyleMarkup(account){
 if(!isAdminUser)return '';
 const st=cleanNameStyle(account.nameStyle);
 return `<fieldset class="name-style-box"><legend>İsim stili</legend><div class="name-preview" id="namePreview"></div>
 <label for="badgeColor">Admin rozeti rengi</label><select name="badgeColor" id="badgeColor">${[...badgeColors].map(([value,label])=>`<option value="${value}" ${value===account.badgeColor?'selected':''}>${label}</option>`).join('')}</select>
 <label>İsim rengi</label><div class="swatches" id="nameSwatches">${NAME_SWATCHES.map(c=>`<button type="button" class="swatch" data-color="${c}" style="background:${c}" aria-label="Renk ${c}"></button>`).join('')}<input type="color" id="nameColor" value="${st.color||'#c1fa6b'}" aria-label="Özel renk"><button type="button" id="nameColorReset">Varsayılan</button></div>
 <label>Glow</label><div class="opt-row" id="nameGlow">${NAME_GLOWS.map(([v,t])=>`<button type="button" data-glow="${v}">${t}</button>`).join('')}</div>
 <label>Animasyon</label><div class="opt-row" id="nameAnim">${NAME_ANIMS.map(([v,t])=>`<button type="button" data-anim="${v}">${t}</button>`).join('')}</div></fieldset>`;
}
function bindNameStyle(account){
 let st=cleanNameStyle(account.nameStyle);
 const draw=()=>{
  $('namePreview').innerHTML=styledName($('profileName').value.trim()||account.name,st)+' '+adminBadge($('badgeColor').value);
  document.querySelectorAll('#nameSwatches .swatch').forEach(b=>b.classList.toggle('on',b.dataset.color===st.color));
  document.querySelectorAll('#nameGlow button').forEach(b=>b.classList.toggle('on',+b.dataset.glow===st.glow));
  document.querySelectorAll('#nameAnim button').forEach(b=>b.classList.toggle('on',b.dataset.anim===st.anim));
 };
 document.querySelectorAll('#nameSwatches .swatch').forEach(b=>b.onclick=()=>{st={...st,color:b.dataset.color};$('nameColor').value=st.color;draw()});
 $('badgeColor').onchange=draw;
 $('nameColor').oninput=e=>{st=cleanNameStyle({...st,color:e.target.value});draw()};
 $('nameColorReset').onclick=()=>{st={...st,color:''};draw()};
 document.querySelectorAll('#nameGlow button').forEach(b=>b.onclick=()=>{st={...st,glow:+b.dataset.glow};draw()});
 document.querySelectorAll('#nameAnim button').forEach(b=>b.onclick=()=>{st={...st,anim:b.dataset.anim};draw()});
 $('profileName').addEventListener('input',draw);draw();
 return()=>cleanNameStyle(st);
}
function editProfile(account,badgeState){
 modal(`<h2>Profili düzenle</h2><p class="notice">Adın, eklediğin görseller ve seçersen şehrin başkalarına görünür. Takma ad kullanabilirsin. <a href="#bilgi/gizlilik">Görünürlük ayrıntıları</a></p><label for="profileName">İsim</label><input id="profileName" name="name" value="${escape(account.name)}" required maxlength="35">${cityPickerMarkup(account.city)}<div class="profile-media-actions"><button type="button" id="editAvatarFromForm">Profil fotoğrafını değiştir</button><button type="button" id="editBannerFromForm">Kapak görselini değiştir</button></div><div id="wsBadgeOptions">${newcomerSetting(account,badgeState.granted)}</div>${nameStyleMarkup(account)}<p class="notice">Görseller kırpma ekranındaki “Kırp ve kaydet” düğmesiyle ayrı kaydedilir.</p><p id="profileError" class="error" role="status"></p>`,d=>{
  const name=d.get('name').trim();if(!name){$('profileError').textContent='İsim boş olamaz.';return false}
  if(user!==account){$('profileError').textContent='Oturum değişti. Profilini yeniden aç.';return false}
  const previous={name:account.name,city:account.city,nameStyle:account.nameStyle,badgeColor:account.badgeColor,hideNewcomerBadge:account.hideNewcomerBadge};
  if($('wsShowNewcomer')&&canWearNewcomer(account,badgeState.granted))account.hideNewcomerBadge=!d.has('showNewcomer');
  account.name=name;account.city=canonicalCity(d.get('city'));if(readNameStyle){account.nameStyle=readNameStyle();account.badgeColor=d.get('badgeColor')}
  try{save()}catch(error){Object.assign(account,previous);$('profileError').textContent='Değişiklikler kaydedilemedi.';return false}
  header();profile(account);toast('Profilin güncellendi.');
 });
 badgeState.options=$('wsBadgeOptions');
 bindCityPicker($('cityPicker'));
 const readNameStyle=isAdminUser?bindNameStyle(account):null;
 $('editAvatarFromForm').onclick=()=>chooseMedia(account,'avatar');$('editBannerFromForm').onclick=()=>chooseMedia(account,'banner');
}
function levelCard(u,own){
 if(!own)return '';
 const p=levelProgress(u);
 const pl=u.placement?`Son sınav: ${escape(u.placement.level)} · ${escape(u.placement.date)}`:'Henüz seviye sınavına girmedin';
 const coverage=p.next?`<p><strong>${p.learned} / ${p.total}</strong> ${escape(p.level)} kelime anlamı öğrenildi · %${p.coverage}</p><div class="progress" role="progressbar" aria-label="Öğrenilen kelime oranı" aria-valuenow="${p.coverage}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p.coverage}%"></i></div><p>${escape(p.next)} için hedef <strong>${p.required} kelime (%75)</strong>. Kalan ${Math.max(0,p.required-p.learned)} kelime.</p><p>İkinci bir günde tekrar bekleyen <strong>${p.pending}</strong> kelime var.</p><p class="muted">Bir kelimeyi iki farklı günde doğru hatırladığında öğrenilmiş sayılır. Karttaki “Biliyorum” da sayılır. Yanlış cevapladığın kelime tekrara döner.</p>${p.needVerified?`<p>Öğrenilenlerden alıştırma veya oyunda doğrulanan · ${Math.min(p.verified,p.needVerified)}/${p.needVerified}</p>`:''}`:'';
 return `<div class="card section" id="levelCard"><p class="eyebrow">SEVİYE İLERLEMESİ</p><h2>${escape(p.level)}${p.next?` → ${escape(p.next)}`:' · en üst seviye'}</h2>${coverage}<p class="muted">${pl}.</p>${p.total?'<button id="studyLevel">'+escape(p.level)+' kelimelerini çalış</button> ':''}<button id="placementBtn">Seviye tespit sınavına gir</button></div>`;
}

export function profile(u){
 const own=u.id===user.id, editable=own&&!u.guest;
 isAdminUser=false;
 const banner=`<div class="banner profile-cover">${u.banner?`<img src="${escape(u.banner)}" alt="Profil kapak görseli">`:''}${editable?`<button type="button" id="editBanner" class="media-edit cover-edit" aria-label="Kapak görselini değiştir" title="Kapak görselini değiştir">${pencil}<span>Kapak görselini değiştir</span></button>`:''}</div>`;
 const picture=editable?`<button type="button" id="editAvatar" class="profile-avatar-button" aria-label="Profil fotoğrafını değiştir" title="Profil fotoğrafını değiştir">${avatar(u)}<span class="avatar-edit-overlay">${pencil}</span></button>`:avatar(u);
 $('view').innerHTML=banner+`<div class="profile-info">${picture}<div><h1 style="margin:0">${styledName(u.name,u.nameStyle)}<span id="wsBadgeSlot"></span></h1><span id="adminSlot"></span><span class="badge">${escape(u.level)}</span> ${streakBadge(streakCount(u))} <span class="muted">${escape(u.city||'Şehir belirtilmedi')}</span></div>${editable?'<div class="follow-stats" id="followStats"></div>':''}</div>${levelCard(u,own)}<div class="grid"><div class="card stat"><span class="muted">XP</span><strong>${u.xp}</strong></div><div class="card stat"><span class="muted">Çözülen içerik</span><strong>${u.stats.total}</strong></div><div class="card stat"><span class="muted">Set</span><strong>${u.sets.length}</strong></div></div><p class="notice section">Seviye rozeti, etiketlenen ve tekrar edilen kelimelerden hesaplanan tahmini bir ilerleme göstergesidir; resmi CEFR sonucu değildir.</p>`+(own?(editable?'<button id="editProfile" class="primary">Profili düzenle</button> ':'')+'<button id="openSettings">Ayarlar</button> <button id="out">Çıkış yap</button>':'<button id="return">Sıralamaya dön</button>');
 $('view').insertAdjacentHTML('beforeend','<div class="section"><h2>Oluşturduğu çalışma setleri</h2>'+u.sets.map(s=>'<div class="card"><button data-profile-set="'+escape(s.id)+'"><strong>'+escape(s.name)+'</strong></button><p class="muted">'+s.items.length+' içerik</p></div>').join('')+'</div>');
 $('view').querySelectorAll('[data-profile-set]').forEach(b=>b.onclick=()=>go('detail',b.dataset.profileSet));
 if(!own){$('return').onclick=()=>go('leaderboard');return}
 $('out').insertAdjacentHTML('afterend',goalCard(u,true));bindGoal(()=>profile(u));
 const slot=$('adminSlot'),badgeState={granted:false,options:null};
 const refreshCounts=editable&&mountFollowStats($('followStats'),u.id);
 if(editable)void userProfile(u.id).then(p=>{if(!slot.isConnected||user!==u)return;if(p)refreshCounts(p);
  badgeState.granted=p?.newcomer_available===true;
  $('wsBadgeSlot').innerHTML=newcomerBadge(canWearNewcomer(u,badgeState.granted)&&u.hideNewcomerBadge!==true);
  if(badgeState.options?.isConnected)badgeState.options.innerHTML=newcomerSetting(u,badgeState.granted);
  isAdminUser=!!p?.is_admin;if(isAdminUser)slot.innerHTML=adminBadge(u.badgeColor||p.badge_color)}).catch(()=>{});
 if($('studyLevel'))$('studyLevel').onclick=()=>go('starter','starter-'+levelProgress(u).level.toLowerCase());
 $('placementBtn').onclick=()=>openPlacement(()=>profile(u));
 $('openSettings').onclick=()=>go('settings');
 $('out').onclick=$('logout').onclick;
 if(!editable){$('view').insertAdjacentHTML('beforeend','<section class="section" id="matchHistory"></section>');mountMatchHistory($('matchHistory'));return}
 $('editProfile').onclick=()=>editProfile(u,badgeState);$('editAvatar').onclick=()=>chooseMedia(u,'avatar');$('editBanner').onclick=()=>chooseMedia(u,'banner');
 if(!u.guest){$('view').insertAdjacentHTML('beforeend','<section class="section" id="matchHistory"></section>');mountMatchHistory($('matchHistory'));}
}
