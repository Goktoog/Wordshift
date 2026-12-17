import { $ } from '../core/utils.js';

import {client} from '../services/cloud.js';

export let motion = 'full';
export let soundEnabled = true;

export function applyTheme(theme = localStorage.getItem('wordshift-theme') || 'dark') {
  document.body.dataset.theme = theme;
  const button = $('theme');
  if (button) {
    button.textContent = theme === 'dark' ? '☀' : '☾';
    button.title = theme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç';
    button.ariaLabel = button.title;
  }
  const select = $('themeSetting');
  if (select) select.value = theme;
}

export function setTheme(theme, account) {
  applyTheme(theme);
  if (!account?.guest) localStorage.setItem('wordshift-theme', theme);
}

function applyMotion(mode) {
  motion = mode;
  document.documentElement.dataset.motion = mode;
}

export function initSettings() {
  applyTheme();
  const saved = localStorage.getItem('wordshift-motion');
  const systemReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  applyMotion(['full', 'reduced', 'off'].includes(saved) ? saved : systemReduced ? 'reduced' : 'full');
  soundEnabled = localStorage.getItem('wordshift-sound') !== 'off';
}

export function settings(account) {
  $('view').innerHTML = `<h1>Ayarlar</h1>
    <section class="card settings-panel">
      <label for="motionSetting">Animasyonlar</label>
      <select id="motionSetting" aria-describedby="motionHelp">
        <option value="full">Tam</option><option value="reduced">Az</option><option value="off">Kapalı</option>
      </select>
      <p class="muted" id="motionHelp">Tam mod tüm efektleri gösterir. Az modda hareketler sadeleşir. Kapalı modda yalnızca oyun için gerekli hareketler görünür.</p>
      <label for="soundSetting">Site sesleri</label>
      <select id="soundSetting"><option value="on">Açık</option><option value="off">Kapalı</option></select>
      <label for="themeSetting">Tema</label>
      <select id="themeSetting"><option value="dark">Koyu</option><option value="light">Açık</option></select>
      ${account?.guest?'':mailChoices.map(({key,title,help})=>`
       <div class="mail-preference">
        <label for="mail-${key}">${title}</label>
        <button type="button" class="mail-switch" id="mail-${key}" role="switch" aria-checked="false" aria-label="${title}" aria-describedby="help-${key}" disabled>
         <span class="mail-track" aria-hidden="true"><span class="mail-thumb"></span></span>
        </button>
        <p class="muted" id="help-${key}">${help}</p>
       </div>`).join('')+'<small id="mailStatus" role="status"></small><button type="button" id="retryMail" hidden>Yeniden dene</button>'}
    </section>`;
  if(!account?.guest)void bindMailSetting();
  const animation = $('motionSetting'), sound = $('soundSetting'), theme = $('themeSetting');
  animation.value = motion;
  sound.value = soundEnabled ? 'on' : 'off';
  theme.value = document.body.dataset.theme;
  animation.onchange = () => {
    applyMotion(animation.value);
    localStorage.setItem('wordshift-motion', motion);
  };
  sound.onchange = () => {
    soundEnabled = sound.value === 'on';
    localStorage.setItem('wordshift-sound', sound.value);
  };
  theme.onchange = () => setTheme(theme.value, account);
}

const mailChoices=[
 {key:'streak',title:'Günlük serimi hatırlat',help:'Dünkü serin devam ediyorsa ve bugün hedefine henüz ulaşmadıysan akşam bir hatırlatma al.'},
 {key:'comeback',title:'Genel hatırlatıcılar',help:'WordShift’i bir süre ziyaret etmezsem bana hatırlatma e-postası gönder.'}
];

async function bindMailSetting(){
 const status=$('mailStatus'),retry=$('retryMail');
 const buttons=mailChoices.map(({key})=>({key,button:$('mail-'+key)}));
 function paint(button,on){
  button.setAttribute('aria-checked',String(on));
 }
 async function load(){
  retry.hidden=true;status.textContent='E-posta tercihleri yükleniyor…';
  for(const {button} of buttons)button.disabled=true;
  try{
   const c=await client();
   const {data,error}=await c.rpc('ws_read_mail_preferences');
   if(error||!data)throw error;
   status.textContent='';
   for(const {key,button} of buttons){
    paint(button,data[key]===true);button.disabled=false;
    button.onclick=async()=>{
     const wanted=button.getAttribute('aria-checked')!=='true';
     button.disabled=true;
     try{
      const {error}=await c.rpc('ws_set_mail_choice',{category:key,wanted});
      if(error)throw error;
      paint(button,wanted);status.textContent='Tercihin kaydedildi.';
     }catch{status.textContent='Tercihin kaydedilemedi. Tekrar dene.'}
     finally{button.disabled=false}
    };
   }
  }catch{
   status.textContent='E-posta tercihlerin okunamadı.';
   retry.hidden=false;
  }
 }
 retry.onclick=load;
 await load();
}
