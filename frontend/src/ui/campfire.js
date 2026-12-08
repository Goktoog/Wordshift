import * as feedback from './feedback.js';

export const logs='<span class="camp-logs" aria-hidden="true"><em></em><em></em></span>';
export function fireIcon(count){
 return '<span class="camp-icon" aria-hidden="true">'+(count?'<span class="camp-fire'+(count>=30?' violet-fire':'')+'">🔥</span>':logs)+'</span>';
}

export function streakBadge(count){
 return '<span class="badge camp-badge">'+fireIcon(count)+(Number(count)||0)+' günlük seri</span>';
}

export function celebrateFire(){
 if(typeof document==='undefined'||!document.body?.append||document.querySelector('.camp-party'))return;
 const dialog=document.createElement('dialog');
 dialog.className='camp-party';
 dialog.setAttribute('aria-labelledby','fireTitle');
 const paper=Array.from({length:30},(_,i)=>'<i style="--x:'+((i*37)%100)+'%;--delay:'+((i%7)*.065)+'s;--color:hsl('+((i*53)%360)+' 85% 60%)"></i>').join('');
 dialog.innerHTML='<div class="camp-confetti" aria-hidden="true">'+paper+'</div><div class="camp-scene" aria-hidden="true"><span class="camp-icon">'+logs+'<span class="camp-fire">🔥</span></span><span class="camp-lighter"><b>✴</b></span></div><h2 id="fireTitle">Tebrikler, 1 günlük seriye ulaştın!</h2><p>Yarın da çalış, ateşini canlı tut.</p><button type="button" class="primary">Devam et</button>';
 document.body.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.querySelector('button').onclick=()=>dialog.close();
 dialog.showModal();
 feedback.lighterSound();
}
