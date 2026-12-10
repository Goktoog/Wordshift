import {showLostFire} from '../ui/lost-fire.js';
import {save} from '../core/state.js';
import {celebrateFire,fireIcon} from '../ui/campfire.js';
// A local calendar day stays one day wide across daylight-saving changes.
const dayOf=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
const target=user=>Math.max(1,Math.round((user.dailyMinutes||10)*2));
function completed(user,day){
 const task=user.dailyTask;
 return Boolean(user.studyDays?.[day]?.done||(task?.day===day&&task.steps?.length&&task.index===task.steps.length));
}
export function streakCount(user,date=new Date()){
 const today=dayOf(date);
 let last=completed(user,today)?today:today-1,count=0;
 while(completed(user,last--))count++;
 return count;
}
function update(user,complete,date){
 const day=dayOf(date);
 const days=user.studyDays||={};
 const entry=days[day]||={answers:0,done:false};
 const wasDone=entry.done;
 if(!complete)entry.answers++;
 if(complete||entry.answers>=target(user))entry.done=true;
 if(!wasDone&&entry.done){
  user.streakZone=Intl.DateTimeFormat().resolvedOptions().timeZone;
  if(!completed(user,day-1)&&day===dayOf(new Date()))celebrateFire();
 }
}
export function countWord(user,date=new Date()){update(user,false,date)}
export function finishTaskDay(user,day){
 const days=user.studyDays||={};
 (days[day]||={answers:0}).done=true;
}
export function finishDay(user,date=new Date()){update(user,true,date)}
export function streakCard(user,date=new Date()){
 const day=dayOf(date),days=user.studyDays||{};
 const count=streakCount(user,date);
 const remaining=Math.max(0,target(user)-(days[day]?.answers||0));
 const labels=['Paz','Pzt','Sal','Çar','Per','Cum','Cmt'];
 let week='';
 for(let d=day-6;d<=day;d++){
  const name=labels[new Date(d*86400000).getUTCDay()];
  week+='<span class="badge" aria-label="'+name+(completed(user,d)?' tamamlandı':' tamamlanmadı')+'">'+name+' '+(completed(user,d)?'✓':'·')+'</span>';
 }
 const power=Math.log2(1+count);
 const level=Math.min(7,count);
 const heat=count>=7?'blaze':count>=3?'glow':count?'lit':'cold';
 const sparks=count<2?'':Array.from({length:Math.min(12,Math.floor(power*1.7))},(_,i)=>'<i style="--i:'+i+'">✦</i>').join('');
 return '<section class="card section streak-stage" data-heat="'+heat+'" style="--size:'+(count?.84+(level-1)*.135:1)+'em;--heat:'+Math.max(0,(level-2)/5)+';--power:'+power+';--beat:'+Math.max(.55,2.6-power*.23)+'s"><div class="top"><h2><span class="streak-flame" aria-hidden="true">'+fireIcon(count)+sparks+'</span> <span class="streak-title">'+count+' günlük seri</span> '+(count>=7?'😎':'')+'</h2></div><div class="actions">'+week+'</div><p>'+
 (completed(user,day)?'Bugünkü hedefi tamamladın.':'Bugünkü hedefe '+remaining+' kelime kaldı. Günlük görevi bitirerek de serini sürdürebilirsin.')+'</p><small class="streak-note"><span lang="en">'+messages.en+'</span> <button data-streak-flip aria-label="Türkçeye çevir">⇄</button></small></section>';
}

const messages={en:'The longer your streak, the cooler this gets, buddy.',tr:'Serin uzadıkça burası daha havalı olacak, dostum.'};
export function lostStreak(account,date=new Date()){
 const today=dayOf(date);
 if(completed(account,today)||completed(account,today-1))return null;
 const dates=Object.keys(account.studyDays||{}).map(Number);
 if(account.dailyTask)dates.push(account.dailyTask.day);
 const last=dates.reduce((best,d)=>d<today-1&&d>best&&completed(account,d)?d:best,-1);
 if(last<0||account.lastShownStreakLoss>=last)return null;
 let count=1;
 while(completed(account,last-count))count++;
 return {last,count};
}
export function bindStreak(account){
 const lost=account&&lostStreak(account);
 if(lost&&!document.querySelector('dialog[open]')){
  showLostFire(lost.count);
  account.lastShownStreakLoss=lost.last;save();
 }
 const flip=document.querySelector('[data-streak-flip]');if(!flip)return;
 flip.onclick=()=>{
  const line=flip.previousElementSibling;
  const lang=line.lang==='en'?'tr':'en';line.lang=lang;
  line.innerHTML=messages[lang].split(' ').map((word,i)=>'<span style="--word:'+i+'">'+word+'</span>').join(' ');
  flip.setAttribute('aria-label',lang==='tr'?'İngilizceye çevir':'Türkçeye çevir');flip.classList.toggle('turned');
 };
}
