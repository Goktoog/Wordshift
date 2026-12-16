import {answerSound,tileSound} from '../ui/feedback.js';
import {user,save} from '../core/state.js';
import {escape,shuffle} from '../core/utils.js';
import {audioControl} from './speech.js';

const lessons=[
 ['Kafede ilk siparişin','coffee=kahve|tea=çay|water=su|please=lütfen','A coffee, please.','Müşteri ne sipariş etti?','Kahve|Çay|Su','🥛','Bardaktaki suyu kibarca sipariş et.','A water, please.','coffee','Bugün İngilizce bir içecek sipariş ettin.'],
 ['Biriyle tanış','hello=merhaba|name=isim|my=benim|please=lütfen','Your name, please.','Karşındaki kişi neyi soruyor?','Adını|Yaşını|Adresini','👋','Adının Deniz olduğunu söyle.','My name is Deniz.','your','Bugün İngilizce kendini tanıttın.'],
 ['Fiyatını sor','price=fiyat|much=çok|this=bu|tea=çay','The tea is two euros.','Çayın fiyatı ne kadar?','İki avro|Bir avro|Üç avro','🏷️','Elindeki ürünün fiyatını sor.','How much is this?','many','Bugün İngilizce fiyat sordun.'],
 ['Saati söyle','time=saat|three=üç|five=beş|at=saatinde','The shop opens at five.','Dükkân saat kaçta açılıyor?','Beşte|Üçte|İkide','🕒','Saatin üç olduğunu söyle.',"It is three o'clock.",'at','Bugün İngilizce saat söyledin.'],
 ['Yolunu bul','station=istasyon|left=sol|right=sağ|where=nerede','Turn left at the station.','İstasyonda ne yapmalısın?','Sola dönmeliyim|Sağa dönmeliyim|Beklemeliyim','🚉','İstasyonun yerini sor.','Where is the station?','when','Bugün İngilizce yol sordun.'],
 ['Alışveriş yap','buy=satın almak|bread=ekmek|one=bir|please=lütfen','One bag, please.','Müşteri ne istiyor?','Bir poşet|Bir bilet|Bir çay','🥖','Bir somun ekmek iste.','One loaf of bread, please.','tea','Bugün İngilizce alışveriş yaptın.'],
 ['Haftanın kısa tekrarı','water=su|station=istasyon|time=saat|price=fiyat','The train leaves at three.','Tren ne zaman kalkıyor?','Üçte|Beşte|Birde','🚉','İstasyonda bir şişe su iste.','A bottle of water, please.','bread','Bu hafta tanıştın, sipariş verdin, fiyat, saat ve yol sordun.']
];
const dayOf=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000};
export function pathCard(a){
 const p=a.a1Path||{};
 if((a.level!=='A1'&&!a.a1Path)||p.completed>=7)return '';
 const n=p.completed||0,locked=p.day===dayOf();
 return '<section class="card section"><p class="eyebrow">A1 · İLK YEDİ GÜN</p><h2>'+ (n+1)+'. gün · '+lessons[n][0]+'</h2><p>'+ (locked?'Bir sonraki ders yarın açılır.': 'Yaklaşık 3 dakika · Kelimeleri tanı, dinle ve kendin söyle.')+'</p>'+ (locked?'':'<button class="primary" id="startA1">Derse başla →</button>')+'</section>';
}
export function openPath(refresh){
 const a=user;if(!a||!pathCard(a)||a.a1Path?.day===dayOf())return;
 const p=a.a1Path||={completed:0,stage:0};
 const [title,vocab,line,q,answers,icon,instruction,phrase,distractor,outcome]=lessons[p.completed];
 const dlg=document.createElement('dialog');dlg.className='goal-dialog lesson-window';dlg.setAttribute('aria-label',title);document.body.append(dlg);
 dlg.addEventListener('close',()=>{dlg.remove();if(user===a)refresh?.()},{once:true});
 function render(){
  dlg.innerHTML='<div class="top"><h2>'+title+'</h2><button aria-label="Kapat" data-close>×</button></div><p class="muted">Gün '+(p.completed+1)+' / 7 · Adım '+(p.stage+1)+' / 3</p><section class="window-scroll"></section><footer class="window-actions"></footer>';
  dlg.querySelector('[data-close]').onclick=()=>dlg.close();
  const body=dlg.querySelector('section'),footer=dlg.querySelector('footer');
  function advance(){p.stage++;save();render()}
  if(p.stage===0){
   body.innerHTML=vocab.split('|').map(pair=>{const [en,tr]=pair.split('=');return '<div class="row"><span class="spoken-line"><strong>'+en+'</strong>'+audioControl(en)+'</span><span>'+tr+'</span></div>'}).join('');
   footer.innerHTML='<button class="primary" data-next>Dinlemeye geç</button>';
   footer.querySelector('[data-next]').onclick=advance;return;
  }
  if(p.stage===1){
   const speaker=['Müşteri','Görevli','Satıcı','Mağaza görevlisi','Yol gösteren kişi','Müşteri','İstasyon görevlisi'][p.completed];
   body.innerHTML='<div class="lesson-dialogue"><strong>'+speaker+':</strong><div class="spoken-line"><span lang="en">'+line+'</span>'+audioControl(line)+'</div></div><h3>'+q+'</h3><div class="actions"></div><p role="status"></p>';
   const options=answers.split('|');footer.append(body.querySelector('.actions'));
   for(const value of shuffle(options)){const b=document.createElement('button');b.textContent=value;footer.querySelector('.actions').append(b);b.onclick=()=>{
    answerSound(value===options[0]);
    if(value===options[0])advance();else{b.disabled=true;body.querySelector('p[role=status]').textContent='Bir daha dinle ve tekrar dene.'}
   }}return;
  }
  const words=phrase.replace(/[.,?]/g,'').split(' '),chosen=[];
  const picture=p.completed===0?'<span role="img" aria-label="Bir bardak su" style="display:inline-block;width:52px;height:62px;border:3px solid #87bed8;border-radius:4px 4px 13px 13px;background:linear-gradient(176deg,transparent 29%,#72d2f0 30%,#349cc9 90%);box-shadow:inset 5px 0 0 #ffffff45"></span>':'<span style="font-size:3rem" aria-hidden="true">'+icon+'</span>';
  body.innerHTML=picture+'<h3>'+instruction+'</h3><div class="spoken-line"><div class="actions" data-line role="group" aria-label="Kurduğun cümle"></div><span data-line-audio></span></div><div class="actions" data-words></div><div class="actions"><button data-clear>Temizle</button><button class="primary" data-check>Kontrol et</button></div><p role="status"></p>';
  footer.append(body.querySelector('[data-clear]').parentElement);
  function sync(){
   const line=body.querySelector('[data-line]');
   line.replaceChildren();
   if(!chosen.length)line.textContent='…';
   for(const source of chosen){
    const tile=document.createElement('button');
    tile.type='button';tile.textContent=source.textContent;
    tile.setAttribute('aria-label',source.textContent+' kelimesini çıkar');
    tile.onclick=()=>{
     tileSound();chosen.splice(chosen.indexOf(source),1);
     source.disabled=false;sync();source.focus();
    };
    line.append(tile);
   }
   const draft=chosen.map(b=>b.textContent).join(' ');
   body.querySelector('[data-line-audio]').innerHTML=audioControl(draft);
   footer.querySelector('[data-clear]').disabled=!chosen.length;
   footer.querySelector('[data-check]').disabled=!chosen.length;
   body.querySelector('p[role=status]').textContent='';
  }
  for(const w of shuffle([...words,distractor])){const b=document.createElement('button');b.textContent=w;body.querySelector('[data-words]').append(b);b.onclick=()=>{tileSound();chosen.push(b);b.disabled=true;sync()}}
  footer.querySelector('[data-clear]').onclick=()=>{tileSound();for(const source of chosen)source.disabled=false;chosen.length=0;sync();body.querySelector('[data-words] button').focus()};
  footer.querySelector('[data-check]').onclick=()=>{
   if(chosen.map(b=>b.textContent).join(' ').toLowerCase()!==words.join(' ').toLowerCase()){
    answerSound(false);body.querySelector('p[role=status]').textContent='Bu sırayı tekrar dene. Örnek: '+phrase;return;
   }
   answerSound(true);p.completed++;p.stage=0;p.day=dayOf();save();
   dlg.innerHTML='<h2>'+escape(outcome)+'</h2><div class="spoken-line"><p>'+phrase+'</p>'+audioControl(phrase)+'</div><footer class="window-actions"><button class="primary" data-finish>Tamam</button></footer>';dlg.querySelector('[data-finish]').onclick=()=>dlg.close();
  };sync();
 }
 render();dlg.showModal();
}
