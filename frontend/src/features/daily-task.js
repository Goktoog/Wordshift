import {user,save,page} from '../core/state.js';
import {$,escape,levels} from '../core/utils.js';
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
 const labels={review:'kelimeyi hatırla',new:'yeni kelime öğren',sentence:'cümle tamamla'};
 const summary=Object.entries(labels).map(([kind,label])=>{
  const count=plan.steps.filter(s=>s.kind===kind&&resolve(account,s)).length;
  return count?count+' '+label:'';
 }).filter(Boolean).join(', ');
 const done=plan.index>=plan.steps.length;
 return '<section class="card section"><h2>Bugünkü görev</h2><p>'+plan.minutes+' dakika · '+
  (!plan.steps.length?'Bugün için uygun içerik bulunamadı.':done?'Bugünkü görevini tamamladın.':summary)+'</p>'+
  (done?'':'<button class="primary" id="startDaily">'+(plan.index?'Göreve devam et':'Göreve başla')+'</button>')+
  '<p id="dailyError" role="status"></p></section>';
}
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
    const words=sentence?item.back.split(/\s+/):[];
    const slot=sentence?words.reduce((best,w,i)=>w.length>words[best].length?i:best,0):0;
    const answer=sentence?words[slot]:item.back;
    const prompt=sentence?words.map((w,i)=>i===slot?'____':w).join(' '):item.front;
    dialog.innerHTML='<h2>Bugünkü görev · '+(plan.index+1)+'/'+plan.steps.length+'</h2><p>'+
     (sentence?'Eksik kelimeyi söyle':step.kind==='review'?'Anlamını hatırla':'Kelimeyi öğren')+'</p><h3>'+escape(prompt)+'</h3>'+
     (sentence?'<p>'+escape(item.front)+'</p>':'')+'<div data-answer></div><button data-stop>Ara ver</button>';
    dialog.querySelector('[data-stop]').onclick=()=>dialog.close();
    const panel=dialog.querySelector('[data-answer]');
    function reveal(){
     panel.innerHTML='<p><strong>'+escape(answer)+'</strong></p><button data-ok class="primary">'+(step.kind==='new'?'Öğrendim':'Bildim')+'</button> <button data-miss>Tekrar çalışacağım</button>';
     function finish(ok){
      if(user!==account||plan.day!==dayNumber(new Date())){dialog.close();return}
      const set=starterSets.find(s=>s.id===step.source);
      if(set)updateProgress(account,set,item,ok);
      noteMistake(account,item,ok,true,step.source);
      plan.index++;save();next();
     }
     panel.querySelector('[data-ok]').onclick=()=>finish(true);
     panel.querySelector('[data-miss]').onclick=()=>finish(false);
    }
    if(step.kind==='new')reveal();
    else{panel.innerHTML='<button class="primary">Yanıtı göster</button>';panel.firstChild.onclick=reveal}
   }
   next();
  },message=>{if(start.isConnected){start.disabled=false;$('dailyError').textContent=message}});
 };
}
