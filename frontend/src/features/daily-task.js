import {trackWeek} from './rewind-data.js';
import {focusedRound} from './daily-focus.js';
import {answerSound} from '../ui/feedback.js';
import {mountCard} from './flashcards.js';
import {contrastFor,contrastText} from '../data/contrast-pairs.js';
import {offerReport} from './answer-reports.js';
import {audioControl} from '../features/speech.js';
import {paceText} from './pace.js';
import {lessonFor,meaningQuiz} from './listening.js';
import {begin,matchesAnswer} from './session.js';
import {tile} from '../ui/components.js';
import {mountLetterTiles} from './letter-tiles.js';
import {gameTiles} from '../games/catalog.js';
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
 const signature=JSON.stringify([goals,account.targetLevel,account.level]);
 const old=account.dailyTask?.day===day?account.dailyTask:null;
 if(old&&!extra&&old.index===old.steps.length&&old.minutes===minutes&&[signature,JSON.stringify([goals,account.targetLevel])].includes(old.signature))return old;
 if((old?.version===4||(old?.version===3&&old.index===old.steps.length))&&old.minutes===minutes&&old.signature===signature&&!extra)return old;
 if(old?.awaitingFinish)return old;
 if(!extra&&old?.version===4&&old.index>0&&old.minutes===minutes&&old.signature===JSON.stringify([goals,account.targetLevel]))return old;
 const bonus=(old?.bonus||0)+extra;
 const prefix=old?.steps.slice(0,old.index)||[];
 const steps=[...prefix],seen=new Set(prefix.map(s=>JSON.stringify([s.source,s.id||s.key])));
 let budget=(minutes+bonus)*60-prefix.reduce((sum,s)=>sum+seconds[s.kind],0);
 // A finished pre-upgrade plan earns its full original time allowance.
 if(old&&!old.version&&old.index===old.steps.length)budget=Math.min(budget,(minutes+bonus-old.minutes)*60);
 const credit=old?.credit??(old&&!old.version&&old.index===old.steps.length?Math.max(0,old.minutes*60-prefix.reduce((sum,s)=>sum+seconds[s.kind],0)):0);
 if(old?.version>=3)budget-=credit;
 const plan={version:4,focus:old?.focus||'mixed',answered:old?.answered||0,day,signature,minutes,bonus,credit,steps,index:prefix.length};
 if(budget<seconds.review)return plan;
 const goal=goals[day%goals.length];
 const rank=Math.max(0,levels.indexOf(account.level));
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
 const focus={travel:/airport|flight|ticket|hotel|journey|train|bus|station|map|road/i,work:/office|work|business|meeting|career|desk/i,social:/friend|talk|chat|meet|party|family/i,'yokdil-fen':/research|energy|species|cell|experiment|reaction|water|heat|plant/i,yds:/author|text|book|read|reason/i,yokdil:/research|study|result|sample/i}[goal];
 const topic=goal==='yokdil'?'yokdil-fen':goal==='other'||!goal?'daily':goal;
 function relevance(item){
  const lesson=lessonFor(item);
  if(lesson?.goal===topic)return 3;
  if(focus?.test(item.back))return 2;
  return lesson?1:0;
 }
 const pool=rotated(sentences.filter(i=>i.level===level),day).sort((a,b)=>relevance(b)-relevance(a));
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
 const blocked=new Set(mistakeEntries(account).map(e=>JSON.stringify([archiveOf(e.item),e.item.id||e.key])));
 const sources=[...new Set([exam,standard])].filter(Boolean);
 for(const set of sources){
  const candidates=rotated(set.items.filter(i=>i.type==='word'&&i.level===level),day);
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
   if(item.level===level&&item.type==='word'&&itemProgress(account,set,item).attempts&&!blocked.has(JSON.stringify([set.id,item.id])))add(item,'practice');
  }
  if(budget<seconds.practice)break;
 }
 return plan;
}
export function dailyCard(account){
 const plan=planFor(account);
 const rows=[];
 for(const [kind,title] of [['review','Zamanı gelen tekrarlar'],['new','Yeni kelimeler'],['practice','Pekiştirme'],['sentence','Cümle çalışması']]){
  const entries=plan.steps.filter(s=>s.kind===kind&&resolve(account,s));
  if(!entries.length)continue;
  const text=kind==='review'?'Oyun ve çalışmalarda karşılaştığın, tekrar zamanı gelen kelimeler.':kind==='new'?([...new Set(entries.map(e=>starterSets.find(s=>s.id===e.source)?.name||'Hazır'))].join(', '))+' arşivinden henüz çalışmadığın kelimeler.':kind==='practice'?'Tanıştığın kelimeleri ipucunu açmadan yeniden çöz.':'Seviyene uygun cümlelerde eksik kelimeyi bul.';
  const sample=kind==='sentence'?'':entries.slice(0,3).map(s=>resolve(account,s).front).join(' · ');
  rows.push(`<div class="mission-row"><strong>${title} <small>· ${entries.length}</small></strong><span>${escape(text)}</span>${sample?'<em lang="en">'+escape(sample)+'</em>':''}</div>`);
 }
 const done=plan.index>=plan.steps.length;
 return `<section class="card section mission"><div class="top"><h2>Bugünkü görev</h2><span class="badge">Günlük hedef · ${plan.minutes} dk</span></div>
  <p class="muted">${escape(paceText(account))}</p>
  ${done?'<p>'+(plan.steps.length?'Bugünkü görevi tamamladın.':'Bugün için uygun içerik bulunamadı.')+'</p><button id="startDaily" class="primary" data-extra>5 dakika daha çalış →</button>':`<p>Önce kelime kartlarına göz atabilir, ardından günlük kelime egzersizlerini veya bir oyunu seçebilirsin. Görevin uzunluğu günlük süre hedefine göre ayarlanır. Kendi hızında oynayabilirsin.</p>
  <div class="mission-rows">${rows.join('')}</div><button class="primary" id="startDaily">${plan.index?'Tura devam et':'Göreve başla'} →</button>`}</section><p id="dailyError" role="status"></p>`;
}
const normalize=value=>value.normalize('NFKC').trim().toLocaleLowerCase('tr').replace(/[.,!?;:]+$/,'');
const meanings=text=>text.split(/[,;/]/).map(s=>s.trim()).filter(Boolean);
const letterWord=item=>meanings(item.back).find(w=>/^[a-zçğıöşü]{3,16}$/iu.test(w)&&new Set(normalize(w)).size>1);
export function arrange(account,plan){
 if(plan.mixed){
  for(const step of plan.steps.slice(plan.index)){
   if(step.form!=='blank'||step.kind==='sentence')continue;
   const item=resolve(account,step);
   if(item&&!(step.kind==='review'&&contextPrompt(item,account.learningGoals?.includes('yokdil-fen')))){
    step.form=letterWord(item)?'letters':'choice';
   }
  }
  return;
 }
 const remaining=shuffle(plan.steps.slice(plan.index)).sort((a,b)=>Number(b.kind==='sentence')-Number(a.kind==='sentence'));
 const buckets={choice:[],typed:[],letters:[],blank:[]};
 for(const step of remaining){
  const item=resolve(account,step);if(!item)continue;
  const blank=step.kind==='sentence'||(step.kind==='review'&&step.stage%3===1&&contextPrompt(item,account.learningGoals?.includes('yokdil-fen')));
  const eligible=blank?['blank']:['choice','typed',...(letterWord(item)?['letters']:[])];
  step.form=eligible.reduce((a,b)=>buckets[a].length<=buckets[b].length?a:b);
  buckets[step.form].push(step);
 }
 const mixed=plan.steps.slice(0,plan.index),sizes=Object.fromEntries(Object.entries(buckets).map(([k,v])=>[k,v.length]));
 const used={choice:0,typed:0,letters:0,blank:0};
 while(Object.values(buckets).some(b=>b.length)){
  const forms=Object.keys(buckets).filter(k=>buckets[k].length).sort((a,b)=>(used[a]+0.5)/sizes[a]-(used[b]+0.5)/sizes[b]);
  const k=forms[0],pool=buckets[k],last=mixed.at(-1);
  const i=pool.findIndex(s=>s.id!==last?.id||s.source!==last?.source);
  mixed.push(pool.splice(Math.max(0,i),1)[0]);used[k]++;
 }
 plan.steps=mixed;plan.mixed=true;
}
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
   arrange(account,plan);save();
   const dialog=document.createElement('dialog');
   dialog.className='goal-dialog mission-game';
   dialog.setAttribute('aria-label','Bugünkü görev');
   document.body.append(dialog);
   dialog.addEventListener('close',()=>{dialog.remove();if(user===account&&page==='home')refresh()},{once:true});
   dialog.showModal();
   function confirmFinish(){
    if(!dialog.open||user!==account||!plan.awaitingFinish||plan.day!==dayNumber(new Date())){dialog.close();return}
    delete plan.awaitingFinish;
    plan.index=plan.steps.length;
    dialog.close();
    finishDay(account);save();
   }
   function showFinish(){
    dialog.innerHTML='<h2>Son tur tamamlandı</h2><button class="primary" data-next>Görevi bitir</button>';
    dialog.querySelector('[data-next]').onclick=confirmFinish;
   }
   function next(){
    if(user!==account||plan.day!==dayNumber(new Date())){dialog.close();return}
    let step,item;
    while(plan.index<plan.steps.length){
     step=plan.steps[plan.index];item=resolve(account,step);
     if(item&&step.kind==='review'&&step.key){
      const entry=account.mistakes?.[step.key]||account.wordRecalls?.[step.key];
      if(!entry||reviewDue(entry)>Date.now())item=null;
     }
     if(step.contrast&&!contrastFor(item))item=null;
     if(item)break;
     if(plan.index===plan.steps.length-1&&plan.answered>0){plan.awaitingFinish=true;save();showFinish();return}
     plan.index++;save();
    }
    if(!item){dialog.close();return}
    const sentence=step.kind==='sentence';
    const words=sentence?item.back.trim().split(/\s+/):[];
    const slot=sentence?words.reduce((best,w,i)=>w.length>words[best].length?i:best,0):0;
    const pair=contrastFor(item);
    const follow=step.contrast&&pair;
    const context=follow?pair[1][2].replace(new RegExp('\\b'+pair[1][0]+'\\b','i'),'____'):step.form==='blank'&&!sentence&&contextPrompt(item,account.learningGoals?.includes('yokdil-fen'));
    const letters=step.form==='letters'&&letterWord(item);
    const answer=sentence?words[slot]:context?(follow?pair[1][0]:item.front):letters||item.back;
    const prompt=context||(sentence?words.map((w,i)=>i===slot?'____':w).join(' '):item.front);
    const title=sentence||context?'Cümleyi dinle ve boşluğu tamamla':letters?'Harflerden Türkçe anlamı bul':step.form==='typed'?'Türkçe karşılığını yaz':'Türkçe anlamını seç';
    dialog.innerHTML=`<div class="top"><span class="badge">Tur ${plan.index+1} / ${plan.steps.length}</span><button data-stop>Ara ver</button></div>
     <progress aria-label="Tamamlanan tur" max="${plan.steps.length}" value="${plan.index}"></progress><div data-round class="window-scroll"></div><footer class="window-actions" data-round-footer hidden></footer>`;
    dialog.querySelector('[data-stop]').onclick=()=>dialog.close();
    const panel=dialog.querySelector('[data-round]');
    function play(){
     const lesson=sentence&&lessonFor(item);
     const shown=lesson?item.back:prompt;
     const spoken=sentence?item.back:context?context.replace(/_{2,}/g,()=>answer):shown;
     panel.innerHTML='<p class="muted">'+(lesson?'Dinle ve anlamını bul':title)+'</p><div class="spoken-line"><h2>'+escape(shown)+'</h2>'+audioControl(spoken)+'</div><div data-feedback role="status"></div><div data-controls></div>';
     const controls=panel.querySelector('[data-controls]');
     let scored=false;
     function finish(ok,typed='',expected){
      if(scored)return;
      if(user!==account||plan.day!==dayNumber(new Date())){dialog.close();return}
      scored=true;answerSound(ok);
      const set=starterSets.find(s=>s.id===step.source);
      if(!follow){
      if(set)updateProgress(account,set,item,ok);
      noteMistake(account,item,ok,true,step.source);
      if(!sentence)logAnswer(account,item,ok);
      }
      if(!ok&&!follow&&pair&&!plan.steps.some(s=>s.contrast&&s.source===step.source&&s.id===step.id)){
       plan.steps.splice(Math.min(plan.index+3,plan.steps.length),0,{source:step.source,id:step.id,key:step.key,kind:'practice',form:'choice',contrast:true});
      }
      plan.answered=(plan.answered||0)+1;
      if(plan.index===plan.steps.length-1)plan.awaitingFinish=true;else plan.index++;
      save();
      const result=panel.querySelector('[data-feedback]');
      result.className='round-result '+(ok?'correct':ok===null?'skipped':'incorrect');
      const label=ok?'✓ Doğru!':ok===null?'— Boş':'✕ Yanlış';
      result.innerHTML='<strong>'+label+'</strong><small>Doğru cevap</small><b>'+escape(expected??(lesson?lesson.focus+' → '+lesson.meaning:answer))+'</b>'+(lesson?'<p>'+escape(lesson.front)+'</p>':'');
      controls.replaceChildren();
      const footer=dialog.querySelector('[data-round-footer]');footer.hidden=false;
      footer.innerHTML='<button class="primary" data-next>'+ (plan.awaitingFinish?'Görevi bitir':'Sonraki tur →')+'</button>';
      footer.firstChild.onclick=plan.awaitingFinish?confirmFinish:next;footer.firstChild.focus({preventScroll:true});
      if(!ok&&pair)result.insertAdjacentHTML('beforeend','<p>'+escape(contrastText(follow?[pair[1],pair[0],pair[2]]:pair))+'</p>');
      if(!ok&&typed&&!sentence)offerReport(controls,item,typed);

     }
     if(!follow&&(plan.focus==='listen'||plan.focus==='write')){
      focusedRound(panel,item,sentence,lesson,plan.focus,finish);return;
     }
     if(lesson){
      meaningQuiz(controls,lesson,ok=>finish(ok));
      const skip=document.createElement('button');skip.textContent='Bilmiyorum';skip.onclick=()=>finish(null);controls.append(skip);
      return;
     }
     if(letters){
      mountLetterTiles(controls,answer,plan,step,save,finish);
     }else if(sentence||step.form==='typed'){
      controls.innerHTML='<form><label>Yanıtın<input autocomplete="off" required></label><button class="primary">Kontrol et</button></form>';
      const input=controls.querySelector('input');
      controls.querySelector('form').onsubmit=e=>{e.preventDefault();finish(sentence||context?normalize(input.value)===normalize(answer):matchesAnswer(input.value,item,true),input.value)};input.focus();
     }else{
      const pool=starterSets.flatMap(s=>s.items);
      const choices=new Set([answer]);
      if(follow)choices.add(pair[0][0]);
      for(const other of follow?[]:shuffle(pool)){
       if(other.type==='word'&&other.front!==item.front&&!meanings(other.back).some(v=>meanings(item.back).map(normalize).includes(normalize(v))))choices.add(context?other.front:other.back);
       if(choices.size===4)break;
      }
      for(const choice of shuffle([...choices])){
       const button=document.createElement('button');button.textContent=choice;
       button.onclick=()=>finish(choice===answer);controls.append(button);
      }
     }
     const skip=document.createElement('button');skip.textContent='Bilmiyorum';skip.onclick=()=>finish(null);controls.append(skip);
    }
    play();
   }
   const pending=plan.steps.slice(plan.index);
   const cards=[],seen=new Set();
   for(const step of [...pending.filter(s=>s.kind==='new'),...pending]){
    if(step.kind==='sentence')continue;
    const item=resolve(account,step),key=JSON.stringify([step.source,step.id||step.key]);
    if(item&&!seen.has(key)){cards.push(item);seen.add(key)}
   }
   function choose(){
    plan.previewDone=true;save();
    dialog.classList.add('mission-picker');
    dialog.innerHTML='<div class="top"><h2>Bugünkü kelimelerle çalış</h2><button data-close aria-label="Kapat">×</button></div><div class="window-scroll"><div class="daily-mixed"><div class="actions" role="group" aria-label="Çalışma türü"><button data-focus="mixed">Karışık</button><button data-focus="listen">Dinleme</button><button data-focus="write">Yazma</button></div><button class="primary" data-mix>Günlük kelime egzersizlerine başla</button></div><div class="mode-or">YA DA</div><div class="mission-columns"><section><h3>Çalışma modu seç</h3><div class="daily-modes" data-study></div></section><section><h3>Oyun modu seç</h3><div class="daily-modes" data-games></div></section></div></div>';
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    const preferences=dialog.querySelectorAll('[data-focus]');
    function markPreference(){
     for(const button of preferences){
      const active=button.dataset.focus===(plan.focus||'mixed');
      button.setAttribute('aria-pressed',String(active));button.classList.toggle('primary',active);
     }
    }
    markPreference();
    for(const button of preferences)button.onclick=()=>{plan.focus=button.dataset.focus;markPreference();save()};
    dialog.querySelector('[data-mix]').onclick=()=>{dialog.classList.remove('mission-picker');next()};
    dialog.querySelector('[data-study]').innerHTML=tile('✎','Öğren','Kelime anlamlarını pekiştir','learn')+tile('◎','Test','Yanıtlarını kontrol et','test')+tile('⏱','Sınav','Süreli soruları çöz','exam');
    dialog.querySelector('[data-games]').innerHTML=gameTiles();
    for(const button of dialog.querySelectorAll('[data-action]')){
     const mode=button.dataset.action,bank=mode==='sentences';
     const items=bank?pending.filter(s=>s.kind==='sentence').map(s=>resolve(account,s)).filter(Boolean):cards;
     if(!items.length){button.disabled=true;button.title='Bu görevde uygun içerik yok';continue}
     button.onclick=()=>{
      begin(mode,{id:'daily-'+plan.day,ownerId:'me',name:'Bugünkü görev',items,publicSource:true,daily:true,sentenceBank:bank},'normal',false,{origin:{page:'home'}});
      if(page!=='home')dialog.close();
     };
    }
   }
   const firstCardIndex=plan.cardIndex||0;
   function preview(){
    const pos=plan.cardIndex||0;
    if(pos>=cards.length||plan.previewDone){choose();return}
    const item=cards[pos];
    dialog.innerHTML='<p class="muted">Kelime kartları · '+(pos+1)+' / '+cards.length+'</p><div data-card class="window-scroll"></div><footer class="window-actions"><button data-skip>Kartları atla</button></footer>';
    mountCard(dialog.querySelector('[data-card]'),item,{showGuide:pos===firstCardIndex,onGrade(ok){
     answerSound(ok?true:null);
     const key=mistakeKey(item);
     trackWeek(account,item,archiveOf(item),key,undefined);
     if(!ok&&!account.mistakes?.[key]&&!account.wordRecalls?.[key])noteMistake(account,item,false,false);
     plan.cardIndex=pos+1;save();
    },onNext:preview});
    dialog.querySelector('[data-skip]').onclick=choose;
   }
   if(plan.awaitingFinish)showFinish();else preview();
  },message=>{if(start.isConnected){start.disabled=false;$('dailyError').textContent=message}});
 };
}
