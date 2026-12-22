import {client} from '../services/cloud.js';

const mailChoices=[
 {key:'streak',title:'Günlük seri hatırlatıcısı',help:'Bugünkü görevini henüz tamamlamadıysan seçtiğin saatte sana bir hatırlatma e-postası gönderelim.'},
 {key:'comeback',title:'Genel hatırlatıcılar',help:'Birkaç gündür WordShift’e uğramadıysan kaldığın yerden devam etmen için sana kısa bir e-posta gönderelim.'}
];

// Broad seven-segment strokes remain legible on narrow screens.
const segments=['5,2 30,2 26,7 9,7','31,3 31,24 26,21 26,9','31,27 31,49 26,43 26,31','5,50 30,50 26,45 9,45','3,27 8,31 8,43 3,49','3,3 8,9 8,21 3,24','5,26 9,23 25,23 29,26 25,29 9,29'];
const digitSegments=['012345','12','01643','01623','5612','05623','056423','012','0123456','012356'];
const places=['Saat onlar','Saat birler','Dakika onlar','Dakika birler'];
function clockFace(){
 const arrow=(i,step)=>`<button type="button" class="clock-arrow" data-place="${i}" data-step="${step}" aria-label="${places[i]} basamağını ${step===1?'artır':'azalt'}"></button>`;
 const row=(step)=>`<div class="clock-keys">${places.map((_,i)=>(i===2?'<span></span>':'')+arrow(i,step)).join('')}</div>`;
 const screen=places.map((_,i)=>(i===2?'<span class="clock-colon" aria-hidden="true"><i></i><i></i></span>':'')+
  `<svg viewBox="0 0 34 52" aria-hidden="true" data-digit>${segments.map(points=>`<polygon points="${points}"></polygon>`).join('')}</svg>`).join('');
 return row(1)+`<div class="clock-case"><div class="clock-glass">${screen}</div></div>`+row(-1);

}
function timeDigits(value){
 return String(Math.floor(value/60)).padStart(2,'0')+String(value%60).padStart(2,'0');
}
function turnDigit(value,place,step){
 const digits=Array.from(timeDigits(value),Number);
 const max=[2,digits[0]===2?3:9,5,9][place];
 digits[place]=(digits[place]+step+max+1)%(max+1);
 if(digits[0]===2)digits[1]=Math.min(3,digits[1]);
 return (digits[0]*10+digits[1])*60+digits[2]*10+digits[3];
}
// Unlock audio on the confirmation gesture. Schedule tones only after persistence succeeds.
function armAudio(){
 try{
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio||localStorage.getItem('wordshift-sound')==='off')return null;
  const ctx=new Audio();
  const ready=ctx.resume().then(()=>true,()=>false);
  return {ctx,ready};
 }catch{return null;}
}
async function finishAudio(audio,confirmed){
 if(!audio)return;
 const {ctx,ready}=audio;
 try{
  if(confirmed&&await ready){
   const start=ctx.currentTime+.02;
   for(let i=0;i<4;i++){
    const tone=ctx.createOscillator(),gain=ctx.createGain(),t=start+i*.235;
    tone.type='sine';tone.frequency.value=1046;
    gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.068,t+.01);
    gain.gain.linearRampToValueAtTime(0,t+.115);
    tone.connect(gain);gain.connect(ctx.destination);
    if(i===3)tone.onended=()=>ctx.close().catch(()=>{});
    tone.start(t);tone.stop(t+.12);
   }
   return;
  }
 }catch{/* Save and visual confirmation still work without sound. */}
 ctx.close().catch(()=>{});
}

export function mailPanel(context){
 const prefix=context==='settings'?'mail-':'setup-mail-';
 const rows=mailChoices.map(({key,title,help})=>`
  <div class="mail-preference">
   <label for="${prefix}${key}">${title}</label>
   <button type="button" class="mail-switch" id="${prefix}${key}" data-mail-key="${key}" role="switch" aria-checked="false" aria-describedby="${prefix}${key}-help" disabled>
    <span class="mail-track" aria-hidden="true"><span class="mail-thumb"></span></span>
   </button>
   <p class="muted" id="${prefix}${key}-help">${help}</p>
  </div>`).join('');
 return `<div data-mail-panel data-place-of-choice="${context}">${rows}
   <fieldset data-clock hidden style="min-width:0;border:0;padding:0;margin:1rem 0">
     <legend>Hatırlatmaları saat kaçta almak istersin?</legend>
     <div class="clock-controls"><div class="reminder-face" role="group" aria-label="Hatırlatma saati">${clockFace()}</div>
       <button type="button" class="clock-confirm">Tamam</button></div>
     <label data-zones hidden>Saat dilimi <select data-zone></select></label>
     <small data-clock-note class="muted"></small>
   </fieldset>
   <p class="notice">${context==='setup'?'İki seçeneği de kapalı bırakabilirsin. Daha sonra Ayarlar’dan değiştirebilirsin.':'Hatırlatıcıları buradan veya e-postanın altındaki bağlantıdan kapatabilirsin.'} <a href="#bilgi/posta" ${context==='setup'?'data-entry-doc':''}>Ayrıntılar</a></p>
   <small data-status role="status"></small><button type="button" data-retry hidden>Yeniden dene</button></div>`;
}

// An onboarding choice stays in memory until the final button is pressed.
// The independent switches in Settings continue to save immediately.
export async function bindMailPanel(panel,onPending=()=>{},setupDraft=null){
 const q=selector=>panel.querySelector(selector);
 const buttons=[...panel.querySelectorAll('[data-mail-key]')];
 const clock=q('[data-clock]'),zone=q('[data-zone]');
 const status=q('[data-status]'),retry=q('[data-retry]');
 const deviceZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Istanbul';
 let prefs,api,draftMinute,draftZone,busy=false,endAnimation;
 function dirty(){return !!prefs&&!clock.hidden&&(draftMinute!==prefs.minute||draftZone!==(prefs.zone||deviceZone));}
 function syncPending(){onPending(busy||dirty()?1:0);}
 function lock(locked){
  for(const b of buttons)b.disabled=locked;
  clock.disabled=locked;
  retry.disabled=locked;
  busy=locked;
  syncPending();
 }
 function render(){
  for(const b of buttons)b.setAttribute('aria-checked',String(prefs[b.dataset.mailKey]===true));
  clock.hidden=!(prefs.streak||prefs.comeback);
  const digits=timeDigits(draftMinute);
  const selected=digits.slice(0,2)+':'+digits.slice(2);
  q('.reminder-face').setAttribute('aria-label','Hatırlatma saati '+selected);
  panel.querySelectorAll('[data-digit]').forEach((el,i)=>{
   el.querySelectorAll('polygon').forEach((seg,n)=>seg.classList.toggle('lit',digitSegments[Number(digits[i])].includes(String(n))));
  });
  const savedZone=prefs.zone||deviceZone;
  const zones=[...new Set([savedZone,deviceZone])];
  zone.replaceChildren(...zones.map(value=>{
   const option=document.createElement('option');
   option.textContent=option.value=value;
   return option;
  }));
  zone.value=draftZone;
  q('[data-zones]').hidden=zones.length===1;
  q('[data-clock-note]').textContent=`${selected} · ${draftZone} · Günde en fazla bir hatırlatma`;
 }
 async function load(){
  lock(true);
  retry.hidden=true;
  status.textContent='E-posta tercihleri yükleniyor…';
  try{
   if(setupDraft){
    prefs={...setupDraft};
    draftMinute=prefs.minute;draftZone=prefs.zone||deviceZone;
    render();
    status.textContent='';
    return;
   }
   api=await client();
   const {data,error}=await api.rpc('ws_prepare_mail_preferences',{device_zone:deviceZone});
   if(error||!data)throw error;
   prefs=data;
   draftMinute=data.minute;draftZone=data.zone||deviceZone;
   render();
   status.textContent='';
  }catch{
   prefs=null;
   status.textContent='Tercihler okunamadı. Yeniden deneyebilirsin.';
   retry.hidden=false;
  }finally{
   lock(false);
   if(!prefs){buttons.forEach(b=>b.disabled=true);clock.disabled=true;}
  }
 }
 async function save(change){
  lock(true);
  status.textContent='Kaydediliyor…';
  try{
   const updated=await change();
   prefs=updated;
   if(setupDraft)Object.assign(setupDraft,prefs);
   if(!(prefs.streak||prefs.comeback)){draftMinute=prefs.minute;draftZone=prefs.zone||deviceZone;}
   render();
   retry.hidden=true;
   status.textContent=dirty()?'Saati ayarlamak için Tamam’a bas.':setupDraft?'':'Tercihin kaydedildi.';
   return true;
  }catch{
   render();
   status.textContent='Değişiklik doğrulanamadı. Tercihlerini yeniden yükle.';
   retry.hidden=false;
  }finally{ lock(false); }
 }
 for(const b of buttons)b.onclick=()=>save(async()=>{
  const category=b.dataset.mailKey;
  if(setupDraft)return {...prefs,[category]:!prefs[category]};
  const {data,error}=await api.rpc('ws55_choose_reminder',{category,wanted:!prefs[category],device_zone:deviceZone,origin:panel.dataset.placeOfChoice});
  if(error)throw error;
  return data;
 });
 const face=q('.reminder-face');
 const confirm=q('.clock-confirm');
 function stopAnimation(){
  clearTimeout(endAnimation);
  face.classList.remove('is-ringing');
 }
 function edit(){
  stopAnimation();
  render();
  syncPending();
  status.textContent=dirty()?'Saati ayarlamak için Tamam’a bas.':'';
 }
 for(const arrow of panel.querySelectorAll('[data-place]'))arrow.onclick=()=>{
  draftMinute=turnDigit(draftMinute,Number(arrow.dataset.place),Number(arrow.dataset.step));
  edit();
 };
 zone.onchange=()=>{draftZone=zone.value;edit();};
 confirm.onclick=async()=>{
  if(busy)return;
  const audio=armAudio();
  stopAnimation();
  const ok=await save(async()=>{
   if(setupDraft)return {...prefs,minute:draftMinute,zone:draftZone};
   const {error}=await api.rpc('ws_set_reminder_time',{wanted_minute:draftMinute,wanted_zone:draftZone});
   if(error)throw error;
   return {...prefs,minute:draftMinute,zone:draftZone};
  });
  const ring=Boolean(ok&&face.isConnected);
  void finishAudio(audio,ring);
  if(ring){
   void face.offsetWidth;
   face.classList.add('is-ringing');
   endAnimation=setTimeout(stopAnimation,1200);
  }
 };
 retry.onclick=load;
 await load();
}
