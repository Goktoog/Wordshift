import { readChatImage } from '../services/social.js';

const maxBytes = 4 * 1024 * 1024;
const types = ['image/jpeg','image/png','image/webp','image/gif'];
const smile = '<circle cx="12" cy="12" r="9"/><path d="M8 14a4.5 4.5 0 0 0 8 0M9 9h.01M15 9h.01"/>';
const picture = '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="1.5"/><path d="m4 17 5-5 4 4 3-3 4 4"/>';
const toolIcon = path => '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
const emoji = [
  ['😀','Gülümseme'],['😂','Kahkaha'],['🥰','Sevgi'],['😊','Mutlu'],['😉','Göz kırpma'],['😎','Güneş gözlüğü'],
  ['🤔','Düşünceli'],['😅','Terli gülümseme'],['🥳','Kutlama'],['😮','Şaşırma'],['😢','Üzgün'],['😭','Ağlama'],
  ['❤️','Kalp'],['💛','Sarı kalp'],['🔥','Ateş'],['✨','Parıltı'],['🎉','Konfeti'],['🏆','Kupa'],
  ['👍','Beğeni'],['👎','Beğenmedim'],['👏','Alkış'],['🙌','Yaşasın'],['👋','Selam'],['🤝','El sıkışma'],
  ['💪','Güç'],['🎮','Oyun'],['🚀','Roket'],['💯','Yüz puan'],['✅','Onay'],['👀','Gözler']
];

export const attachmentTools =
  '<div class="dm-extras" hidden><div class="dm-emojis" role="group" aria-label="Emoji seç" hidden></div>'+
  '<div class="dm-attachment" hidden><img alt="Gönderilecek görsel"><span></span><button type="button" data-remove aria-label="Görseli kaldır">×</button></div></div>';
export const attachmentButtons =
  '<input type="file" data-file accept="image/jpeg,image/png,image/webp,image/gif" hidden>'+
  '<button type="button" class="dm-tool" data-emoji title="Emoji seç" aria-label="Emoji seç" aria-expanded="false">'+toolIcon(smile)+'</button>'+
  '<button type="button" class="dm-tool" data-pick title="Resim veya GIF ekle" aria-label="Resim veya GIF ekle">'+toolIcon(picture)+'</button>';

function imageType(bytes) {
  const word = (start, end) => String.fromCharCode(...bytes.slice(start, end));
  if ([137,80,78,71,13,10,26,10].every((v,i) => bytes[i] === v)) return 'image/png';
  if (bytes[0]===255 && bytes[1]===216 && bytes[2]===255) return 'image/jpeg';
  if (['GIF87a','GIF89a'].includes(word(0,6))) return 'image/gif';
  if (word(0,4)==='RIFF' && word(8,12)==='WEBP') return 'image/webp';
  throw Error('JPG, PNG, WebP veya GIF seç.');
}

export function bindAttachments(host, form, input, error, alive) {
  const extras = host.querySelector('.dm-extras'), palette = extras.querySelector('.dm-emojis');
  const chip = extras.querySelector('.dm-attachment'), preview = chip.querySelector('img');
  const picker = form.querySelector('[data-file]'), toggle = form.querySelector('[data-emoji]');
  let attachment = null, pending = false, version = 0;
  function paint() {
    extras.hidden = form.hidden || (palette.hidden && chip.hidden);
    toggle.setAttribute('aria-expanded', String(!palette.hidden));
    input.required = !attachment;
  }
  function reset() {
    version++; pending = false; attachment = null; chip.hidden = true;
    preview.removeAttribute('src'); picker.value = ''; paint();
  }
  function togglePalette(show) { palette.hidden = !show; paint(); }
  for (const [symbol,label] of emoji) {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = symbol; button.title = label; button.setAttribute('aria-label',label);
    button.onclick = () => {
      const start = input.selectionStart, end = input.selectionEnd;
      if (input.value.length - (end-start) + symbol.length > input.maxLength) {
        error.textContent = 'Mesaj en fazla 2000 karakter olabilir.'; return;
      }
      input.setRangeText(symbol, start, end, 'end'); togglePalette(false); input.focus();
    };
    palette.append(button);
  }
  toggle.onclick = () => { togglePalette(palette.hidden); if (!palette.hidden) palette.firstElementChild.focus(); };
  palette.onkeydown = e => { if (e.key==='Escape') { e.stopPropagation(); togglePalette(false); toggle.focus(); } };
  async function select(file) {
    reset(); const ticket = version;
    pending = true; error.textContent = ''; togglePalette(false);
    try {
      if (!file.size || file.size > maxBytes) throw Error('Görsel en fazla 4 MiB olabilir.');
      const mime = imageType(new Uint8Array(await file.slice(0,12).arrayBuffer()));
      const base64 = await new Promise((resolve,reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = () => reject(Error('Dosya okunamadı.'));
        reader.readAsDataURL(file);
      });
      const src = 'data:'+mime+';base64,'+base64;
      const check = new Image(); check.src = src;
      try { await check.decode(); } catch { throw Error('Bu görsel açılamadı. Başka bir dosya seç.'); }
      if (!alive() || version!==ticket) return;
      attachment = {base64, mime}; preview.src = src; chip.hidden = false;
      chip.querySelector('span').textContent = mime==='image/gif'?'GIF':'Görsel';
      paint(); input.focus();
    } catch (e) { if (alive() && version===ticket) error.textContent = e.message; }
    finally { if (version===ticket) pending = false; }
  }
  chip.querySelector('[data-remove]').onclick = () => { reset(); input.focus(); };
  form.querySelector('[data-pick]').onclick = () => picker.click();
  picker.onchange = () => { const file=picker.files[0]; if (file) void select(file); };
  host.onpaste = e => {
    if (form.hidden || picker.disabled) return;
    const clipboard = e.clipboardData;
    const file = Array.from(clipboard?.items || []).find(item => item.kind==='file' && item.type.startsWith('image/'))?.getAsFile()
      || Array.from(clipboard?.files || []).find(f => f.type.startsWith('image/'));
    if (file) { e.preventDefault(); void select(file); }
  };
  return {get file(){return attachment}, get pending(){return pending}, reset, paint,
    closePalette(){togglePalette(false)}};
}

// Track only the current page of bubbles. Each image is loaded on first visibility.
export function imageLoader(list, alive) {
  async function load(frame) {
    if (!alive() || !frame.isConnected) return;
    frame.textContent = 'Görsel yükleniyor…';
    function failed() {
      if (!alive() || !frame.isConnected) return;
      const retry = document.createElement('button');
      retry.type = 'button'; retry.textContent = 'Görseli tekrar yükle'; retry.onclick = () => void load(frame);
      frame.replaceChildren(retry);
    }
    try {
      const data = await readChatImage(frame.dataset.image);
      if (!alive() || !frame.isConnected) return;
      if (!data) { failed(); return; }
      const img = document.createElement('img');
      img.alt = frame.dataset.mime==='image/gif'?'Gönderilen GIF':'Gönderilen görsel';
      img.onerror = failed; img.src = 'data:'+frame.dataset.mime+';base64,'+data;
      frame.replaceChildren(img);
    } catch { failed(); }
  }
  const observer = window.IntersectionObserver ? new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) { observer.unobserve(entry.target); void load(entry.target); }
  }, {root:list, rootMargin:'100px'}) : null;
  return {
    add(row,m) {
      if (!types.includes(m.mediaType)) return;
      const frame = document.createElement('div');
      frame.className = 'dm-image'; frame.dataset.image = m.id; frame.dataset.mime = m.mediaType;
      row.append(frame);
      if (observer) observer.observe(frame); else queueMicrotask(() => void load(frame));
    },
    remove(row){const frame=row.querySelector('.dm-image');if(frame)observer?.unobserve(frame);},
    stop(){observer?.disconnect();}
  };
}
