import { starterSets } from '../data/starter-sets.js';
import { levels, shuffle } from '../core/utils.js';
import {mistakeKey} from './mistakes.js';
import { progressKey } from './progress.js';

const COVERAGE = 0.75;
export const levelIndex = level => Math.max(0, levels.indexOf(level));
export const computeLevel = user => levels[Math.max(...[user.level, user.evidenceLevel, user.placement?.level].map(levelIndex))];
const normalize = text => String(text || '').trim().toLowerCase().replace(/\s+/g, ' ');
const localDay = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
const catalogs = new Map();

function catalog(level) {
  const set = starterSets.find(s => s.id === 'starter-' + level.toLowerCase());
  if (catalogs.has(level) && catalogs.get(level).set===set) return catalogs.get(level);
  const words = new Map(), ids = new Map();
  for (const item of set?.items || []) {
    if (item.type !== 'word') continue;
    const key = normalize(item.front);
    words.set(JSON.stringify([key,normalize(item.back)]),item.id);
    ids.set(item.id,item.id);
  }
  const result = {set, words, ids};
  catalogs.set(level, result);
  return result;
}

// Older progress contains counts but no dates. Import each eligible word as a
// single exposure so a correct recall on a later day can complete it.
function mastery(user, today) {
  if (user.wordMastery) return user.wordMastery;
  const all = user.wordMastery = {};
  for (const level of levels) {
    const {set, ids} = catalog(level);
    if (!set) continue;
    const prior = user.studyProgress?.[progressKey(set)] || {};
    const log = user.promotion?.level === level ? user.promotion.attempts : user.levelLog?.[level];
    const latest = new Map((log || []).filter(entry => ids.has(entry[0])).map(entry => [entry[0], entry]));
    for (const [id, canonical] of ids) {
      const entry = latest.get(id);
      if (prior[id]?.needsReview || (entry && !entry[1])) continue;
      if (!prior[id]?.correct && !entry?.[1]) continue;
      const group = all[level] ||= {};
      const row = group[canonical] ||= {day:today, known:false, checked:false};
      if (entry?.[2] === 'checked') row.checked = true;
    }
  }
  return all;
}
export function initializeMastery(user, date = new Date()) {
  if (user.wordMastery) return false;
  mastery(user, localDay(date));
  return true;
}

export function levelProgress(user, date = new Date()) {
  const level = computeLevel(user), next = levels[levelIndex(level) + 1];
  const {ids} = catalog(level);
  const group = mastery(user, localDay(date))[level] || {};
  let learned = 0, verified = 0, pending = 0;
  for (const id of ids.keys()) {
    const word = group[id];
    if (!word) continue;
    if (!word.known) { pending++; continue; }
    learned++;
    if (word.checked) verified++;
  }
  const total = ids.size, required = Math.ceil(total * COVERAGE);
  const needVerified = levelIndex(level) >= levelIndex('B2') ? Math.min(6, required) : 0;
  return {level, next, total, required, learned, verified, pending, needVerified,
    coverage:total ? Math.floor(100 * learned / total) : 0};
}
export function logAnswer(user, item, ok, source = 'checked', date = new Date()) {
  if (item?.type !== 'word' || !levels.includes(item.level)) return null;
  const bank=catalog(item.level);
  const id=bank.ids.get(item.id) || bank.words.get(JSON.stringify([normalize(item.front),normalize(item.back)]));
  if (!id) return null;
  const today = localDay(date);
  const group = mastery(user, today)[item.level] ||= {};
  if (!ok) { delete group[id]; return null; }
  const old = group[id];
  const pendingMistake=user.mistakes?.[mistakeKey(item)]||user.mistakes?.['i:'+item.id];
  const known = !pendingMistake && Boolean(old && (old.known || today > old.day));
  group[id] = {day:Math.max(old?.day ?? today, today), known, checked:source === 'checked' || Boolean(old?.checked)};
  if (item.level !== computeLevel(user) || !known) return null;
  const p = levelProgress(user, date);
  if (!p.next || !p.required || p.learned < p.required || p.verified < p.needVerified) return null;
  user.evidenceLevel = p.next;
  user.level = p.next;
  return {from:p.level, to:p.next};
}

export const PER_LEVEL=10,PASS=8;
// Older imported lists have no topic field. Use known contexts first, then source and part of speech.
const placementTopics=new Map(Object.entries({
 travel:'airport flight journey ticket station train hotel travel passenger destination luggage accommodation itinerary departure commute navigate transit voyage',
 work:'work job company meeting salary employ employee career contract budget invest commerce revenue negotiate merger entrepreneur workforce expenditure',
 daily:'food water bread kitchen house breakfast dinner cook shop clothes bottle coat household groceries appliance furniture',
 social:'family friend mother father sister brother invite greet chat conversation colleague celebrate community friendship acquaintance empathy',
 health:'health doctor nurse sick hospital illness medicine disease symptom diagnosis prevention treatment vaccine chronic clinical immunity',
 science:'science research study experiment energy planet climate environment analysis evidence species habitat biodiversity hypothesis molecule empirical',
 education:'school teacher student class lesson read write exam library assessment curriculum literacy scholarship tuition'
}).flatMap(([topic,words])=>words.split(' ').map(w=>[w,topic])));

export function buildPlacementQuestions() {
  const out={},used=new Set();
  const all=starterSets.flatMap(set=>set.items.filter(w=>w.type==='word'&&w.front?.trim()&&w.back?.trim()));
  const answers=new Map();
  for(const w of all){
    const key=normalize(w.front);
    if(!answers.has(key))answers.set(key,new Set());
    answers.get(key).add(normalize(w.back));
  }
  for(const level of levels){
    const bank=shuffle(all.filter(w=>w.level===level));
    const groups=new Map();
    for(const w of bank){
      const key=normalize(w.front);
      const category=w.topic || w.domain || placementTopics.get(key) || w.source?.kind || 'general';
      const pos=w.extra?.match(/\((n|v|adj|adv|prep)\b/i)?.[1] || '';
      const group=[category,pos].join('/');
      if(!groups.has(group))groups.set(group,[]);
      groups.get(group).push(w);
    }
    const questions=[], choices=[...new Set(bank.map(w=>w.back))];
    const buckets=shuffle([...groups.values()]);
    while(buckets.length&&questions.length<PER_LEVEL){
      for(let i=buckets.length-1;i>=0&&questions.length<PER_LEVEL;i--){
        const bucket=buckets[i],w=bucket.pop(),key=normalize(w.front);
        if(!bucket.length)buckets.splice(i,1);
        if(used.has(key))continue;
        const wrong=shuffle(choices.filter(v=>!answers.get(key).has(normalize(v))));
        const unique=[...new Map(wrong.map(v=>[normalize(v),v])).values()].slice(0,3);
        if(unique.length<3)continue;
        used.add(key);questions.push({w,options:shuffle([w.back,...unique])});
      }
    }
    if(questions.length<PER_LEVEL)break;
    out[level]=questions;
  }
  return out;
}

// results: { A1:[true,false,...], ... } -> ulaşılan seviye
export function placementResult(results) {
  let reached = null;
  for (const l of levels) {
    const r = results[l];
    if (!r || r.length < PER_LEVEL) break;
    if (r.filter(Boolean).length >= PASS) reached = l; else break;
  }
  return reached || 'A1';
}
