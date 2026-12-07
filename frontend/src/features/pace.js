import {starterSets} from '../data/starter-sets.js';
import {levels} from '../core/utils.js';
const dayOf=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
export function trackRecall(account,item,source,ok,now=new Date()){
 if(ok!==true||!source?.startsWith('starter-')||item.type!=='word'||!item.id)return;
 const day=dayOf(now),log=account.recallDates||={};
 const group=log[source]||={},old=group[item.id];
 account.paceSince??=day;
 if(!old){group[item.id]=[day,account.wordMastery?.[item.level]?.[item.id]?.known?-1:0];return}
 if(ok&&old[0]<day&&!old[1])old[1]=day;
}
export function paceText(account,date=new Date()){
 const day=dayOf(date),lo=Math.min(...[account.level||'A1',account.targetLevel||'A1'].map(v=>Math.max(0,levels.indexOf(v))));
 const hi=Math.max(0,levels.indexOf(account.targetLevel||account.level||'A1'));
 const exams=(account.learningGoals||[]).map(x=>'starter-'+x.replace('-fen',''));
 const sets=starterSets.filter(s=>(levels.indexOf(s.name)>=lo&&levels.indexOf(s.name)<=hi)||exams.includes(s.id));
 let remaining=0,recent=0,older=0;const days=new Set();
 for(const s of sets)for(const i of s.items){
  if(i.type!=='word')continue;
  const t=account.recallDates?.[s.id]?.[i.id]?.[1];
  if(!t){if(!account.wordMastery?.[s.name]?.[i.id]?.known)remaining++;continue}
  if(t>=day-13&&t<=day){days.add(t);if(t>=day-6)recent++;else older++}
 }
 const plan='Günlük planın '+(account.dailyMinutes||10)+' dakika.';
 if(account.paceSince==null||day-account.paceSince<13)return plan+' İki haftalık tekrar geçmişin biriktikçe çalışma hızını burada göreceksin.';
 const total=recent+older;
 const summary='Son 14 günde hedef arşivinden '+total+' yeni kelime kaydını farklı bir günde tekrar hatırladın.';
 if(!remaining)return summary+' Hedef arşivindeki tüm kelime kayıtlarını tekrar hatırladın.';
 if(days.size<3||Math.min(older,recent)<1)return summary+' Süre tahmini için iki haftada da düzenli tekrar gerekiyor.';
 const fast=Math.ceil(remaining*7/Math.max(recent,older)),slow=Math.ceil(remaining*7/Math.min(recent,older));
 return summary+' Kalan '+remaining+' kelime kaydı için son iki haftanın hızlarıyla yaklaşık '+(fast===slow?fast:fast+'–'+slow)+' gün.';
}
