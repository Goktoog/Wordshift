import {client} from '../services/cloud.js';
import {archiveOf} from '../data/catalog-identity.js';
import {user} from '../core/state.js';
import {loadCatalog} from '../services/catalog.js';
export function offerReport(host,item,typed){
 const source=archiveOf(item);
 if(user?.guest||!typed?.trim()||typed.trim().length>160||item.type!=='word'||!source||source==='sentence-duel')return;
 const b=document.createElement('button');b.type='button';b.textContent='Bu yanıt da kabul edilmeli';host.append(b);
 b.onclick=async()=>{
  b.disabled=true;
  try{
   const db=await client(),{error}=await db.rpc('wordshift_suggest_answer',{archive_key:source,item_key:item.id,response:typed,expected_front:item.front,expected_back:item.back});
   if(error)throw error;b.textContent='Yanıtın incelemeye gönderildi';
  }catch{b.disabled=false;b.textContent='Gönderilemedi · Tekrar dene'}
 };
}
export async function showReports(host,archive,itemId){
 async function draw(id=null,approve=false){
  const db=await client(),{data,error}=await db.rpc('wordshift_review_answers',{archive_key:archive,report_id:id,approve});
  if(error)throw error;
  if(approve)await loadCatalog();
  if(!host.isConnected)return;
  host.replaceChildren();
  const rows=(data||[]).filter(r=>!itemId||r.item===itemId);
  if(!rows.length){host.textContent='Bekleyen yanıt önerisi yok.';return}
  for(const r of rows){
   const box=document.createElement('div'),line=document.createElement('p');
   line.textContent=r.front+' · '+r.meaning+' → Önerilen yanıt: '+r.answer;box.append(line);
   for(const [label,accept] of [['Kabul et',true],['Kapat',false]]){
    const b=document.createElement('button');b.type='button';b.textContent=label;box.append(b);
    b.onclick=async()=>{box.querySelectorAll('button').forEach(x=>x.disabled=true);try{await draw(r.id,accept)}catch(e){line.textContent=e.message;box.querySelectorAll('button').forEach(x=>x.disabled=false)}};
   }
   host.append(box);
  }
 }
 try{await draw()}catch(e){host.textContent=e.message}
}
