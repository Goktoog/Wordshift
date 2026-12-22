import { attachReviewQueue } from './content-reports.js';
import { go } from '../core/router.js';
import { $ } from '../core/utils.js';

import {mailPanel, bindMailPanel} from './mail-preferences.js';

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
      ${account?.guest?'':mailPanel('settings')}
    </section>
    <section class="card section ws-privacy-settings">
      <h2>Gizlilik ve hesap</h2>
      <p>${account?.guest?'Misafir ilerlemen bu tarayıcıda tutulur. Çıkış yaptığında silinir.':'Kendi çalışma verilerinin bir kopyasını indirebilir, hesap ve veri taleplerini iletebilirsin.'}</p>
      <div class="actions">
        ${account?.guest?'':'<button type="button" id="wsExport">Çalışma verilerimi indir</button>'}
        <a href="./bilgi.html#basvuru" target="_blank" rel="noopener">Veri ve hesap silme talepleri</a>
        <a href="./bilgi.html#bildirim" target="_blank" rel="noopener">İçerik bildirimi</a>
      </div>
    </section>`;
  if (!account?.guest) {
    const panel = $('view').querySelector('.ws-privacy-settings');
    $('wsExport').onclick = () => {
      const {name, level, dailyMinutes, sets, stats, studyDays, xp, placement} = account;
      const copy = JSON.stringify({name,level,dailyMinutes,sets,stats,studyDays,xp,placement},null,2);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([copy], {type:'application/json'}));
      link.download = 'WordShift-calismalarim.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    };
    void attachReviewQueue(panel,account,go);
  }
  if(!account?.guest)void bindMailPanel($('view').querySelector('[data-mail-panel]'));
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
