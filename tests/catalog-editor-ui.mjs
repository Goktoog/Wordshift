import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {Window} from 'happy-dom';

registerHooks({load(url,ctx,next){
 if(url.endsWith('/services/cloud.js'))return {shortCircuit:true,format:'module',source:
  "export const client=async()=>({rpc:globalThis.catalogRpc});export const SITE_URL='https://example.test/';export const queueCloud=()=>{},loadCloud=()=>{},flushCloud=()=>{},uploadImage=()=>{},resetCloud=()=>{};"};
 return next(url,ctx);
}});
const w=new Window({url:'https://example.test/',settings:{disableJavaScriptEvaluation:true,disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
Object.assign(globalThis,{window:w,document:w.document,history:w.history,localStorage:w.localStorage,confirm:()=>true});
document.write(readFileSync(new URL('../frontend/index.html',import.meta.url),'utf8').replace(/<script[^>]*>[\s\S]*?<\/script>/g,''));
const {starterSets}=await import('../frontend/src/data/starter-sets.js');
const {go}=await import('../frontend/src/core/router.js');
const {setUser,current}=await import('../frontend/src/core/state.js');
const db={sets:starterSets.slice(0,2).map(s=>({...s,revision:'v1',items:s.items.slice(0,2)})),sentences:[]};
starterSets.splice(0,starterSets.length,...structuredClone(db.sets));
let admin=false;
globalThis.catalogRpc=async(name,args)=>{
 if(name==='wordshift_user_profile')return {data:[{is_admin:admin}]};
 if(name==='wordshift_catalog_sync'||name==='wordshift_catalog')return {data:structuredClone(db)};
 const set=db.sets.find(s=>s.id===args.set_key);
 if(name==='wordshift_catalog_add')set.items.push({...args.entry,id:args.item_key});
 else if(name==='wordshift_catalog_edit'){
  const i=set.items.findIndex(x=>x.id===args.item_key);
  assert.deepEqual(args.previous,set.items[i]);
  if(args.changes)Object.assign(set.items[i],args.changes);else set.items.splice(i,1);
 }else throw Error(name);
 return {};
};
const q=s=>document.querySelector(s),flush=()=>new Promise(r=>setTimeout(r,0));
setUser({id:'account',name:'Ada',level:'A1',sets:[],stats:{total:0,correct:0}});
go('starter',db.sets[0].id);await flush();assert.equal(q('[data-add]'),null);
admin=true;go('starter',db.sets[0].id);await flush();q('[data-add]').click();
const form=()=>q('#archiveEditor');
form().querySelector('[name=front]').value='harbor';form().querySelector('[name=back]').value='liman';
await form().onsubmit({preventDefault(){}});await flush();
assert.equal(q('#catalogDialog').open,false);assert.equal(q('#search').value,'harbor');
assert.equal(current().items.at(-1).front,'harbor');assert.equal(db.sets[1].items.length,2);
const stale=current();
q('[data-edit]').click();form().querySelector('[name=back]').value='liman bölgesi';
await form().onsubmit({preventDefault(){}});await flush();assert.match(q('#contentList').textContent,/liman bölgesi/);
q('[data-edit]').click();q('[data-new-sense]').click();
assert.equal(form().querySelector('[name=front]').value,'harbor');assert.equal(form().querySelector('[name=back]').value,'');
form().querySelector('[name=back]').value='barındırmak';await form().onsubmit({preventDefault(){}});await flush();
const senses=current().items.filter(x=>x.front==='harbor');assert.equal(senses.length,2);assert.notEqual(senses[0].id,senses[1].id);
q('[data-del]').click();await flush();assert.equal(current().items.find(x=>x.front==='harbor').back,'barındırmak');
q('[data-del]').click();await flush();assert.equal(current().items.length,2);
const {begin}=await import('../frontend/src/features/session.js');
const state=await import('../frontend/src/core/state.js');
begin('cards',stale);assert.ok(!state.session.pool.some(x=>x.front==='harbor'));
go('starter',db.sets[0].id);await flush();
q('[data-section]').value='sentences';q('[data-section]').onchange();assert.ok(q('[data-delete-set]').hidden);
setUser({id:'guest',guest:true,name:'Misafir',level:'A1',sets:[],stats:{total:0,correct:0}});
go('starter',db.sets[1].id);await flush();assert.equal(q('[data-add]'),null);
await w.happyDOM.abort();console.log('PASS inline archive editor: scoped insert, search, edit, delete, level sentences, admin and guest controls');
