import { $, escape } from '../core/utils.js';

export function avatar(u,small=false){return '<span class="avatar '+(small?'small':'')+'">'+(u.avatar?'<img alt="Profil" src="'+escape(u.avatar)+'">':escape(u.name.slice(0,1).toUpperCase()))+'</span>'}
export function menuArt(name){
 return '<img src="./assets/menu-art/'+name+'.webp" width="44" height="44" alt="">';
}
const modePaths={
 learn:'M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1z M12 6v14',
 test:'M8 5h11 M8 10h11 M8 15h11 M8 20h11 M4 5h.1 M4 10h.1 M4 15h.1 M4 20h.1',
 games:'M7 7h10q3 0 4 4l1 5q.4 5-3 2l-3-3H8l-3 3q-3.5 3-3-2l1-5q1-4 4-4z M5 11h5m-2.5-2.5v5 M16 10h.1 M19 12h.1',
 exam:'M12 3a9 9 0 1 0 .01 0 M12 6v6l4 2',
};
function modeIcon(action,fallback){
 if(action==='cards'){
  const card='<rect x="5" y="5" width="23" height="31" rx="3" fill="var(--soft)" stroke="currentColor" stroke-width="2.1"/><text x="16.5" y="23" text-anchor="middle" font-family="system-ui,sans-serif" font-size="8" font-weight="750" fill="currentColor">Word</text>';
  return '<svg width="36" height="36" viewBox="0 0 49 44" aria-hidden="true"><g>'+card+'</g><g transform="translate(6 0) rotate(12 16 22)">'+card+'</g><g transform="translate(13 3) rotate(26 16 22)">'+card+'</g></svg>';
 }
 const path=modePaths[action];
 return path?'<svg width="27" height="27" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>':fallback;
}
export function tile(icon,title,desc,action){return '<button class="tile" data-action="'+action+'"><span class="ico">'+(modeIcon(action,icon))+'</span><strong>'+title+'</strong><span class="muted">'+desc+'</span></button>'}export function bindActions(fn){$('view').querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>fn(b.dataset.action))}
