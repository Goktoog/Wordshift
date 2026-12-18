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
    </section>`;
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
