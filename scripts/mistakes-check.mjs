import assert from 'node:assert/strict';
import {noteMistake,mistakeEntries,mistakeSet,removeMistake,MASTER_AFTER,MAX_ITEMS} from '../frontend/src/features/mistakes.js';
const user={};
const word={id:'a1-1',type:'word',level:'A1',front:'garden',back:'bahçe',attempts:5,correct:2};
assert.equal(noteMistake(user,word,false),'added');
assert.deepEqual(Object.keys(mistakeEntries(user)[0].item).sort(),['back','front','id','level','type']);
assert.equal(noteMistake(user,word,null),'updated');assert.equal(mistakeEntries(user)[0].wrong,2);
// Doğru cevaplar listede olmayan içeriği eklemez; kartlar doğru sayılmaz.
assert.equal(noteMistake(user,{id:'x',front:'a',back:'b'},true),null);
assert.equal(noteMistake(user,word,true,false),null);assert.equal(mistakeEntries(user)[0].good,0);
// Sadece zamanı gelen ve farklı günlerdeki doğru yanıtlar sayılır.
const clock=Date.now;
try {
 for(let stage=1;stage<=MASTER_AFTER;stage++){
  const due=mistakeEntries(user)[0].nextReview;
  Date.now=()=>due-1;
  assert.equal(noteMistake(user,word,true),null);
  Date.now=()=>due;
  assert.equal(noteMistake(user,word,true),stage===MASTER_AFTER?'mastered':'good');
 }
 assert.equal(mistakeEntries(user).length,0);
 assert.ok(Object.values(user.wordRecalls).some(r=>r.stage===3));
} finally { Date.now=clock }
// Kimliksiz (çevrimiçi) içerik ön yüz+arka yüzle eşleşir; sorular seçenekleriyle saklanır.
noteMistake(user,{front:'Jump',back:'zıplamak'},false);noteMistake(user,{front:'jump',back:'ZIPLAMAK'},false);assert.equal(mistakeEntries(user).length,1);
noteMistake(user,{id:'q1',type:'blank',front:'He ___ home.',back:'went',options:['go','went','gone']},false);
assert.deepEqual(mistakeSet(user).items.find(x=>x.id==='q1').options,['go','went','gone']);
assert.equal(mistakeSet(user).mistakes,true);
removeMistake(user,mistakeEntries(user)[0].key);assert.equal(mistakeEntries(user).length,1);
// Geçersiz içerik yok sayılır; liste sınırı korunur.
assert.equal(noteMistake(user,{front:'',back:'x'},false),null);assert.equal(noteMistake(null,word,false),null);
const big={};for(let i=0;i<MAX_ITEMS+20;i++)noteMistake(big,{id:'w'+i,front:'f'+i,back:'b'+i},false);
assert.equal(Object.keys(big.mistakes).length,MAX_ITEMS);
console.log('PASS: mistake list add/update, spaced mastery, cards guard, keys, questions, cap.');
