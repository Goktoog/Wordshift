// A local calendar day stays one day wide across daylight-saving changes.
const dayOf=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
const target=user=>Math.max(1,Math.round((user.dailyMinutes||10)*2));
function update(user,complete,date){
 const day=dayOf(date);
 const days=user.studyDays||={};
 const entry=days[day]||={answers:0,done:false};
 if(!complete)entry.answers++;
 if(complete||entry.answers>=target(user))entry.done=true;
}
export function countWord(user,date=new Date()){update(user,false,date)}
export function finishTaskDay(user,day){
 const days=user.studyDays||={};
 (days[day]||={answers:0}).done=true;
}
export function finishDay(user,date=new Date()){update(user,true,date)}
export function streakCard(user,date=new Date()){
 const day=dayOf(date),days=user.studyDays||{};
 const task=user.dailyTask;
 const completed=d=>Boolean(days[d]?.done||(d===task?.day&&task.steps.length&&task.index===task.steps.length));
 let last=completed(day)?day:day-1,count=0;
 while(completed(last--))count++;
 const remaining=Math.max(0,target(user)-(days[day]?.answers||0));
 const labels=['Paz','Pzt','Sal','Çar','Per','Cum','Cmt'];
 let week='';
 for(let d=day-6;d<=day;d++){
  const name=labels[new Date(d*86400000).getUTCDay()];
  week+='<span class="badge" aria-label="'+name+(completed(d)?' tamamlandı':' tamamlanmadı')+'">'+name+' '+(completed(d)?'✓':'·')+'</span>';
 }
 const power=Math.log2(1+count);
 const sparks=count<2?'':Array.from({length:Math.min(12,Math.floor(power*1.7))},(_,i)=>'<i style="--i:'+i+'">✦</i>').join('');
 return '<section class="card section streak-stage" style="--power:'+power+';--beat:'+Math.max(.55,2.6-power*.23)+'s"><div class="top"><h2><span class="streak-flame">🔥'+sparks+'</span> '+count+' günlük seri '+(count>=7?'😎':'')+'</h2></div><div class="actions">'+week+'</div><p>'+
 (completed(day)?'Bugünkü hedefi tamamladın.':'Bugünkü hedefe '+remaining+' kelime kaldı. Günlük görevi bitirerek de serini sürdürebilirsin.')+'</p><small class="streak-note"><span lang="en">'+messages.en+'</span> <button data-streak-flip aria-label="Türkçeye çevir">⇄</button></small></section>';
}

const messages={en:'The longer your streak, the cooler this gets, buddy.',tr:'Serin uzadıkça burası daha havalı olacak, dostum.'};
export function bindStreak(){
 const flip=document.querySelector('[data-streak-flip]');if(!flip)return;
 flip.onclick=()=>{
  const line=flip.previousElementSibling;
  const lang=line.lang==='en'?'tr':'en';line.lang=lang;
  line.innerHTML=messages[lang].split(' ').map((word,i)=>'<span style="--word:'+i+'">'+word+'</span>').join(' ');
  flip.setAttribute('aria-label',lang==='tr'?'İngilizceye çevir':'Türkçeye çevir');flip.classList.toggle('turned');
 };
}
