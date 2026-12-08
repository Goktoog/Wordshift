import {archiveOf} from '../data/catalog-identity.js';
import {countWord,finishDay} from './daily-streak.js';
import {refreshBeforeStudy} from '../services/catalog.js';
import { drawingWords } from '../games/drawing-words.js';
import { arcadeModes } from '../games/short-run.js';
import { botOptions } from '../games/bot-skill.js';
import { sentenceSet } from '../data/sentences.js';
import { starterSets } from './starters.js';
import { $, escape, shuffle, levels } from '../core/utils.js';
import { user, page, timer, session, save, allWords, current, setSetId, setSession, setPage, setSharedSet } from '../core/state.js';
import { modal } from '../ui/modal.js';
import { header } from '../ui/header.js';
import { toast, sound } from '../ui/feedback.js';
import { go, render } from '../core/router.js';
import { newSet } from './sets.js';
import { updateProgress, reviewItems, itemProgress } from './progress.js';
import { computeLevel, logAnswer } from './level.js';
import { noteMistake, mistakeSet } from './mistakes.js';
import { mixedQuestions, buzzerEligible } from '../games/buzzer-deck.js';
import { gameModes } from '../games/catalog.js';
export { gameModes };
export function chooseSet(m){
 if(m==='sentences'){begin(m,sentenceSet(user.level||'A1'));return}
 modal('<h2>Çalışma setini seç</h2><select name="set">'+[...user.sets,...starterSets].map(s=>'<option value="'+escape(s.id)+'">'+escape(s.name)+(s.starterSource?' · Başlangıç':'')+'</option>').join('')+'</select>'+(['runner','battle','buzzer','dungeon'].includes(m)?'<label>Zorluk</label><select name="difficulty">'+(m==='runner'?'<option value="easy">Kolay</option><option value="normal" selected>Normal</option><option value="hard">Zor</option>':botOptions())+'</select>':''),d=>{
  begin(m,[...user.sets,...starterSets].find(s=>s.id===d.get('set')),d.get('difficulty')||'normal',false,{limit:20});
 });
}
export function record(x,ok,withSound=true){
 const set=current();if(!set)return;
 if(x.type==='word'&&!set.sentenceBank&&session?.m!=='cards')countWord(user);
 const origin=set.daily?starterSets.find(s=>s.id===archiveOf(x)):null;
 updateProgress(user,origin||set,x,ok);
 if(set.daily&&session?.m!=='cards'){
  const plan=user.dailyTask,now=new Date();
  const day=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000;
  if(plan?.day===day&&set.id==='daily-'+day){
   const source=archiveOf(x);
   const i=plan.steps.findIndex((s,j)=>j>=plan.index&&s.source===source&&(s.id?s.id===x.id:user.mistakes?.[s.key]?.item?.front===x.front));
   if(i>=0){
    const [step]=plan.steps.splice(i,1);plan.steps.splice(plan.index,0,step);plan.index++;plan.answered=(plan.answered||0)+1;
    if(plan.index===plan.steps.length)finishDay(user);
   }
  }
 }
 user.stats.total++;user.stats.correct+=ok?1:0;if(ok)user.xp+=10;
 noteMistake(user,x,ok,session?.m!=='cards',set.starterSource?set.id:undefined);
 const up=logAnswer(user,x,ok,session?.m==='cards'?'card':'checked');
 user.level=computeLevel(user);
 save();header();if(withSound)sound(ok);
 if(up)toast('🎉 Seviye atladın: '+up.from+' → '+up.to);
}
// Kelime blokları gibi oyunlarda yanlış deneme: ilerleme kaydını bozmadan sadece seviye kanıtına yazılır.
export function levelMiss(x){
 if(session?.m==='cards')return;
 logAnswer(user,x,false);noteMistake(user,x,false,true,current()?.starterSource?current().id:undefined);save();
}
export function skipItem(x){updateProgress(user,current(),x,null);session.skipped++;save()}
export function returnToSet(){const s=current();if(s?.mistakes){go('mistakes');return}go(s?.starterSource?'starter':s?.publicSource?'shared':'detail',s?.starterSource?s.id:s?.publicSource?{owner:s.ownerId,id:s.id}:s?.id)}
export function begin(m,set,difficulty='normal',onlyReview=false,settings={}){
 if(!set)return;
 if(!set.daily&&(set.starterSource||set.mistakes||set.sentenceBank||m==='sentences')){
  const owner=user,origin=page;
  return refreshBeforeStudy(()=>{
   if(owner!==user||origin!==page)return;
   const fresh=set.starterSource?starterSets.find(s=>s.id===set.id):set.mistakes?mistakeSet(user):set.sentenceBank?sentenceSet(set.name.split(' · ').pop()):set;
   if(!fresh){toast('Bu hazır set arşivden silindi.');return}
   start(m,fresh,difficulty,onlyReview,settings);
  },toast);
 }
 return start(m,set,difficulty,onlyReview,settings);
}
function start(m,set,difficulty,onlyReview,settings){
 if(m==='sentences'&&!set.sentenceBank){
  const namedLevel=set.name?.toUpperCase().match(/\b([ABC][12])\b/)?.[1];
  const counts=new Map();
  for(const item of set.items)if(levels.includes(item.level))counts.set(item.level,(counts.get(item.level)||0)+1);
  const level=namedLevel||[...counts].sort((a,b)=>b[1]-a[1])[0]?.[0]||user.level||'A1';
  set=sentenceSet(level);
  settings={...settings,content:'all'};
 }
 let source=onlyReview?reviewItems(user,set):set.items;
 const filter=settings.content||'all';
 if(filter==='questions')source=source.filter(x=>x.type!=='word');
 else if(filter==='source-exam')source=source.filter(x=>x.sourceQuestion);
 else if(filter!=='all')source=source.filter(x=>x.type===filter);
 const suitable=m==='draw'?drawingWords(source,!set.starterSource&&!set.mistakes):m==='buzzer'?source.filter(buzzerEligible):['test','exam','learn'].includes(m)?source:source.filter(x=>x.type==='word');
 const ordered=m==='buzzer'?mixedQuestions(suitable,suitable.length):filter==='source-exam'?suitable.slice().sort((a,b)=>a.questionNumber-b.questionNumber):shuffle(suitable);
 const limit=Number(settings.limit)||0, pool=limit?ordered.slice(0,limit):ordered;
 if(m==='dungeon'&&(new Set(pool.map(w=>w.front)).size<4||new Set(pool.map(w=>w.back)).size<4)){toast('Zindan Düellosu için en az 4 farklı kelime ve anlam gerekli.');return}
 if(!pool.length){toast(onlyReview?'Tekrar edilecek uygun içerik yok.':'Bu içerik seçimiyle bu modda çalışılacak öğe yok. Kelimeler veya Tüm içerikler seçimini dene.');return}
 clearInterval(timer);setSharedSet(set.publicSource?set:null);setSetId(set.id);
 // Keep browser Back pointing to the actual source set.
 history.pushState(settings.origin|| (set.mistakes?{page:'mistakes'}:gameModes.includes(m)?{page:'games'}:{page:set.starterSource?'starter':set.publicSource?'shared':'detail',arg:set.starterSource?set.id:set.publicSource?{owner:set.ownerId,id:set.id}:set.id}),'');
 setSession({m,pool,i:0,score:0,skipped:0,flip:false,difficulty,deadline:Date.now()+(filter==='source-exam'?10800000:1800000),reviewOnly:onlyReview,settings});
 setPage(gameModes.includes(m)?'play':'study');
 if(arcadeModes.includes(m)){session.lives=m==='detective'?7:3;session.pool=ordered}
 if(m==='blocks'){
  session.pool=pool.slice(0,8);
  const L=session.pool.map(x=>({x,side:'a'}));let R;
  for(let t=0;t<30;t++){R=shuffle(session.pool).map(x=>({x,side:'b'}));if(session.pool.length<2||R.every((c,i)=>c.x!==L[i].x))break}
  session.left=L;session.right=R;session.done=[];session.pick=null;
 }
 if(m==='runner')Object.assign(session,{distance:0,lives:3,gate:null,action:'jump'});
 if(m==='battle')Object.assign(session,{enemy:[],mine:[],shots:[],botShots:[],phase:'question',message:''});
 render();
}
export function opts(x){if(x.sourceQuestion)return ['A','B','C','D','E'];const options=x.options?.length?x.options:shuffle(session.pool.filter(w=>w.type==='word'&&w.id!==x.id)).slice(0,3).map(w=>w.back);return shuffle([...new Set([x.back,...options])])}
export function answerMarkup(x,typed=false){const options=opts(x);if(!x.sourceQuestion&&((typed&&x.type==='word')||(x.type==='blank'&&!x.options?.length)||options.length<2))return '<form id="answerForm"><input id="typed" required autocomplete="off" placeholder="Cevabını yaz"><button class="primary">Kontrol et</button></form>';return '<div class="choices">'+options.map((o,i)=>'<button data-answer="'+i+'">'+escape(o)+'</button>').join('')+'</div>'}
export function bindAnswer(x,callback){$('view').querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>callback(b.textContent,b));if($('answerForm'))$('answerForm').onsubmit=e=>{e.preventDefault();callback($('typed').value)}}
export const equal=(a,b)=>a.trim().toLocaleLowerCase('tr')===b.trim().toLocaleLowerCase('tr');
export function topStudy(title){return '<div class="top"><div><p class="eyebrow">'+escape(current()?.name)+'</p><h1>'+title+'</h1></div><button id="exit">'+(current()?.daily?'Göreve dön':(gameModes.includes(session?.m)||current()?.sentenceBank)&&!session?.settings?.origin?'Oyunlara dön':'Sete dön')+'</button></div>'}
export function exitBind(){$('exit').onclick=()=>{
 const origin=session?.settings?.origin;
 if(origin)go(origin.page,origin.arg);
 else if(gameModes.includes(session?.m)||current()?.sentenceBank)go('games');
 else returnToSet();
}}
export function finish(){
 clearInterval(timer);const s=session,set=current(),remaining=reviewItems(user,set);
 $('view').innerHTML=topStudy(arcadeModes.includes(s.m)?(s.m==='detective'?'Çöp adam tamamlandı':'Canların tükendi'):'Tamamlandı!')+`<div class="hero"><span class="ico">🏆</span><h1>${s.score} ${s.m==='crossing'?'güvenli geçiş':'doğru'}</h1><p class="muted">${arcadeModes.includes(s.m)?s.i:s.pool.length} içerik · ${s.skipped||0} boş · ${user.xp} toplam XP</p><div class="actions"><button class="primary" id="again">Tekrar başla</button>${remaining.length?`<button id="reviewAgain">Bilmediklerim / boşlar (${remaining.length})</button>`:''}</div></div>`;
 exitBind();$('again').onclick=()=>begin(s.m,set,s.difficulty,false,s.settings);
 if($('reviewAgain'))$('reviewAgain').onclick=()=>begin('learn',set,s.difficulty,true,{origin:s.settings?.origin});
}

export function matchesAnswer(value,item,typed=false){
 if(equal(value,item.back))return true;
 if(!typed||item.type!=='word')return false;
 const clean=text=>text.normalize('NFC').trim().toLocaleLowerCase('tr').replace(/[.,!?;:]+$/,'').trim();
 const input=clean(value);
 const verb=/\b(?:v|verb)\b|^fiil$/i.test(item.extra||'')||/ing$/i.test(item.front);

 if(!input)return false;
 return [item.back,...(item.acceptedAnswers||[])].flatMap(text=>text.split(/[,;/]/)).some(text=>{
  const meaning=clean(text);
  return input===meaning||(verb&&/m[ae]k$/.test(meaning)&&input===meaning.slice(0,-1));
 });
}
