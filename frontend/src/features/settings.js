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
      ${account?.guest?'':`<label for="mailSetting">Günlük hatırlatıcılar</label>
      <div><button type="button" role="switch" aria-checked="false" aria-label="Günlük hatırlatıcılar" aria-describedby="mailHelp" id="mailSetting" disabled>Yükleniyor…</button></div>
      <p class="muted" id="mailHelp">Günlük görevin kaldığında hatırlatma, serin için motivasyon ve yeni hazır setlerden haber al.</p><small id="mailStatus" role="status"></small>`}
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

async function bindMailSetting(){
 const button=$('mailSetting'),status=$('mailStatus');
 let enabled=false;
 function paint(){
  button.setAttribute('aria-checked',String(enabled));
  button.classList.toggle('primary',enabled);
  button.textContent=enabled?'Açık':'Kapalı';
 }
 async function load(){
  button.disabled=true;
  try{
   const c=await client();
   const {data,error}=await c.rpc('ws_mail_preference');
   if(error)throw error;
   enabled=data===true;paint();status.textContent='';
   button.onclick=change;
  }catch{
   button.textContent='Yeniden dene';button.onclick=load;
   status.textContent='E-posta tercihin okunamadı.';
  }finally{button.disabled=false}
 }
 async function change(){
  button.disabled=true;
  try{
   const c=await client();
   const {error}=await c.rpc('ws_set_mail',{wanted:!enabled});
   if(error)throw error;
   enabled=!enabled;paint();status.textContent='Tercihin kaydedildi.';
  }catch{status.textContent='Tercihin kaydedilemedi. Tekrar dene.'}
  finally{button.disabled=false}
 }
 await load();
}
