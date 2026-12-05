// Editor IDs are immutable. Keep the archive namespace when carrying one outside its set.
import {starterSets} from './starter-sets.js';
import {sentences} from './sentences.js';

const origins=new Map(), originalPairs=new Map(),owners=new WeakMap(), legacyIds=new Map();
const normalize=text=>String(text??'').trim().toLocaleLowerCase('tr');
const pairKey=item=>JSON.stringify([normalize(item.front),normalize(item.back)]);
let items=new Map(), setsSnapshot, sentenceSnapshot;
function remember(map,key,value){
 if(!map.has(key))map.set(key,value);
 else if(map.get(key)!==value)map.set(key,null);
}
export function indexCatalog(deleted=[]){
 items=new Map();
 function add(setId,item){
  owners.set(item,setId);
  remember(origins,item.id,setId);
  const ref=JSON.stringify([setId,item.id]);
  items.set(ref,item);
  remember(originalPairs,pairKey(item),ref);
  remember(legacyIds,JSON.stringify([item.id,pairKey(item)]),setId);
 }
 for(const set of starterSets)for(const item of set.items)add(set.id,item);
 for(const item of sentences)add('sentence-duel',item);
 for(const [setId,id] of deleted)remember(origins,id,setId);
 setsSnapshot=starterSets.slice();sentenceSnapshot=sentences[0];
}
function ready(){
 if(setsSnapshot.length!==starterSets.length||setsSnapshot.some((s,i)=>s!==starterSets[i])||sentenceSnapshot!==sentences[0])indexCatalog();
}
indexCatalog();
export function archiveOf(item){
 ready();
 return item?.archiveId||owners.get(item)||origins.get(item?.id)||(item&&legacyIds.get(JSON.stringify([item.id,pairKey(item)])))||null;
}
export function archiveItem(setId,id){
 ready();return items.get(JSON.stringify([setId,id]))||null;
}
export function reviewItem(snapshot){
 const source=archiveOf(snapshot);
 if(source)return archiveItem(source,snapshot.id);
 if(snapshot.id&&origins.has(snapshot.id))return null;
 if(!snapshot.id){
  const legacy=originalPairs.get(pairKey(snapshot));
  if(legacy)return items.get(legacy)||null;
  if(originalPairs.has(pairKey(snapshot)))return null;
 }
 return snapshot;
}
