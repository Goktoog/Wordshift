import { mountPicker, gifPath } from './chat-picker.js';
import { commonsMedia } from '../services/commons-gifs.js';
import { readKlipyGif, storedKlipyMedia } from '../services/klipy.js';
import { readGiphyGif, giphyEnabled } from '../services/giphy.js';
import { readChatImage } from '../services/social.js';

const maxBytes = 4 * 1024 * 1024;
const types = ['image/jpeg','image/png','image/webp','image/gif'];
const smile = '<circle cx="12" cy="12" r="9"/><path d="M8 14a4.5 4.5 0 0 0 8 0M9 9h.01M15 9h.01"/>';
const picture = '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="1.5"/><path d="m4 17 5-5 4 4 3-3 4 4"/>';
const toolIcon = path => '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
export const attachmentTools =
  '<div class="dm-extras" hidden><div class="dm-picker" role="group" aria-label="Emoji ve GIF seç" hidden></div>'+
  '<div class="dm-attachment" hidden><img alt="Gönderilecek görsel"><button type="button" data-remove aria-label="Görseli kaldır">×</button></div></div>';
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

export function bindAttachments(host, form, input, error, alive, signal) {
  const extras = host.querySelector('.dm-extras'), palette = extras.querySelector('.dm-picker');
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
  function togglePalette(show) { palette.hidden = !show; if(!show)controls.stop(); paint(); }
  const controls = mountPicker(palette, symbol => {
    const start = input.selectionStart, end = input.selectionEnd;
    if (input.value.length - (end-start) + symbol.length > input.maxLength) {
      error.textContent = 'Mesaj en fazla 2000 karakter olabilir.'; return;
    }
    input.setRangeText(symbol, start, end, 'end'); togglePalette(false); input.focus();
  }, gif => {
    reset(); attachment = {gifKey:gif.key, gifPath:gif.path}; preview.src = gif.src;
    chip.hidden = false; togglePalette(false); error.textContent=''; input.focus();
  }, () => {togglePalette(false);input.focus();});
  signal.addEventListener('abort',controls.stop,{once:true});
  function closeOutside(e){
    if(!palette.hidden && !palette.contains(e.target) && !toggle.contains(e.target))togglePalette(false);
  }
  document.addEventListener('pointerdown',closeOutside,{capture:true,signal});
  document.addEventListener('focusin',closeOutside,{signal});
  toggle.onclick = () => {
    if (palette.hidden) {controls.reset(); togglePalette(true);palette.querySelector('[data-kind]').focus();}
    else togglePalette(false);
  };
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
  // Sürükle-bırak: görsel / GIF dosyasını sohbet paneline bırakınca yeni sekmede açılmaz, ek olarak eklenir.
  let dragDepth = 0;
  const hasFiles = e => Array.from(e.dataTransfer?.types || []).includes('Files');
  const endDrag = () => { dragDepth = 0; host.classList.remove('dm-dragover'); };
  host.addEventListener('dragenter', e => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth++; if (!form.hidden) host.classList.add('dm-dragover'); }, {capture:true, signal});
  host.addEventListener('dragover', e => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = form.hidden ? 'none' : 'copy'; }, {capture:true, signal});
  host.addEventListener('dragleave', e => { if (!hasFiles(e)) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) endDrag(); }, {capture:true, signal});
  host.addEventListener('drop', e => {
    if (!hasFiles(e)) return;
    e.preventDefault(); e.stopPropagation(); endDrag();
    if (form.hidden || picker.disabled) return;
    const file = Array.from(e.dataTransfer.files || []).find(f => f.type.startsWith('image/'));
    if (file) void select(file); else error.textContent = 'JPG, PNG, WebP veya GIF dosyası bırak.';
  }, {capture:true, signal});
  signal.addEventListener('abort', endDrag, {once:true});
  return {get file(){return attachment}, get pending(){return pending}, reset, paint,
    closePalette(){togglePalette(false)}};
}

// Track only the current page of bubbles. Each image is loaded on first visibility.
export function imageLoader(list, alive) {
  let viewer, sourceFrame;
  function expand(frame, img) {
    viewer?.close();
    const dialog=document.createElement('dialog');
    dialog.className='dm-lightbox'; dialog.setAttribute('aria-label','Büyük görsel');
    dialog.innerHTML='<button type="button" aria-label="Görseli kapat">×</button>';
    const large=img.cloneNode(false);large.onerror=null;dialog.append(large);
    dialog.querySelector('button').onclick=()=>dialog.close();
    dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
    dialog.onclose=()=>{dialog.remove();if(viewer===dialog){viewer=null;sourceFrame=null;}};
    document.body.append(dialog);viewer=dialog;sourceFrame=frame;dialog.showModal();
  }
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
      const key=frame.dataset.gif;
      const isGiphy=key.startsWith('giphy:');
      const isKlipy=key.startsWith('klipy:');
      if(isGiphy && !giphyEnabled){frame.textContent='Bu GIF artık gösterilemiyor.';return;}
      const stored=storedKlipyMedia(key,frame.dataset.gifPath);
      const remote=isKlipy ? stored || await readKlipyGif(key) : isGiphy ? await readGiphyGif(key) : commonsMedia(key);
      if (!alive() || !frame.isConnected) return;
      if ((isKlipy || isGiphy) && !remote) { frame.textContent='Bu GIF artık gösterilemiyor.'; return; }
      const path = remote?.src || gifPath(key);
      const data = path ? null : await readChatImage(frame.dataset.image);
      if (!alive() || !frame.isConnected) return;
      if (!path && !data) { failed(); return; }
      const img = document.createElement('img');
      img.alt = frame.dataset.mime==='image/gif'?'Gönderilen GIF':'Gönderilen görsel';
      img.onerror = stored ? () => {
        delete frame.dataset.gifPath;
        if (alive() && frame.isConnected) void load(frame);
      } : failed; img.src = path || 'data:'+frame.dataset.mime+';base64,'+data;
      const zoom=document.createElement('button');zoom.type='button';zoom.setAttribute('aria-label','Görseli büyüt');
      zoom.append(img);zoom.onclick=()=>expand(frame,img);frame.replaceChildren(zoom);
      if(remote){
        const link=document.createElement('a');link.href=remote.source;link.rel='noopener noreferrer';link.target='_blank';
        link.className='dm-gif-source';link.textContent='↗';link.title=isKlipy?'KLIPY’de aç':isGiphy?'GIPHY’de aç':'Kaynak ve lisans';link.setAttribute('aria-label',link.title);frame.append(link);
      }
    } catch { failed(); }
  }
  const observer = window.IntersectionObserver ? new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) { observer.unobserve(entry.target); void load(entry.target); }
  }, {root:list, rootMargin:'100px'}) : null;
  return {
    add(row,m) {
      if (!types.includes(m.mediaType) || m.gifKey?.startsWith('wm:')) return;
      const frame = document.createElement('div');
      frame.className = 'dm-image'; frame.dataset.image = m.id; frame.dataset.mime = m.mediaType;frame.dataset.gif=m.gifKey||'';
      if(m.gifPath)frame.dataset.gifPath=m.gifPath;
      row.append(frame);
      if (observer) observer.observe(frame); else queueMicrotask(() => void load(frame));
    },
    remove(row){const frame=row.querySelector('.dm-image');if(frame){observer?.unobserve(frame);if(sourceFrame===frame)viewer?.close();}},
    stop(){observer?.disconnect();viewer?.close();}
  };
}
