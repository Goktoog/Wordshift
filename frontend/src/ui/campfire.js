import * as feedback from './feedback.js';

export const logs='<span class="camp-logs" aria-hidden="true"><em></em><em></em></span>';
export function fireIcon(count){
 return '<span class="camp-icon" aria-hidden="true">'+(count?'<span class="camp-fire'+(count>=30?' violet-fire':'')+'">🔥</span>':logs)+'</span>';
}

export function streakBadge(count){
 return '<span class="badge camp-badge">'+fireIcon(count)+(Number(count)||0)+' günlük seri</span>';
}

export function dailyQuote(){
 const lines=[
  'Bugün aklına gelmeyen kelimeye yarın bir şans daha ver.',
  'Damlaya damlaya göl olur. Bugünkü birkaç dakikan da o gölde.',
  'Bir kelimeyi unutup yeniden hatırlamak da öğrenmenin bir parçası.',
  'İlerlemek için her seferinde doğru bilmen gerekmez. Yeniden denemen yeter.',
  'Dün sözlüğe baktığın kelimeyi bugün kendi cümlende kullanabilirsin.',
  'Bugün kendine verdiğin birkaç dakikalık sözü tuttun.'
 ];
 return '“'+lines[Math.floor(Math.random()*lines.length)]+'”';
}
export function flameSize(days){
 return days ? .84 + (Math.min(days,7)-1)*.135 : 1;
}
export function flameMotion(days){
 const level=Math.max(0,Math.min(7,days)-1);
 return '--sway:'+(3+level*.3)+'deg;--breeze-time:'+(4.2-level*.1)+'s';
}
function sparkCount(days){
 if(days<2)return 0;
 return days<=7?days:Math.min(12,7+Math.floor(Math.log2(days/7)));
}
export function embers(days,previous=days){
 const old=sparkCount(previous);
 return Array.from({length:sparkCount(days)},(_,i)=>
  '<i'+(i>=old?' class="new-ember"':'')+' style="--i:'+i+';left:'+(8+(i*37)%84)+'%">✦</i>').join('');
}
function growthScene(days){
 const previous=days-1;
 const tint=days>=30?'245deg':'0deg';
 return '<div class="growth-scene" data-violet="'+(days>=30)+'" aria-hidden="true" style="--size:'+flameSize(days)+'em;--before:'+flameSize(previous)/flameSize(days)+';--old-tint:'+(previous>=30?'245deg':'0deg')+';--tint:'+tint+'">'+
  '<span class="growth-flame"><span class="streak-flame">'+fireIcon(days)+embers(days,previous)+'</span></span></div>';
}
export function celebrateFire(days=1){
 if(typeof document==='undefined'||!document.body?.append||document.querySelector('.camp-party[open]'))return;
 const ignite=days===1,dialog=document.createElement('dialog');
 dialog.className='camp-party';
 dialog.dataset.phase=ignite?'ignite':'grow';
 dialog.style.cssText=flameMotion(days);
 dialog.dataset.heat=days>=7?'blaze':days>=3?'glow':'lit';
 dialog.setAttribute('aria-labelledby','fireTitle');
 const scene=ignite?'<div class="camp-scene" aria-hidden="true"><span class="camp-icon">'+logs+'<span class="camp-fire">🔥</span></span><span class="camp-lighter"><b>✴</b></span></div>':growthScene(days);
 const caption=days>1?(days-1)+' günden '+days+' güne':'Bugünkü hedefi tamamladın';
 const heading=ignite?'Tebrikler, 1 günlük seriye ulaştın!':days+' günlük seri'+(days>=7?' 😎':'');
 dialog.innerHTML=scene+'<div class="fire-caption">'+caption+'</div><h2 id="fireTitle">'+heading+'</h2><p class="fire-quote"><em>'+dailyQuote()+'</em></p><button type="button" class="primary">Devam et</button>';
 document.body.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.querySelector('button').onclick=()=>dialog.close();
 dialog.showModal();
 if(ignite)feedback.lighterSound();
}
