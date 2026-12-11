import {trackWeek} from './rewind-data.js';
import {trackRecall} from './pace.js';
// Yanlış bildiğim içerikler: her modda yanlış, boş veya "bilmiyorum" denen kelime/soru otomatik eklenir.
// Bir içerik MASTER_AFTER kez doğru bilinince listeden çıkar. Saf veri işlemleri: DOM veya ağ kullanmaz.
import {archiveOf,reviewItem} from '../data/catalog-identity.js';
export const MASTER_AFTER = 3, MAX_ITEMS = 500;
export const REVIEW_DELAY = 24*60*60*1000;
export const reviewDue = entry => entry.nextReview ?? ((entry.last||0)+REVIEW_DELAY);
const FIELDS = ['id','type','level','front','back','extra','sourceQuestion','questionNumber','questionImage','passageImage','source'];
export const mistakeKey = (x,source=archiveOf(x)) => source ? 'a:'+JSON.stringify([source,x.id]) : x.id ? 'i:' + x.id : 't:' + (x.front + '|' + x.back).toLocaleLowerCase('tr').slice(0, 160);
function snapshot(x,source) {
  const out = {};
  for (const f of FIELDS) if (x[f] !== undefined && x[f] !== null) out[f] = typeof x[f] === 'string' ? x[f].slice(0, 600) : x[f];
  if(source)out.archiveId=source;
  out.type ||= 'word';
  if (Array.isArray(x.options) && x.options.length <= 8) out.options = x.options.map(o => String(o).slice(0, 300));
  return out;
}
// ok: true doğru, false yanlış, null boş/bilmiyorum. countGood=false: doğru cevap sayılmaz (kartlar gibi).
// Dönüş: 'added' | 'updated' | 'good' | 'mastered' | null
export function noteMistake(user, x, ok, countGood = true,source=archiveOf(x)) {
  return recordOutcome(user,x,ok,countGood,source,true);
}
export function noteRewindAnswer(user,x,ok){
  return recordOutcome(user,x,ok,true,archiveOf(x),false);
}
function recordOutcome(user,x,ok,countGood,source,includeInReport){
  if (!user || !x || typeof x.front !== 'string' || !x.front || typeof x.back !== 'string') return null;
  if(countGood&&includeInReport)trackRecall(user,x,source,ok);
  const list = user.mistakes ||= {}, key = mistakeKey(x,source);
  if(includeInReport)trackWeek(user,x,source,key,countGood?ok:undefined);
  const legacy='i:'+x.id;
  if(source&&list[legacy]&&archiveOf(list[legacy].item)===source&&!list[key]){
    list[key]=list[legacy];list[key].item.archiveId=source;delete list[legacy];
  }
  const entry=list[key];
  const eligible=x.type==='word'&&source!=='sentence-duel';
  const recalls=user.wordRecalls||={};
  const remember=(stage)=>{
    const row={stage,nextReview:Date.now()+REVIEW_DELAY*[1,3,7,14,30][Math.min(4,stage)]};
    if(source){row.source=source;row.id=x.id}
    else row.item=snapshot(x);
    recalls[key]=row;
  };
  if(eligible&&ok!==true)delete recalls[key];
  if(eligible&&ok===true&&countGood&&!entry){
    const previous=recalls[key];
    if(!previous||Date.now()>=previous.nextReview)remember(previous?previous.stage+1:0);
  }
  if (ok === true) {
    if (!entry || !countGood) return null;
    if(Date.now()<reviewDue(entry))return null;
    entry.good = (entry.nextReview===undefined?0:(entry.good||0))+1;
    entry.nextReview=Date.now()+REVIEW_DELAY*(entry.good===1?3:7);
    if (entry.good >= MASTER_AFTER) { delete list[key]; if(eligible)remember(3); return 'mastered'; }
    return 'good';
  }
  if (entry) { entry.wrong = (entry.wrong || 0) + 1; entry.last = Date.now(); entry.good=0; entry.nextReview=entry.last+REVIEW_DELAY; return 'updated'; }
  list[key] = { item: snapshot(x,source), wrong: 1, good: 0, last: Date.now(), nextReview:Date.now()+REVIEW_DELAY };
  const keys = Object.keys(list);
  if (keys.length > MAX_ITEMS) for (const k of keys.sort((a, b) => list[a].last - list[b].last).slice(0, keys.length - MAX_ITEMS)) delete list[k];
  return 'added';
}
export const removeMistake = (user, key) => { if (user?.mistakes) delete user.mistakes[key]; };
export const mistakeEntries = user => Object.entries(user?.mistakes || {}).map(([key,e])=>({...e,good:e.nextReview===undefined?0:e.good,key,item:reviewItem(e.item)})).filter(e=>e.item).sort((a, b) => (b.last || 0) - (a.last || 0));
// Çalışma modlarına verilebilen sanal set (başlangıç setleri gibi herkese açık kaynak sayılır).
export const mistakeSet = user => ({id: 'mistakes', name: 'Yanlış bildiklerim', description: '', items: mistakeEntries(user).map(e => ({...e.item,...(archiveOf(e.item)?{archiveId:archiveOf(e.item)}:{})})), publicSource: true, ownerId: 'me', mistakes: true});
