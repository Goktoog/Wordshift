import {starterSets} from '../data/starter-sets.js';
import {sentences} from '../data/sentences.js';
import {escape} from '../core/utils.js';
import {loadCatalog,changeCatalog} from '../services/catalog.js';

export async function openCatalog(){
 const dlg=document.getElementById('catalogDialog');
 if(dlg.open)return;
 dlg.innerHTML='<button type="button" class="catalog-close">Kapat</button><h2 id="catalogTitle">Hazır arşivi yönet</h2><p role="status">Yükleniyor…</p>';
 dlg.showModal();dlg.querySelector('button').onclick=()=>dlg.close();
 const message=dlg.querySelector('[role=status]');
 try{await loadCatalog()}catch(e){message.textContent=e.message;return}
 if(!dlg.open)return;
 message.textContent='';
 dlg.insertAdjacentHTML('beforeend','<label>Arşiv<select id="catalogSet">'+starterSets.map(s=>'<option value="'+escape(s.id)+'">'+escape(s.name)+'</option>').join('')+'<option value="sentence-duel">Cümle Düellosu</option></select></label><label>Kelime, soru veya cevap ara<input id="archiveSearch" type="search"></label><div id="archiveList"></div><form id="archiveEditor"></form>');
 const get=q=>dlg.querySelector(q),select=get('select'),search=get('[type=search]'),list=get('#archiveList'),form=get('form');
 let limit=35,busy=false;
 async function mutate(id,previous,changes){
  if(busy)return;busy=true;message.textContent='Kaydediliyor…';
  try{await changeCatalog(select.value,id,previous,changes);
   for(const option of [...select.options])if(option.value!=='sentence-duel'&&!starterSets.some(s=>s.id===option.value))option.remove();
   form.replaceChildren();draw();message.textContent='Arşiv güncellendi.';
  }catch(e){message.textContent=e.message}finally{busy=false}
 }
 function edit(item){
  const sentence=select.value==='sentence-duel',pdf=!!item.sourceQuestion;
  form.innerHTML='<label>Soru / kelime<textarea name="front" required></textarea></label><label>Doğru cevap<textarea name="back" required></textarea></label>'+
   (sentence?'':'<label>Açıklama<textarea name="extra"></textarea></label>'+(pdf?'<small>Seçenekler kaynak görselindedir. Doğru cevabı A–E arasında seç.</small>':'<label>Yanlış seçenekler (her satıra bir tane)<textarea name="options"></textarea></label>'))+
   '<button class="primary">Kaydet</button> <button type="button">Bu içeriği sil</button>';
  for(const el of form.querySelectorAll('textarea'))el.value=el.name==='options'?(item.options||[]).join('\n'):item[el.name]||'';
  form.onsubmit=e=>{e.preventDefault();const patch=Object.fromEntries(new FormData(form));
   if(pdf&&!/^[A-E]$/.test(patch.back.trim())){message.textContent='Doğru cevap A, B, C, D veya E olmalı.';return}
   patch.front=patch.front.trim();patch.back=patch.back.trim();
   if(!sentence&&!pdf)patch.options=patch.options.split('\n').map(s=>s.trim()).filter(Boolean);
   void mutate(item.id,item,patch)};
  form.querySelector('[type=button]').onclick=()=>{if(confirm('“'+item.front+'” ortak arşivden kalıcı olarak silinsin mi?'))void mutate(item.id,item,null)};
  form.querySelector('textarea').focus();
 }
 function draw(){
  const set=starterSets.find(s=>s.id===select.value);
  const q=search.value.toLowerCase().trim(),rows=(set?set.items:sentences).filter(x=>(x.front+' '+x.back).toLowerCase().includes(q));
  list.innerHTML=(set?'<button type="button" data-delete>Setin tamamını sil</button>':'')+'<p>'+rows.length+' içerik</p>'+rows.slice(0,limit).map((x,i)=>'<button class="archive-row" data-row="'+i+'">'+escape(x.front)+' <small>'+escape(x.back)+'</small></button>').join('')+(rows.length>limit?'<button data-more>Daha fazla göster</button>':'');
  list.querySelectorAll('[data-row]').forEach(b=>b.onclick=()=>edit(rows[+b.dataset.row]));
  if(set)list.querySelector('[data-delete]').onclick=()=>{if(confirm(set.name+' seti ve içindeki '+set.items.length+' içerik herkes için silinsin mi?'))void mutate(null,set.revision,null)};
  if(list.querySelector('[data-more]'))list.querySelector('[data-more]').onclick=()=>{limit+=35;draw()};
 }
 select.onchange=search.oninput=()=>{form.replaceChildren();limit=35;draw()};draw();
}
