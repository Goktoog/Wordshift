import {client} from './cloud.js';
import {starterSets} from '../data/starter-sets.js';
import {sentences} from '../data/sentences.js';

let sequence=0;
function applyCatalog(data){
 starterSets.splice(0,starterSets.length,...data.sets);
 sentences.splice(0,sentences.length,...data.sentences);
}
export function restoreCatalog(){
 try{
  const saved=JSON.parse(localStorage.getItem('wordshift-ready-catalog'));
  if(Array.isArray(saved?.sets)&&Array.isArray(saved?.sentences))applyCatalog(saved);
 }catch{}
}
export async function loadCatalog(){
 const ticket=++sequence;
 const c=await client(),{data,error}=await c.rpc('wordshift_catalog');
 if(error)throw Error(error.code==='PGRST202'?'Hazır arşiv fonksiyonu bulunamadı. Proje README dosyasındaki “Hazır arşiv kurulumu” bölümünü kontrol et.':error.message);
 if(!Array.isArray(data?.sets)||!Array.isArray(data?.sentences))throw Error('Arşiv yüklenemedi.');
 if(ticket===sequence){
  applyCatalog(data);
  try{localStorage.setItem('wordshift-ready-catalog',JSON.stringify(data))}catch{}
 }
}
export async function changeCatalog(set_key,item_key,previous,changes){
 const c=await client(),{error}=await c.rpc('wordshift_catalog_edit',{set_key,item_key,previous,changes});
 if(error)throw Error(error.message);
 await loadCatalog();
}
