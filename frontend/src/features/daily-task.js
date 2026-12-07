import {contextPrompt} from './recall-context.js';
import {finishDay,finishTaskDay} from './daily-streak.js';
import {user,save,page} from '../core/state.js';
import {$,escape,levels,shuffle} from '../core/utils.js';
import {starterSets} from '../data/starter-sets.js';
import {sentences} from '../data/sentences.js';
import {archiveItem,archiveOf} from '../data/catalog-identity.js';
import {refreshBeforeStudy} from '../services/catalog.js';
import {mistakeEntries,noteMistake,reviewDue,mistakeKey} from './mistakes.js';
import {itemProgress,updateProgress} from './progress.js';
import {logAnswer} from './level.js';
import {dayNumber} from './goals.js';

function resolve(account,step){
 if(step.source)return archiveItem(step.source,step.id);
 return (account.sets||[]).flatMap(s=>s.items).find(i=>step.id&&i.id===step.id)
  || account.mistakes?.[step.key]?.item||account.wordRecalls?.[step.key]?.item;
}
function rotated(list,day){
 if(!list.length)return [];
 const offset=(day*31)%list.length;
 return list.slice(offset).concat(list.slice(0,offset));
}
const seconds={review:22,new:40,practice:22,sentence:42};
export function planFor(account,date=new Date(),extra=0){
 const day=dayNumber(date), minutes=account.dailyMinutes||10;
 const goals=account.learningGoals||[account.learningGoal];
 const signature=JSON.stringify([goals,account.targetLevel]);
 const old=account.dailyTask?.day===day?account.dailyTask:null;
 if((old?.version===4||(old?.version===3&&old.index===old.steps.length))&&old.minutes===minutes&&old.signature===signature&&!extra)return old;
 const bonus=(old?.bonus||0)+extra;
 const prefix=old?.steps.slice(0,old.index)||[];
 const steps=[...prefix],seen=new Set(prefix.map(s=>JSON.stringify([s.source,s.id||s.key])));
 let budget=(minutes+bonus)*60-prefix.reduce((sum,s)=>sum+seconds[s.kind],0);
 // A finished pre-upgrade plan earns its full original time allowance.
 if(old&&!old.version&&old.index===old.steps.length)budget=Math.min(budget,(minutes+bonus-old.minutes)*60);
 const credit=old?.credit??(old&&!old.version&&old.index===old.steps.length?Math.max(0,old.minutes*60-prefix.reduce((sum,s)=>sum+seconds[s.kind],0)):0);
 if(old?.version>=3)budget-=credit;
 const plan={version:4,day,signature,minutes,bonus,credit,steps,index:prefix.length};
 if(budget<seconds.review)return plan;
 const goal=goals[day%goals.length];
 const rank=Math.min(Math.max(0,levels.indexOf(account.level)),Math.max(0,levels.indexOf(account.targetLevel||account.level)));
 const level=levels[rank],standard=starterSets.find(s=>s.name===level);
 const exam=starterSets.find(s=>s.id==='starter-'+String(goal).replace('-fen',''));
 function add(item,kind,key,stage){
  const source=archiveOf(item),ref=JSON.stringify([source,item.id||key]);
  if(seen.has(ref)||seconds[kind]>budget)return;
  seen.add(ref);steps.push({kind,id:item.id,source,key,stage});budget-=seconds[kind];
 }
 const due=mistakeEntries(account).filter(e=>reviewDue(e)<=date.getTime()).sort((a,b)=>reviewDue(a)-reviewDue(b));
 const recalls=Object.entries(account.wordRecalls||{}).filter(([,r])=>r.nextReview<=date.getTime()).map(([key,r])=>({...r,key,item:resolve(account,{...r,key,id:r.id||r.item?.id})})).filter(r=>r.item);
 const scheduled=[...due,...recalls.sort((a,b)=>a.nextReview-b.nextReview)];
 const reviewBudget=budget*.45;
 const start=budget;
 for(const e of scheduled){
  if(start-budget+seconds.review>reviewBudget)break;
  if(e.item.type==='word'&&archiveOf(e.item)!=='sentence-duel')add(e.item,'review',e.key,e.stage??e.good??0);
 }
 const sentenceCount=Math.max(1,Math.floor(start/240));
 const pool=rotated(sentences.filter(i=>i.level===level),day);
 const before=steps.length;
 for(const item of pool){
  if(steps.length-before>=sentenceCount)break;
  add(item,'sentence');
 }
 const practiceStart=steps.length;
 const pending=account.wordMastery?.[level]||{};
 for(const item of rotated(standard?.items||[],day)){
  if(steps.length-practiceStart>=Math.floor(start/150))break;
  if(pending[item.id]&&!pending[item.id].known&&pending[item.id].day<day&&!account.mistakes?.[mistakeKey(item)])add(item,'practice');
 }
 const newStart=steps.length;
 const focus={travel:/airport|flight|ticket|hotel|journey/i,work:/office|work|business|meeting|career/i,social:/friend|talk|chat|meet|party/i,'yokdil-fen':/research|energy|species|cell|experiment|reaction/i}[goal];
 const blocked=new Set(mistakeEntries(account).map(e=>JSON.stringify([archiveOf(e.item),e.item.id||e.key])));
 const sources=[...new Set([exam,standard,...starterSets.filter(s=>levels.includes(s.name)&&levels.indexOf(s.name)<=levels.indexOf(account.targetLevel||level)).reverse()])].filter(Boolean);
 for(const set of sources){
  const candidates=rotated(set.items.filter(i=>i.type==='word'),day);
  if(focus)candidates.sort((a,b)=>Number(focus.test(b.front))-Number(focus.test(a.front)));
  for(const item of candidates){
   if(budget<seconds.new+seconds.practice)break;
   const prior=itemProgress(account,set,item);
   if(!prior.attempts&&!prior.skipped&&!blocked.has(JSON.stringify([set.id,item.id]))){
    const length=steps.length;add(item,'new');
    if(steps.length>length)budget-=seconds.practice;
   }
  }
  if(budget<seconds.new+seconds.practice)break;
 }
 steps.push(...steps.slice(newStart).map(s=>({...s,kind:'practice'})));
 // Use spare capacity for a further due review or familiar archive word.
 for(const e of scheduled){
  if(budget<seconds.review)break;
  if(e.item.type==='word'&&archiveOf(e.item)!=='sentence-duel')add(e.item,'review',e.key,e.stage??e.good??0);
 }
 if(budget>=seconds.practice)for(const set of sources){
  for(const item of rotated(set.items,day)){
   if(budget<seconds.practice)break;
   if(item.type==='word'&&itemProgress(account,set,item).attempts&&!blocked.has(JSON.stringify([set.id,item.id])))add(item,'practice');
  }
  if(budget<seconds.practice)break;
 }
 return plan;
}
export function dailyCard(account){
 const plan=planFor(account);
 const rows=[];
 for(const [kind,title] of [['review','Zamanı gelen tekrarlar'],['new','Yeni kelimeler'],['practice','Pekiştirme'],['sentence','Cümle tamamlama']]){
  const entries=plan.steps.filter(s=>s.kind===kind&&resolve(account,s));
  if(!entries.length)continue;
  const text=kind==='review'?'Oyun ve çalışmalarda karşılaştığın, tekrar zamanı gelen kelimeler.':kind==='new'?([...new Set(entries.map(e=>starterSets.find(s=>s.id===e.source)?.name||'Hazır'))].join(', '))+' arşivinden henüz çalışmadığın kelimeler.':kind==='practice'?'Tanıştığın kelimeleri ipucunu açmadan yeniden çöz.':'Seviyene uygun cümlelerde eksik kelimeyi bul.';
  const sample=kind==='sentence'?'':entries.slice(0,3).map(s=>resolve(account,s).front).join(' · ');
  rows.push(`<div class="mission-row"><strong>${title} <small>· ${entries.length}</small></strong><span>${escape(text)}</span>${sample?'<em lang="en">'+escape(sample)+'</em>':''}</div>`);
 }
 const done=plan.index>=plan.steps.length;
 return `<section class="card section mission"><div class="top"><h2>Bugünkü görev</h2><span class="badge">Günlük hedef · ${plan.minutes} dk</span></div>
  ${done?'<p>'+(plan.steps.length?'Bugünkü görevi tamamladın.':'Bugün için uygun içerik bulunamadı.')+'</p><button id="startDaily" class="primary" data-extra>5 dakika daha çalış →</button>':`<p>Kelime turunda anlamları eşleştir ve karışık harflerden kelimeleri bul. Görevin uzunluğu günlük süre hedefine göre ayarlanır. Kendi hızında oynayabilirsin.</p>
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
   if(account.dailyTask?.steps.length&&account.dailyTask.index===account.dailyTask.steps.length)finishTaskDay(account,account.dailyTask.day);
   const plan=account.dailyTask=planFor(account,new Date(),start.hasAttribute('data-extra')?5:0);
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
     if(item&&step.kind==='review'&&step.key){
      const entry=account.mistakes?.[step.key]||account.wordRecalls?.[step.key];
      if(!entry||reviewDue(entry)>Date.now())item=null;
     }
     if(item)break;
     plan.index++;if(plan.index===plan.steps.length&&plan.answered>0)finishDay(account);save();
    }
    if(!item){dialog.close();return}
    const sentence=step.kind==='sentence';
    const words=sentence?item.back.trim().split(/\s+/):[];
    const slot=sentence?words.reduce((best,w,i)=>w.length>words[best].length?i:best,0):0;
    const puzzle=!sentence&&(step.kind==='practice'||plan.index%2===1)&&/^[a-z]{3,14}$/i.test(item.front)&&new Set(item.front.toLowerCase()).size>1;
    const review=step.kind==='review',stage=step.stage||0;
    const context=review&&stage%3===1&&contextPrompt(item,account.learningGoals?.includes('yokdil-fen'));
    const letterReview=review&&stage%3===1&&!context;
    const reverse=review&&(stage%3!==2);
    const answer=reverse?item.front:sentence?words[slot]:puzzle&&!review?item.front:item.back;
    const prompt=context|| (reverse?item.back:sentence?words.map((w,i)=>i===slot?'____':w).join(' '):puzzle&&!review?item.back:item.front);
    const title=context?'Cümlede kullan':letterReview?'Karışık harflerden kelimeyi bul':reverse?'İngilizcesini hatırla':review?'Anlamını seç':sentence?'Cümleyi tamamla':puzzle?'Harf bulmacası':'Anlam eşleştirme';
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
      if(!sentence)logAnswer(account,item,ok);
      plan.answered=(plan.answered||0)+1;plan.index++;if(plan.index===plan.steps.length)finishDay(account);save();
      panel.querySelector('[data-feedback]').textContent=(ok?'Doğru! ':'Doğru yanıt · ')+answer;
      controls.innerHTML='<button class="primary" data-next>'+ (plan.index===plan.steps.length?'Görevi bitir':'Sonraki tur →')+'</button>';
      controls.firstChild.onclick=next;controls.firstChild.focus();
     }
     if(sentence||reverse||(puzzle&&!review)){
      let letters='';
      if((puzzle&&!review)||letterReview){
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
