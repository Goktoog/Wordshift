import {escape,shuffle} from '../core/utils.js';
import {audioControl} from './speech.js';
import {validOrder} from './listening.js';
import {sentences} from '../data/sentences.js';
import {starterSets} from '../data/starter-sets.js';

const english=text=>text.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").trim().replace(/[.!?,;:]+$/,'').replace(/\s+/g,' ');
const senses=text=>text.toLocaleLowerCase('tr').split(/[,;/]/).map(x=>x.trim());

export function focusedRound(panel,item,sentence,lesson,mode,finish){
 const controls=panel.querySelector('[data-controls]'),heading=panel.querySelector('.spoken-line');
 const title=panel.querySelector('p');
 let expected;
 if(mode==='listen'){
  const line=sentence?item.back:item.front;
  const correct=sentence?item.front:item.back;
  expected=line+' → '+correct;
  title.textContent=sentence?'Cümleyi dinle ve anlamını seç':'Kelimeyi dinle ve anlamını seç';
  heading.innerHTML=audioControl(line)+'<details><summary>Metni göster</summary><p lang="en">'+escape(line)+'</p></details>';
  controls.replaceChildren();
  const options=new Set([correct]),exclude=new Set(senses(correct));
  const level=item.level||'A1';
  const pool=sentence?sentences:starterSets.find(s=>s.name===level)?.items||starterSets[0]?.items||[];
  for(const other of shuffle(pool)){
   if((sentence&&other.level!==level)||other.id===item.id||(!sentence&&(other.type!=='word'||english(other.front)===english(line))))continue;
   const meaning=sentence?other.front:other.back;
   if(senses(meaning).some(value=>exclude.has(value)))continue;
   options.add(meaning);if(options.size===4)break;
  }
  for(const option of shuffle([...options])){
   const button=document.createElement('button');button.textContent=option;
   button.onclick=()=>finish(option===correct,'',line+' → '+correct);controls.append(button);
  }
  heading.querySelector('[data-pronounce]')?.click();
 }else{
  const target=sentence?(lesson?.focus||item.back.split(/\s+/).reduce((a,b)=>a.length>=b.length?a:b).replace(/^[^a-z]+|[^a-z]+$/gi,'')):item.front;
  const expression=new RegExp('\\b'+target.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i');
  const hasGap=sentence&&expression.test(item.back);
  const answers=sentence?[hasGap?target:item.back]:item.front.split(/[,;]/).map(x=>x.trim()).filter(Boolean);
  const answer=answers[0];
  expected=answer;
  title.textContent=hasGap?'Cümleyi dinle ve boşluğu İngilizce tamamla':'İngilizce karşılığını yaz';
  heading.innerHTML='<h2>'+escape(hasGap?item.back.replace(expression,'____'):sentence?item.front:item.back)+'</h2>'+(hasGap?audioControl(item.back):'');
  const hint=hasGap?item.front:answer.split(/\s+/).map(w=>w[0]+'·'.repeat(Math.max(0,w.length-1))).join(' ');
  controls.innerHTML='<p class="muted">'+escape(hint)+'</p><form><label>İngilizce yanıtın<input lang="en" autocomplete="off" autocapitalize="none" required></label><button class="primary">Kontrol et</button></form>';
  const input=controls.querySelector('input');
  controls.querySelector('form').onsubmit=e=>{e.preventDefault();finish(answers.some(value=>english(input.value)===english(value))||(sentence&&!hasGap&&validOrder(item,input.value)),'',answer)};
  input.focus();
 }
 const skip=document.createElement('button');skip.textContent='Bilmiyorum';
 skip.onclick=()=>finish(null,'',expected);controls.append(skip);
}
