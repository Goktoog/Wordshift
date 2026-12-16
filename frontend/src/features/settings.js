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
       <label for="mail-${key}">${title}</label>
       <div><button type="button" id="mail-${key}" role="switch" aria-checked="false" aria-label="${title}" aria-describedby="help-${key}" disabled>Yükleniyor…</button></div>
       <p class="muted" id="help-${key}">${help}</p>`).join('')+'<small id="mailStatus" role="status"></small>'}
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
 {key:'comeback',title:'Kaldığın yerden devam et',help:'WordShift’e 7 gün uğramadığında, her ara için bir kez kısa bir dönüş daveti al.'}
];

async function bindMailSetting(){
 const status=$('mailStatus');
 const buttons=mailChoices.map(({key})=>({key,button:$('mail-'+key)}));
 function paint(button,on){
  button.setAttribute('aria-checked',String(on));
  button.classList.toggle('primary',on);button.textContent=on?'Açık':'Kapalı';
 }
 async function load(){
  for(const {button} of buttons)button.disabled=true;
  try{
   const c=await client();
   const {data,error}=await c.rpc('ws_read_mail_preferences');
   if(error||!data)throw error;
   status.textContent='';
   for(const {key,button} of buttons){
    paint(button,data[key]===true);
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
   for(const {button} of buttons){button.textContent='Yeniden dene';button.onclick=load}
  }finally{for(const {button} of buttons)button.disabled=false}
 }
 await load();
}
