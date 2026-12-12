import {archiveItem,reviewItem} from '../data/catalog-identity.js';
import {shuffle} from '../core/utils.js';

export const calendarDay=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
const monday=day=>day-(new Date(day*86400000).getUTCDay()+6)%7;

// Only aggregates for recent weeks are kept in the learner's existing workspace.
export function trackWeek(user,item,source,key,ok,date=new Date()){
 if((item.type||'word')!=='word'||source==='sentence-duel')return;
 const day=calendarDay(date),week=monday(day),weeks=user.rewindWeeks||={};
 for(const old of Object.keys(weeks))if(Number(old)<week-14)delete weeks[old];
 const rows=weeks[week]||={},entry=rows[key]||={id:item.id,source};
 if(!source&&item.id&&!entry.ownerSet){const set=user.sets?.find(s=>s.items?.some(i=>i.id===item.id));if(set)entry.ownerSet=set.id}
 if(!source&&!entry.ownerSet)entry.item={id:item.id,type:'word',front:item.front,back:item.back,acceptedAnswers:item.acceptedAnswers,extra:item.extra,level:item.level};
 if(ok===undefined)return; // Preview cards count as studied without grading recall.
 if(ok!==true){
  entry.misses=(entry.misses||0)+1;
  const field=ok===null?'blank':'wrong';entry[field]=(entry[field]||0)+1;
  return;
 }
 entry.correct=true;
 if(!source&&!entry.learned){
  const earlier=[weeks[week-7]?.[key],weeks[week-14]?.[key]];
  if(!earlier.some(r=>r?.learned)&&(entry.first<day||earlier.some(r=>r?.first!=null)))entry.learned=day;
 }
 entry.first??=day;
}

export function buildWeek(user,date=new Date(),currentWeek=false){
 const day=calendarDay(date),start=monday(day)-(currentWeek||new Date(day*86400000).getUTCDay()===0?0:7);
 const learned=new Map(),correct=new Map(),studied=new Map(),misses=[];
 const inWeek=value=>value>=start&&value<=start+6;
 for(const [source,group] of Object.entries(user.recallDates||{})){
  for(const [id,dates] of Object.entries(group)){
   if(!dates.some(inWeek))continue;
   const item=archiveItem(source,id);
   if(!item)continue;
   const key='a:'+JSON.stringify([source,id]);
   studied.set(key,item);correct.set(key,item);
   if(inWeek(dates[1]))learned.set(key,item);
  }
 }
 for(const [key,row] of Object.entries(user.rewindWeeks?.[start]||{})){
  const item=row.source?archiveItem(row.source,row.id):row.ownerSet?user.sets?.find(s=>s.id===row.ownerSet)?.items.find(i=>i.id===row.id):row.item&&reviewItem(row.item);
  if(!item)continue;
  studied.set(key,item);
  if(row.correct||row.first!=null||row.learned)correct.set(key,item);
  if(row.learned)learned.set(key,item);
  if(row.misses)misses.push({key,item,count:row.misses,wrong:row.wrong||0,blank:row.blank||0});
 }
 misses.sort((a,b)=>b.count-a.count||a.item.front.localeCompare(b.item.front));
 return {start,studied:[...studied.values()],correct:[...correct.values()],learned:[...learned.values()],misses,hardest:misses.slice(0,10)};

}

const normalize=s=>s.trim().normalize('NFC').toLocaleLowerCase('tr');
function senses(item){
 return [item.back,...(item.acceptedAnswers||[])].flatMap(s=>s.split(/[,;/]/)).map(normalize).filter(Boolean);
}
export function weeklyQuiz(week,assigned=new Map()){
 const review=[...assigned].filter(([,side])=>side==='again').map(([item])=>item);
 const eligible=item=>assigned.get(item)!=='known';
 const deck=new Set([...review,...week.hardest.filter(row=>eligible(row.item)).map(row=>row.item)]);
 const familiar=shuffle([...new Set([...week.learned,...week.correct])].filter(item=>eligible(item)&&!deck.has(item)));
 for(const item of familiar.slice(0,Math.max(3,Math.ceil(deck.size/2))))deck.add(item);
 for(const item of shuffle(week.studied.filter(eligible))){
  if(deck.size>=10)break;
  deck.add(item);
 }
 return shuffle(deck.size?[...deck]:week.studied.slice());
}
export function rewindOptions(item,week,fallback){
 const answers=[item.back],used=new Set(senses(item));
 const front=normalize(item.front);
 for(const other of fallback){
  if(normalize(other.front)===front)for(const sense of senses(other))used.add(sense);
 }
 function add(pool){
  for(const other of pool){
   if(answers.length===4)return;
   const meanings=senses(other);
   if(!meanings.length||normalize(other.front)===front||meanings.some(x=>used.has(x)))continue;
   answers.push(other.back);for(const sense of meanings)used.add(sense);
  }
 }
 add(shuffle(week.hardest.map(r=>r.item)));add(shuffle(week.misses.map(r=>r.item)));
 add(shuffle(week.studied));
 if(answers.length<4)add(shuffle(fallback.filter(i=>i.type==='word')));
 return shuffle(answers);
}
