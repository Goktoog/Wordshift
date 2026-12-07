import {listening} from '../data/listening.js';
import {escape,shuffle} from '../core/utils.js';
const bank=new Map(listening.map(x=>[x.id,x]));
export const lessonFor=item=>{
 const lesson=bank.get(item?.id);
 return lesson&&lesson.back===item.back&&lesson.front===item.front?lesson:null;
};
export const audioControl=l=>l?'<audio controls preload="none" aria-label="İngilizce örneği dinle" src="./assets/listening/'+l.focus+'.mp3"></audio>':'';
export function meaningQuiz(host,l,onAnswer){
 host.innerHTML='<p><strong>'+escape(l.focus)+'</strong> bu cümlede hangi anlamda kullanılıyor?</p>';
 const options=new Set([l.meaning]);
 for(const r of shuffle(listening)){options.add(r.meaning);if(options.size===4)break}
 for(const value of shuffle([...options])){
  const b=document.createElement('button');b.textContent=value;host.append(b);
  b.onclick=()=>{host.textContent=l.focus+' → '+l.meaning+' · '+l.front;onAnswer(value===l.meaning)};
 }
}
export const sentenceKey=s=>s.toLowerCase().replace(/[.,!?;:]/g,'').trim().replace(/\s+/g,' ');
export const validOrder=(s,value)=>[s.back,...(s.alternatives||[])].some(v=>sentenceKey(v)===sentenceKey(value));
