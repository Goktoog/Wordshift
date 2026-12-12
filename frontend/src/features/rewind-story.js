import {escape,shuffle} from '../core/utils.js';

const pages=['Haftan','Unvanın','Kartların','Doğruların','Kalıcı tekrar','Zorlandıkların','Sıralaman','Tekrar'];
const titles=[
 {min:1,name:'Meraklı Kaşif',tone:'#79c6ae',rarity:'Yaygın'},
 {min:7,name:'Kelime Gezgini',tone:'#78bdff',rarity:'Sıra dışı'},
 {min:20,name:'Kelime Avcısı',tone:'#bc9aff',rarity:'Nadir'},
 {min:50,name:'Kelime Cambazı',tone:'#ffa371',rarity:'Epik'},
 {min:100,name:'Kelime Ustası',tone:'#f2d467',rarity:'Efsanevi'}
];
function award(n){
 const index=titles.findLastIndex(t=>n>=t.min),active=titles[Math.max(0,index)],next=titles[index+1];
 const rows=titles.map((t,i)=>'<li style="--tone:'+t.tone+'"'+(t===active?' aria-current="true"':'')+'><i></i><span>'+t.name+'</span><b>'+(titles[i+1]?t.min+'–'+(titles[i+1].min-1):t.min+'+')+'</b></li>').join('');
 return '<div class="rs-award" style="--tone:'+active.tone+'"><span class="rs-medal" aria-hidden="true">✦</span><p>Bu haftaki unvanın</p><h2>'+active.name+'</h2><small>'+active.rarity+'</small></div><aside class="rs-rarity"><strong>Unvan nadirliği</strong><ul>'+rows+'</ul><p>'+(next?next.name+' için '+(next.min-n)+' farklı kelime daha.':'En yüksek unvana ulaştın.')+'</p></aside>';
}

// Recycle four visual slots. Every word passes once before the sequence repeats.
function flyingWords(host,words){
 if(!words.length)return;
 const lanes=Math.min(4,words.length),length=Math.ceil(words.length/lanes);
 for(let lane=0;lane<lanes;lane++){
  const card=document.createElement('span');card.className='rs-fly';
  card.style.setProperty('--lane',lane);
  let cycle=0;
  function paint(){
   const item=words[cycle*lanes+lane];card.style.visibility=item?'visible':'hidden';
   card.replaceChildren();
   if(item){const en=document.createElement('b'),tr=document.createElement('small');en.textContent=item.front;tr.textContent=item.back;card.append(en,tr)}
  }
  paint();card.onanimationiteration=()=>{cycle=(cycle+1)%length;paint()};host.append(card);
 }
}

export function mountStory(dlg,week,screen,startQuiz,getRank){
 const sayings=[
  'Büyük değişiklikler küçük alışkanlıklara dayanır.',
  'Bugün öğrendiğin bir kelime, yarın kuracağın cümlenin başlangıcı olabilir.',
  'Bir kelimeyi unuttuğunda, onu yeniden öğrenmek için bir fırsatın var.',
  'Her tekrar, bir sonraki konuşmayı biraz daha kolaylaştırır.',
  'Bazen ilerleme, dün aradığın kelimenin bugün aklına gelmesidir.',
  'Bir zamanlar yabancı gelen kelimelerle bugün kendi hikâyeni anlatıyorsun.',
  'Dünkü tek bir tekrar, bugünkü cümlende yerini bulabilir.',
  'Merak ettiğin bir kelimenin peşinden git. Seni yeni bir sohbete götürebilir.',
  'Küçük bir söz dağarcığıyla da büyük bir soru sorabilirsin.'
 ];
 const saying=sayings[Math.floor(Math.random()*sayings.length)];
 const assigned=new Map(),flipped=new Set(),miss=new Map(week.misses.map(row=>[row.item,row]));
 let step=0,batch=0,selected=null,selectedButton=null;
 const collections=[null,null,week.studied,week.correct,week.learned,week.misses.map(r=>r.item)];
 function quizItems(){
  const picked=[...assigned].filter(([,v])=>v==='again').map(([item])=>item);
  const available=week.studied.filter(i=>assigned.get(i)!=='known');
  const base=new Set([...picked,...week.hardest.map(r=>r.item).filter(i=>assigned.get(i)!=='known')]);
  const familiar=week.correct.filter(i=>assigned.get(i)!=='known'&&!base.has(i));
  for(const item of shuffle(familiar).slice(0,3))base.add(item);
  for(const item of shuffle(available))if(base.size<9)base.add(item);
  return [...base];
 }
 function draw(next=step,offset=0){
  const story=dlg.querySelector('.rs-story');
  const sameSection=story && next===step && next>=2 && next<=5;
  if(next!==step)flipped.clear();
  step=next;batch=offset;selected=null;selectedButton=null;
  let body='';
  const items=collections[step]||[],chunk=items.slice(batch*9,batch*9+9);
  if(step===0)body='<div class="rs-cover"><div class="rs-flights" aria-hidden="true"></div><div class="rs-lead"><p>Tebrikler!</p><strong>'+week.studied.length+'</strong><h2>farklı kelime çalıştın.</h2></div></div>';
  if(step===1)body=award(week.studied.length);
  const sorting=step===2;
  if(step>=2&&step<=5){
   const headings=['Bu haftanın kelimeleri','Doğru cevapladıkların','Başka bir gün de hatırladıkların','Zorlandığın ve yanlış yaptığın kelimeler'];
   const empty=['','Bu hafta için kayıtlı doğru cevap yok.','Henüz iki ayrı günde doğru hatırladığın bir kelime görünmüyor.','Bu hafta için kayıtlı yanlış veya boş cevap yok.'];
   body='<h2>'+headings[step-2]+' <small>'+items.length+'</small></h2>';
   if(step===4)body+='<p class="rs-help">Bu kelimeleri en az iki ayrı günde doğru cevapladın. Aralıklı tekrar, neyi hâlâ hatırladığını gösterir.</p>';
   if(!items.length)body+='<p>'+empty[step-2]+'</p>';
   else{
    const zone=(side,label,symbol)=>sorting?'<button class="rs-zone" data-zone="'+side+'"><b aria-hidden="true">'+symbol+'</b>'+label+'<small>Buraya sürükle</small></button>':'';
    body+='<p class="rs-help">'+(sorting?'Kartı sola veya sağa sürükle. İstersen karta dokunup yanıt düğmesini kullan.':'Anlamını görmek için karta dokun.')+'</p><div class="'+(sorting?'rs-sort':'rs-review')+'">'+zone('again','Bilmiyorum','↺')+'<div class="rs-grid">'+chunk.map((item,i)=>{
     if(sorting&&assigned.has(item))return '<span class="rs-empty" aria-hidden="true"></span>';
     const r=miss.get(item);
     let note='';
     if(step===5&&r){
      const old=r.count-r.wrong-r.blank;
      note=[r.wrong&&r.wrong+' yanlış',r.blank&&r.blank+' boş',old&&old+' yanlış/boş'].filter(Boolean).join(' · ');
     }
     return '<button class="rs-card" draggable="false" data-word="'+i+'" aria-pressed="'+flipped.has(item)+'"><span class="rs-faces"><span lang="en"><b>'+escape(item.front)+'</b><small lang="tr">'+escape(note)+'</small></span><span lang="tr"><b>'+escape(item.back)+'</b><small>'+escape(note)+'</small></span></span></button>';
    }).join('')+'</div>'+zone('known','Biliyorum','✓')+'</div><div class="rs-pager">'+(batch?'<button data-prevbatch>Önceki 9</button>':'')+'<span>'+(batch*9+1)+'–'+Math.min(batch*9+9,items.length)+' / '+items.length+'</span>'+(batch*9+9<items.length?'<button data-nextbatch>Sonraki 9</button>':'')+'</div>';
   }
  }
  if(step===7){
   const n=quizItems().length;
   body='<div class="rs-ending"><span aria-hidden="true">↻</span><h2>Bir tur daha?</h2><p>'+(n?'Tekrar seçtiğin kelimeler ve haftanın zorlandığın soruları öncelikli. Senin için '+n+' kelimelik karışık bir test hazır.':'Bütün kartları biliyorum diye ayırdın. İstersen bu haftanın kelimeleriyle yeniden oyna.')+'</p><button class="primary" data-quiz>Haftayı yeniden oyna →</button></div>';
  }
  if(step===6)body='<section class="rs-finale"><p>Bir haftayı daha kapattık.</p><h2>Global XP sıralaman</h2><div data-rank role="status">Sıralama alınıyor…</div><p>Çalıştıkça XP kazanıp sıralamada yükselebilirsin.</p><div class="rs-speed"><strong><i>“'+escape(saying)+'”</i></strong><p>Her gün yalnızca birkaç dakikanı ayırarak daha iyi olabilirsin.</p></div><p>Haftaya tekrar görüşmek üzere!</p></section>';
  if(!story)screen('<div class="rs-story"><div class="rs-trail"></div><div class="rs-page"></div><div class="rs-nav"></div></div>');
  const root=story||dlg.querySelector('.rs-story');
  if(sameSection){
   const fragment=document.createElement('template');
   fragment.innerHTML=body;
   for(const selector of ['.rs-grid','.rs-pager']){
    const replacement=fragment.content.querySelector(selector);
    if(replacement)root.querySelector(selector).replaceWith(replacement);
   }
  }else{
   root.className='rs-story rs-step-'+step;
   const trail=root.querySelector('.rs-trail');
   trail.setAttribute('aria-label','Adım '+(step+1)+' / '+pages.length);
   trail.innerHTML=pages.map((_,i)=>'<i class="'+(i<=step?'lit':'')+'"></i>').join('');
   root.querySelector('.rs-page').innerHTML='<p class="rs-kicker">'+pages[step]+' · '+(step+1)+' / '+pages.length+'</p>'+body;
   root.querySelector('.rs-nav').innerHTML=(step?'<button data-back>← Geri</button>':'<span></span>')+(step<pages.length-1?'<button class="primary" data-forward>Devam et →</button>':'<button class="primary" data-done>Bitir</button>');
  }
  const q=sel=>dlg.querySelector(sel),bind=(sel,fn)=>{const button=q(sel);if(button)button.onclick=fn};
  bind('[data-forward]',()=>draw(step+1));bind('[data-back]',()=>draw(step-1));bind('[data-done]',()=>dlg.close());
  bind('[data-prevbatch]',()=>draw(step,batch-1));bind('[data-nextbatch]',()=>draw(step,batch+1));
  bind('[data-quiz]',()=>{const pool=quizItems();startQuiz(shuffle(pool.length?pool:week.studied))});
  if(step===0)flyingWords(q('.rs-flights'),week.studied);
  if(step===6){
   const target=q('[data-rank]');
   getRank().then(n=>{
    if(!target.isConnected)return;
    target.innerHTML=n>0?'<span class="rs-hash">#</span><b>'+Number(n)+'</b>':'Henüz global sıralamada yer almıyorsun.';
   }).catch(()=>{if(target.isConnected)target.textContent='Şu anda sıralama alınamadı.'});
  }
  function mark(item,side){
   if(!sorting||!item)return;
   assigned.set(item,side);
   if(chunk.some(word=>!assigned.has(word)))return
   const remaining=items.findIndex(word=>!assigned.has(word));
   if(remaining<0){draw(step+1);return}
   const next=items.findIndex((word,i)=>i>=(batch+1)*9&&!assigned.has(word));
   draw(step,Math.floor((next<0?remaining:next)/9));
  }
  let dragging=false;
  const grid=q('.rs-grid');
  function floatCard(btn,x,y){
   const copy=document.createElement('span');copy.className='rs-drag-copy';
   copy.textContent=btn.querySelector('.rs-faces').children[Number(btn.getAttribute('aria-pressed')==='true')].querySelector('b').textContent;
   dlg.append(copy);copy.style.left=x+'px';copy.style.top=y+'px';return copy;
  }
  async function collect(btn,item,side,copy){
   if(assigned.has(item)||!btn.isConnected){copy?.remove();return}
   const box=btn.getBoundingClientRect(),zone=q('[data-zone="'+side+'"]'),dest=zone.getBoundingClientRect();
   copy||=floatCard(btn,box.left+box.width/2,box.top+box.height/2);
   const slot=document.createElement('span');
   slot.className='rs-empty';slot.setAttribute('aria-hidden','true');
   btn.replaceWith(slot);
   if(selectedButton===btn){selected=null;selectedButton=null}
   mark(item,side);
   const dx=dest.left+dest.width/2-parseFloat(copy.style.left),dy=dest.top+dest.height/2-parseFloat(copy.style.top);
   const motion=document.documentElement.dataset.motion;
   try{
    if(copy.animate&&motion!=='off'&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
     const tilt=side==='again'?-14:14;
     await copy.animate([{transform:'translate(-50%,-50%) scale(1)',opacity:1},{transform:'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) scale(.08) rotate('+tilt+'deg)',opacity:0}],{duration:motion==='reduced'?140:360,easing:'cubic-bezier(.3,.02,.75,1)',fill:'forwards'}).finished;
    }
   }finally{
    copy.remove();
   }
  }
  for(const btn of dlg.querySelectorAll('[data-word]')){
   const item=chunk[Number(btn.dataset.word)];
   btn.onclick=()=>{
    if(dragging)return;
    selected=item;selectedButton=btn;
    if(flipped.has(item))flipped.delete(item);else flipped.add(item);
    btn.setAttribute('aria-pressed',String(flipped.has(item)));

   };
   if(!sorting)continue;
   btn.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    const x=e.clientX,y=e.clientY;let ghost=null;
    btn.setPointerCapture(e.pointerId);
    function sideAt(event){
     const hit=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-zone]');
     if(hit&&dlg.contains(hit))return hit.dataset.zone;
     const dx=event.clientX-x;
     return Math.abs(dx)>=Math.min(42,grid.clientWidth*.14)?(dx<0?'again':'known'):null;
    }
    btn.onpointermove=event=>{
     if(event.pointerId!==e.pointerId||(!ghost&&Math.hypot(event.clientX-x,event.clientY-y)<8))return;
     if(!ghost){dragging=true;ghost=floatCard(btn,event.clientX,event.clientY);btn.classList.add('rs-held')}
     ghost.style.left=event.clientX+'px';ghost.style.top=event.clientY+'px';
     const side=sideAt(event);
     for(const z of dlg.querySelectorAll('[data-zone]'))z.classList.toggle('over',side===z.dataset.zone);
    };
    function end(event){
     if(event.pointerId!==e.pointerId)return;
     const side=ghost&&event.type==='pointerup'&&sideAt(event);
     btn.onpointermove=btn.onpointerup=btn.onpointercancel=btn.onlostpointercapture=null;
     btn.classList.remove('rs-held');for(const z of dlg.querySelectorAll('.over'))z.classList.remove('over');
     if(side)void collect(btn,item,side,ghost);else ghost?.remove();
     if(ghost)setTimeout(()=>{dragging=false},0);
    }
    btn.onpointerup=btn.onpointercancel=btn.onlostpointercapture=end;
   };
  }
  for(const zone of dlg.querySelectorAll('[data-zone]')){
   zone.onclick=()=>{
    const btn=selectedButton;
    if(selected&&btn)void collect(btn,selected,zone.dataset.zone);
    else q('.rs-help').textContent='Önce ortadaki kartlardan birini seç.';
   };
  }
  q('[data-forward], [data-quiz]')?.focus({preventScroll:true});
 }
 return draw;
}
