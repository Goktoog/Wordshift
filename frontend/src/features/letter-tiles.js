import {shuffle} from '../core/utils.js';

export function mountLetterTiles(host,answer,plan,step,save,finish){
 const target=answer.toLocaleUpperCase('tr');
 const tiles=shuffle([...target]);
 if(tiles.join('')===target)tiles.push(tiles.shift());
 const picked=[];
 host.innerHTML='<div class="letter-answer" aria-label="Kurduğun kelime"></div><div class="letter-bank" aria-label="Kullanılabilir harfler"></div><div class="actions"><button data-hint></button><button class="primary" data-check>Kontrol et</button></div>';
 const line=host.querySelector('.letter-answer'),bank=host.querySelector('.letter-bank');
 const hint=host.querySelector('[data-hint]'),check=host.querySelector('[data-check]');
 function prefix(length){
  picked.length=0;
  for(const ch of target.slice(0,length))picked.push(tiles.findIndex((tile,i)=>tile===ch&&!picked.includes(i)));
 }
 function draw(){
  line.replaceChildren();bank.replaceChildren();
  for(let pos=0;pos<tiles.length;pos++){
   const slot=document.createElement('button'),i=picked[pos];
   slot.textContent=i===undefined?'＿':tiles[i];slot.disabled=i===undefined||pos<(step.revealed||0);
   slot.setAttribute('aria-label',i===undefined?'Boş yer':tiles[i]+' harfini geri al');
   slot.onclick=()=>{picked.splice(pos,1);draw()};line.append(slot);
  }
  tiles.forEach((letter,i)=>{
   const b=document.createElement('button');b.textContent=letter;b.disabled=picked.includes(i);
   b.onclick=()=>{picked.push(i);draw()};bank.append(b);
  });
  check.disabled=picked.length!==tiles.length;
  const left=Math.max(0,Math.ceil(plan.steps.filter(s=>s.form==='letters').length/3)-(plan.hintsUsed||0));
  hint.textContent='Harf al · '+left+' hak';hint.disabled=!left||(step.revealed||0)>=tiles.length-1;
 }
 hint.onclick=()=>{
  let pos=0;while(pos<picked.length&&tiles[picked[pos]]===target[pos])pos++;
  if(pos>=tiles.length-1){hint.disabled=true;return}
  step.revealed=pos+1;plan.hintsUsed=(plan.hintsUsed||0)+1;prefix(step.revealed);save();draw();
 };
 check.onclick=()=>finish(picked.map(i=>tiles[i]).join('')===target);
 prefix(Math.min(step.revealed||0,tiles.length));draw();
}
