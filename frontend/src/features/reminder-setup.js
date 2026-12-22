import { user } from '../core/state.js';
import { client } from '../services/cloud.js';
import { mailPanel, bindMailPanel } from './mail-preferences.js';

export async function readReminderStep(){
 const api=await client();
 const {data,error}=await api.rpc('ws57_reminder_state');
 if(error || typeof data?.reviewed!=='boolean' || typeof data.streak!=='boolean' ||
    typeof data.comeback!=='boolean'||!Number.isInteger(data.minute))throw error||Error('Invalid preferences');
 return data;
}

export function showReminderStep(dialog,account,initial,done){
 // A view or a dismissal never changes the saved preferences.
 dialog.dataset.step='mail';
 dialog.innerHTML=`<div class="goal-head"><div><h2 id="goalTitle" tabindex="-1">Hatırlatma ister misin?</h2>
   <p>Hangi e-postaları almak istediğini seç.</p></div><button class="goal-close" aria-label="Daha sonra">×</button></div>
   <div class="plan-track" aria-label="Son adım"><span class="filled"></span></div>
   <div class="plan-choices setup-scroll"><div class="ws-mail-setup"></div></div>
   <div class="goal-error" role="alert"></div>
   <footer class="goal-footer"><button class="goal-back">Daha sonra</button><button disabled class="goal-save primary">Kaydet ve devam et</button></footer>`;
 if(!dialog.open)dialog.showModal();
 const root=dialog.querySelector('.ws-mail-setup');
 const q=s=>dialog.querySelector(s);
 const ok=q('.goal-save'),later=q('.goal-back'),close=q('.goal-close'),error=q('.goal-error');
 const live=()=>dialog.open&&root.isConnected&&user===account;
 let saving=false;
 function preventClose(e){if(saving)e.preventDefault();}
 dialog.addEventListener('cancel',preventClose);
 function clean(){dialog.removeEventListener('cancel',preventClose);}
 dialog.addEventListener('close',clean,{once:true});
 later.onclick=close.onclick=()=>{if(!saving)dialog.close();};
 q('#goalTitle').focus();
 function finish(){
  clean();
  if(live())done();
 }
 async function load(incoming){
  ok.disabled=true;
  root.innerHTML='<p class="muted" role="status">Tercihlerin yükleniyor…</p>';
  let existing;
  try{existing=incoming||await readReminderStep();}
  catch{
   if(!live())return;
   root.innerHTML='<p role="alert">Tercihlerini yükleyemedik. Kayıtlı ayarların değişmedi.</p><button type="button" data-reload>Yeniden dene</button>';
   q('[data-reload]').onclick=()=>load();
   return;
  }
  if(!live())return;
  if(existing.reviewed){finish();return;}
  const draft={...existing};
  root.innerHTML=mailPanel('setup');
  const panel=q('[data-mail-panel]');
  let waiting=true;
  function sync(){
   ok.disabled=waiting||saving;
   ok.textContent=saving?'Kaydediliyor…':draft.streak||draft.comeback?'Kaydet ve devam et':'Kapalı tut ve devam et';
  }
  await bindMailPanel(panel,n=>{waiting=n>0;sync();},draft);
  ok.onclick=async()=>{
   if(!live()||saving||waiting)return;
   saving=true;error.textContent='';later.disabled=close.disabled=true;panel.inert=true;sync();
   try{
    const api=await client();
    if(!live())return;
    const {data,error:failure}=await api.rpc('ws57_finish_reminders',{
      expected:existing,want_streak:draft.streak,want_comeback:draft.comeback,
      wanted_minute:draft.minute,wanted_zone:draft.zone||Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Istanbul'
    });
    if(failure||!data?.reviewed||data.streak!==draft.streak||data.comeback!==draft.comeback)throw failure||Error('Invalid result');
   }catch(e){
    if(!live())return;
    saving=false;panel.inert=false;later.disabled=close.disabled=false;sync();
    if(e?.message?.includes('WS57_CHANGED')){
     error.textContent='Tercihlerin başka bir ekranda değişmiş. Güncel seçimler yükleniyor.';
     await load();
    }else error.textContent='Kaydı doğrulayamadık. Tekrar dene veya daha sonra devam et.';
    return;
   }
   saving=false;
   finish();
  };
 }
 void load(initial);
}
