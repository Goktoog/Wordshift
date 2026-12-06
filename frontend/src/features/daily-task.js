import {user,save,page} from '../core/state.js';
import {$,escape,levels,shuffle} from '../core/utils.js';
import {starterSets} from '../data/starter-sets.js';
import {sentences} from '../data/sentences.js';
import {archiveItem,archiveOf} from '../data/catalog-identity.js';
import {refreshBeforeStudy} from '../services/catalog.js';
import {mistakeEntries,noteMistake} from './mistakes.js';
import {itemProgress,updateProgress} from './progress.js';
import {dayNumber} from './goals.js';

function resolve(account,step){
 if(step.source)return archiveItem(step.source,step.id);
 return account.sets.flatMap(s=>s.items).find(i=>i.id===step.id)
  || account.mistakes?.[step.key]?.item;
}
function rotated(list,day){
 if(!list.length)return [];
 const offset=(day*31)%list.length;
 return list.slice(offset).concat(list.slice(0,offset));
}
export function planFor(account,date=new Date()){
 const day=dayNumber(date);
 if(account.dailyTask?.day===day)return account.dailyTask;
 const minutes=account.dailyMinutes||10;
 const goals=account.learningGoals||[account.learningGoal];
 const goal=goals[day%goals.length];
 const level=levels[Math.min(Math.max(0,levels.indexOf(account.level))+1,Math.max(0,levels.indexOf(account.targetLevel||account.level)))];
 const standard=starterSets.find(s=>s.id==='starter-'+level.toLowerCase());
 const exam=starterSets.find(s=>s.id==='starter-'+String(goal).replace('-fen',''));
 const set=exam||standard;
 const steps=[],seen=new Set();
 function add(item,kind,key){
  const source=archiveOf(item),ref=JSON.stringify([source,item.id]);
  if(!item.id||seen.has(ref))return false;
  seen.add(ref);steps.push({kind,id:item.id,source,key});return true;
 }
 // One minute per word, two per sentence. Review consumes the budget first.
 let remaining=minutes;
 const reviews=mistakeEntries(account).sort((a,b)=>(a.good||0)-(b.good||0)||a.last-b.last);
 for(const {item,key} of reviews){
  if(!remaining)break;
  if(item.type==='word'&&archiveOf(item)!=='sentence-duel'&&add(item,'review',key))remaining--;
 }
 const sentenceLimit=Math.min(Math.floor(minutes/5),Math.floor(remaining/3));
 const sentencePool=rotated(sentences.filter(i=>i.level===level),day);
 for(const item of sentencePool.slice(0,sentenceLimit)){
  if(add(item,'sentence'))remaining-=2;
 }
 if(set){
  const focus={travel:/travel|airport|flight|ticket|hotel|journey/i,work:/office|work|business|meeting|career/i,social:/friend|talk|chat|meet|party/i,'yokdil-fen':/research|energy|species|cell|particle|chemical|experiment|environment|temperature|reaction/i}[goal];
  const candidates=rotated(set.items.filter(i=>i.type==='word'),day);
  function relevance(item){
   return (focus?.test(item.front)?3:0)+(item.level===level?1:0);
  }
  if(focus||exam)candidates.sort((a,b)=>relevance(b)-relevance(a));
  for(const item of candidates){
   if(!remaining)break;
   const prior=itemProgress(account,set,item);
   if(!prior.attempts&&!prior.skipped&&add(item,'new'))remaining--;
  }
 }
 const order={review:0,new:1,sentence:2};
 steps.sort((a,b)=>order[a.kind]-order[b.kind]);
 return {day,minutes,steps,index:0};
}
export function dailyCard(account){
 const plan=planFor(account);
 const rows=[];
 for(const [kind,title] of [['review','Yanlış bildiklerim'],['new','Yeni kelimeler'],['sentence','Cümle tamamlama']]){
  const entries=plan.steps.filter(s=>s.kind===kind&&resolve(account,s));
  if(!entries.length)continue;
  const set=starterSets.find(s=>s.id===entries[0].source);
  const text=kind==='review'?'Önceki çalışmalarda yanlış yaptığın veya boş bıraktığın kelimeler.':kind==='new'?(set?.name||'Hazır')+' arşivinden henüz çalışmadığın kelimeler.':'Seviyene uygun cümlelerde eksik kelimeyi bul.';
  const sample=kind==='sentence'?'':entries.slice(0,3).map(s=>resolve(account,s).front).join(' · ');
  rows.push(`<div class="mission-row"><strong>${title} <small>· ${entries.length}</small></strong><span>${escape(text)}</span>${sample?'<em lang="en">'+escape(sample)+'</em>':''}</div>`);
 }
 const done=plan.index>=plan.steps.length;
 return `<section class="card section mission"><div class="top"><h2>Bugünkü görev</h2><span class="badge">Günlük hedef · ${plan.minutes} dk</span></div>
  ${done?'<p>'+(plan.steps.length?'Bugünkü görevi tamamladın.':'Bugün için uygun içerik bulunamadı.')+'</p>':`<p>Kelime turunda anlamları eşleştir ve karışık harflerden kelimeleri bul. Görevin uzunluğu günlük süre hedefine göre ayarlanır. Kendi hızında oynayabilirsin.</p>
  <div class="mission-rows">${rows.join('')}</div><button class="primary" id="startDaily">${plan.index?'Tura devam et':'Göreve başla'} →</button>`}</section><p id="dailyError" role="status"></p>`;
}
const normalize=value=>value.normalize('NFKC').trim().toLowerCase().replace(/[.,!?;:]+$/,'');
export function bindDaily(refresh){
 const start=$('startDaily');
 if(!start)return;
 start.onclick=()=>{
  const account=user;
  start.disabled=true;
  refreshBeforeStudy(()=>{
   if(user!==account||page!=='home')return;
   const plan=account.dailyTask=planFor(account);
   save();
   const dialog=document.createElement('dialog');
   dialog.className='goal-dialog mission-game';
   dialog.setAttribute('aria-label','Bugünkü görev');
   document.body.append(dialog);
   dialog.addEventListener('close',()=>{dialog.remove();if(user===account&&page==='home')refresh()},{once:true});
   dialog.showModal();
   function next(){
    if(user!==account||plan.day!==dayNumber(new Date())){dialog.close();return}
    let step,item;
    while(plan.index<plan.steps.length){
     step=plan.steps[plan.index];item=resolve(account,step);
     if(item)break;
     plan.index++;save();
    }
    if(!item){dialog.close();return}
    const sentence=step.kind==='sentence';
    const words=sentence?item.back.trim().split(/\s+/):[];
    const slot=sentence?words.reduce((best,w,i)=>w.length>words[best].length?i:best,0):0;
    const puzzle=!sentence&&plan.index%2===1&&/^[a-z]{3,14}$/i.test(item.front)&&new Set(item.front.toLowerCase()).size>1;
    const answer=sentence?words[slot]:puzzle?item.front:item.back;
    const prompt=sentence?words.map((w,i)=>i===slot?'____':w).join(' '):puzzle?item.back:item.front;
    const title=sentence?'Cümleyi tamamla':puzzle?'Harf bulmacası':'Anlam eşleştirme';
    dialog.innerHTML=`<div class="top"><span class="badge">Tur ${plan.index+1} / ${plan.steps.length}</span><button data-stop>Ara ver</button></div>
     <progress aria-label="Tamamlanan tur" max="${plan.steps.length}" value="${plan.index}"></progress><div data-round></div>`;
    dialog.querySelector('[data-stop]').onclick=()=>dialog.close();
    const panel=dialog.querySelector('[data-round]');
    function play(){
     panel.innerHTML='<p class="muted">'+title+'</p><h2>'+escape(prompt)+'</h2><div data-controls></div><p data-feedback role="status"></p>';
     const controls=panel.querySelector('[data-controls]');
     let scored=false;
     function finish(ok){
      if(scored)return;
      if(user!==account||plan.day!==dayNumber(new Date())){dialog.close();return}
      scored=true;
      const set=starterSets.find(s=>s.id===step.source);
      if(set)updateProgress(account,set,item,ok);
      noteMistake(account,item,ok,true,step.source);
      plan.index++;save();
      panel.querySelector('[data-feedback]').textContent=(ok?'Doğru! ':'Doğru yanıt · ')+answer;
      controls.innerHTML='<button class="primary" data-next>'+ (plan.index===plan.steps.length?'Görevi bitir':'Sonraki tur →')+'</button>';
      controls.firstChild.onclick=next;controls.firstChild.focus();
     }
     if(sentence||puzzle){
      let letters='';
      if(puzzle){
       let mixed=shuffle([...answer.toUpperCase()]).join('');
       if(mixed===answer.toUpperCase())mixed=mixed.slice(1)+mixed[0];
       letters='<p class="mission-letters" aria-label="Karışık harfler">'+escape(mixed)+'</p>';
      }
      controls.innerHTML=letters+(sentence?'<p>'+escape(item.front)+'</p>':'')+'<form><label>Yanıtın<input autocomplete="off" autocapitalize="none" spellcheck="false" required></label><button class="primary">Kontrol et</button></form>';
      const input=controls.querySelector('input');
      controls.querySelector('form').onsubmit=e=>{e.preventDefault();finish(normalize(input.value)===normalize(answer))};input.focus();
     }else{
      const pool=starterSets.find(s=>s.id===step.source)||starterSets[0];
      const choices=new Set([answer]);
      for(const other of shuffle(pool?.items||[])){
       if(other.type==='word'&&other.front!==item.front)choices.add(other.back);
       if(choices.size===4)break;
      }
      for(const choice of shuffle([...choices])){
       const button=document.createElement('button');button.textContent=choice;
       button.onclick=()=>finish(choice===answer);controls.append(button);
      }
     }
     const skip=document.createElement('button');skip.textContent='Bilmiyorum';skip.onclick=()=>finish(false);controls.append(skip);
    }
    if(step.kind==='new'){
     panel.innerHTML='<p class="muted">Yeni kelime</p><h2>'+escape(item.front)+'</h2><p>'+escape(item.back)+'</p><button class="primary">Kelimeyle oyna →</button>';
     panel.querySelector('button').onclick=play;
    }else play();
   }
   next();
  },message=>{if(start.isConnected){start.disabled=false;$('dailyError').textContent=message}});
 };
}
