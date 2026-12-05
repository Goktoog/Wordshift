import {client} from './cloud.js';
import {starterSets} from '../data/starter-sets.js';
import {sentences} from '../data/sentences.js';

import {indexCatalog} from '../data/catalog-identity.js';

let inFlight=null,revision=null,syncEnabled=false;
function applyCatalog(data){
 starterSets.splice(0,starterSets.length,...data.sets);
 sentences.splice(0,sentences.length,...data.sentences);
 revision=data.version||null;indexCatalog(data.removed);
}
export function restoreCatalog(){
 try{
  const saved=JSON.parse(localStorage.getItem('wordshift-ready-catalog'));
  if(Array.isArray(saved?.sets)&&Array.isArray(saved?.sentences))applyCatalog(saved);
 }catch{}
}
export function loadCatalog(){
 return inFlight ||= fetchCatalog().finally(()=>{inFlight=null});
}
async function fetchCatalog(){
 const c=await client();
 let {data,error}=await c.rpc('wordshift_catalog_sync',{known_version:revision});
 if(error?.code==='PGRST202'){
  ({data,error}=await c.rpc('wordshift_catalog'));
 }
 if(error)throw Error(error.message);
 if(!data&&revision)return false;
 if(!Array.isArray(data?.sets)||!Array.isArray(data?.sentences))throw Error('Arşiv yüklenemedi.');
 applyCatalog(data);
 try{localStorage.setItem('wordshift-ready-catalog',JSON.stringify(data))}catch{}
 return true;
}
export function enableCatalogSync(){syncEnabled=true}
export function refreshBeforeStudy(run,onError){
 if(!syncEnabled||globalThis.navigator?.onLine===false)return run();
 const action=loadCatalog().then(run);
 return onError?action.catch(err=>onError(err.message)):action;
}
export async function changeCatalog(set_key,item_key,previous,changes){
 const c=await client(),{error}=await c.rpc('wordshift_catalog_edit',{set_key,item_key,previous,changes});
 if(error)throw Error(error.message);
 if(inFlight)await inFlight.catch(()=>{});
 await loadCatalog();
}

export async function addCatalogItem(set_key,item_key,entry){
 const c=await client(),{error}=await c.rpc('wordshift_catalog_add',{set_key,item_key,entry});
 if(error)throw Error(error.code==='PGRST202'?'Yeni içerik eklemek için Supabase’de WordShift 06 sorgusunu çalıştır.':error.message);
 if(inFlight)await inFlight.catch(()=>{});
 await loadCatalog();
}
