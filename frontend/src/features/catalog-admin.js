import {showReports} from './answer-reports.js';
import {escape,levels,uid} from '../core/utils.js';
import {sentences} from '../data/sentences.js';
import {changeCatalog,addCatalogItem} from '../services/catalog.js';
import {toast} from '../ui/feedback.js';

export function archiveControls(host,set,typeNames,refresh,redraw,initialSection){
 const cefr=levels.includes(set.name);
 host.innerHTML=(cefr?'<label>Arşiv bölümü<select data-section><option value="set">Set içeriği</option><option value="sentences">Cümle Düellosu · '+escape(set.name)+'</option></select></label>':'')+
  '<button type="button" class="primary" data-add>＋ İçerik ekle</button><button type="button" class="danger" data-delete-set>Seti sil</button>';
 const reports=document.createElement('details');reports.innerHTML='<summary>Bu setteki yanıt önerileri</summary><div></div>';host.append(reports);
 reports.ontoggle=()=>{if(reports.open)showReports(reports.lastChild,set.id)};
 const section=host.querySelector('select'),add=host.querySelector('[data-add]'),delSet=host.querySelector('[data-delete-set]');
 if(section)section.value=initialSection==='sentences'?'sentences':'set';
 const isSentence=()=>section?.value==='sentences';
 const group=()=>isSentence()?'sentence-duel':set.id;
 let busy=false;
 function labels(){add.textContent=isSentence()?'＋ Cümle ekle':'＋ Kelime veya soru ekle';delSet.hidden=isSentence()}
 if(section)section.onchange=()=>{labels();redraw()};
 labels();
 async function commit(write,done){
  if(busy)return;
  busy=true;
  try{await write();done()}catch(e){toast(e.message)}finally{busy=false}
 }
 function edit(item,senseOf=null){
  const dlg=document.getElementById('catalogDialog');
  if(busy||dlg.open)return;
  const sentence=isSentence(),key=group(),id=item?.id||uid(),pdf=!!item?.sourceQuestion;
  dlg.innerHTML='<h2 id="catalogTitle">'+escape(set.name)+' · '+(item?'İçeriği düzenle':senseOf?'Yeni anlam ekle':sentence?'Cümle ekle':'İçerik ekle')+'</h2><form id="archiveEditor"><fieldset>'+
   (!item&&!sentence&&!senseOf?'<label>Tür<select name="type">'+Object.entries(typeNames).map(([k,v])=>'<option value="'+k+'">'+escape(v)+'</option>').join('')+'</select></label>':'')+
   (!item&&!cefr?'<label>Seviye<select name="level">'+levels.map(l=>'<option>'+l+'</option>').join('')+'</select></label>':'')+
   '<label>'+(sentence?'Türkçe cümle':'Kelime veya soru')+'<textarea name="front" required></textarea></label>'+
   '<label>'+(sentence?'İngilizce cümle':pdf?'Doğru seçenek (A–E)':'Doğru cevap / anlam')+'<textarea name="back" required></textarea></label>'+
   (sentence?'<label>Geçerli alternatif dizilimler (her satıra bir cümle)<textarea name="alternatives"></textarea></label>':'<label>Açıklama<textarea name="extra"></textarea></label>'+(pdf?'':'<label>Yanlış seçenekler (her satıra bir tane)<textarea name="options"></textarea></label>'))+
   (item?.type==='word'&&!sentence?'<button type="button" data-new-sense>Bu kelimeye ayrı anlam ekle</button>':'')+
   '<div class="actions"><button type="submit" class="primary">Kaydet</button><button type="button" data-cancel>Vazgeç</button></div></fieldset><p role="status"></p></form>';
  const form=dlg.querySelector('form'),field=form.elements;
  for(const name of ['front','back','extra'])if(field[name])field[name].value=item?.[name]||'';
  if(field.alternatives)field.alternatives.value=(item?.alternatives||[]).join('\n');
  if(field.options)field.options.value=(item?.options||[]).join('\n');
  if(field.level)field.level.value=senseOf?.level||set.items[0]?.level||'B1';
  if(senseOf)field.front.value=senseOf.front;
  const addSense=dlg.querySelector('[data-new-sense]');
  if(addSense)addSense.onclick=()=>{dlg.close();edit(null,item)};
  if(item?.type==='word'&&!sentence){const reports=document.createElement('details');reports.innerHTML='<summary>Bu kelime için yanıt önerileri</summary><div></div>';dlg.append(reports);reports.ontoggle=()=>{if(reports.open)showReports(reports.lastChild,key,id)}}
  dlg.showModal();(senseOf?field.back:field.front).focus();
  dlg.oncancel=e=>{if(busy)e.preventDefault()};
  dlg.querySelector('[data-cancel]').onclick=()=>dlg.close();
  form.onsubmit=async e=>{
   e.preventDefault();if(busy)return;
   const patch={front:field.front.value.trim(),back:field.back.value.trim()};
   const status=form.querySelector('[role=status]');
   if(!patch.front||!patch.back){status.textContent='İçerik ve doğru cevap gerekli.';return}
   if(pdf&&!/^[A-E]$/.test(patch.back)){status.textContent='Doğru cevap A–E arasında olmalı.';return}
   if(field.alternatives)patch.options=field.alternatives.value.split('\n').map(x=>x.trim()).filter(Boolean);
   if(field.extra)patch.extra=field.extra.value.trim();
   if(field.options)patch.options=[...new Set(field.options.value.split('\n').map(v=>v.trim()).filter(Boolean))];
   if(!item){patch.type=field.type?.value||'word';patch.level=cefr?set.name:field.level.value}
   busy=true;field[0].disabled=true;status.textContent='Kaydediliyor…';
   try{
    if(item)await changeCatalog(key,id,item,patch);else await addCatalogItem(key,id,patch);
    dlg.close();if(host.isConnected)refresh(section?.value,item?undefined:patch.front);toast('Arşiv güncellendi.');
   }catch(err){status.textContent=err.message}finally{busy=false;field[0].disabled=false}
  };
 }
 add.onclick=()=>edit(null);
 delSet.onclick=()=>{
  if(confirm(set.name+' seti ve içindeki '+set.items.length+' kayıt herkes için kalıcı olarak silinsin mi?'))
   void commit(()=>changeCatalog(set.id,null,set.revision,null),()=>{if(host.isConnected)refresh();toast('Set silindi.')});
 };
 return {
  items:()=>isSentence()?sentences.filter(s=>s.level===set.name):set.items,
  edit,
  remove(item){
   const key=group();
   if(confirm('“'+item.front+'” ortak arşivden kalıcı olarak silinsin mi?'))
    void commit(()=>changeCatalog(key,item.id,item,null),()=>{if(host.isConnected)refresh(section?.value);toast('İçerik silindi.')});
  }
 };
}
