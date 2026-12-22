import { $, escape, uid } from '../core/utils.js';
import { user } from '../core/state.js';
import { reportButton } from './content-reports.js';
import { contacts, conversations, messageThread, sendMessage, sendChatImage, sendCatalogGif, deleteChatMessage, clearChat, unreadSenders, markRead, profilePhotos } from '../services/social.js';

import { popSound } from '../ui/feedback.js';
import { attachmentTools, attachmentButtons, bindAttachments, imageLoader } from './chat-media.js';

const pageSize = 50;
const formatTime = value => new Date(value).toLocaleString('tr-TR', {dateStyle:'short',timeStyle:'short'});
const pager = '<div class="actions"><button data-prev hidden>Önceki</button><button data-next hidden>Sonraki</button></div>';

function mountMessages(container, peer, visible, open) {
  const account = user, host = document.createElement('section');
  container.replaceChildren(host);
  const alive = () => host.isConnected && visible() && user === account;
  const controller = new AbortController();
  const refresh = peer ? thread(host, peer, alive, open, controller.signal) : inbox(host, alive, open);
  void refresh();
  const timer = window.setInterval(() => {
    if (!alive()) window.clearInterval(timer);
    else if (!document.hidden) void refresh(true);
  }, 3000);
  return () => { window.clearInterval(timer); controller.abort(); };
}

let dockAccount, badgeTimer, stopPanel, refreshBadge, openPeer = null;

let unreadByPeer = new Map();

function paintPersonBadge(button) {
  const count = unreadByPeer.get(button.dataset.peer) || 0;
  const badge = button.querySelector('.dm-unread');
  badge.hidden = !count;
  badge.textContent = count ? String(count) : '';
  button.setAttribute('aria-label', button.dataset.name+' ile sohbeti aç'+(count ? ', '+count+' okunmamış mesaj' : ''));
}

function closeChat(restoreFocus = false) {
  stopPanel?.(); stopPanel = null; openPeer = null;
  $('chatPanel').hidden = true;
  $('chatContent').replaceChildren();
  $('chatToggle').setAttribute('aria-expanded', 'false');
  if (restoreFocus) $('chatToggle').focus();
}

export function openChat(peer) {
  if (!dockAccount || user !== dockAccount) return;
  stopPanel?.(); stopPanel = null; openPeer = peer || null;
  $('chatPanel').hidden = false;
  $('chatToggle').setAttribute('aria-expanded', 'true');
  stopPanel = mountMessages($('chatContent'), peer, () => !$('chatPanel').hidden, openChat);
  $('chatClose').focus();
}

export function mountChatDock(account) {
  window.clearInterval(badgeTimer);
  closeChat();
  dockAccount = account?.guest ? null : account;
  refreshBadge = null;
  const dock = $('chatDock'), badge = $('chatCount');
  dock.hidden = !dockAccount;
  badge.hidden = true; badge.textContent = ''; badge.removeAttribute('aria-label');
  unreadByPeer = new Map();
  const senders = $('chatSenders');
  senders.hidden = true; senders.textContent = ''; senders.removeAttribute('title');
  if (!dockAccount) return;
  let version = 0, lastUnread = null;
  refreshBadge = async () => {
    const ticket = ++version;
    try {
      const rows = await unreadSenders();
      if (dockAccount !== account || user !== account || ticket !== version) return;
      unreadByPeer = new Map(rows.map(row => [row.peer, Number(row.count)]));
      const count = rows.reduce((sum, row) => sum + Number(row.count), 0);
      senders.hidden = true; senders.textContent = ''; senders.removeAttribute('title');
      // Açık sohbetin sesini sohbet penceresi kendisi çalar; burada yalnızca başka kişilerden gelenler sayılır (çift ses olmasın).
      const elsewhere = rows.filter(row => row.peer !== openPeer).reduce((sum, row) => sum + Number(row.count), 0);
      if (lastUnread !== null && elsewhere > lastUnread) popSound();
      lastUnread = elsewhere;
      dock.querySelectorAll('.dm-person[data-peer]').forEach(paintPersonBadge);
      badge.hidden = !count;
      badge.textContent = count > 9 ? '9+' : count ? String(count) : '';
      badge.setAttribute('aria-label', count+' okunmamış mesaj');
    } catch { /* Keep the last count while offline. */ }
  };
  $('chatToggle').onclick = () => $('chatPanel').hidden ? openChat() : closeChat(true);
  $('chatClose').onclick = () => closeChat(true);
  dock.onkeydown = event => {
    event.stopPropagation();
    if (event.key === 'Escape') closeChat(true);
  };
  void refreshBadge();
  badgeTimer = window.setInterval(() => { if (!document.hidden) void refreshBadge?.(); }, 5000);
}

const chatIcon = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.8-.85l-4.6 1.2 1.2-4.3A8.5 8.5 0 1 1 20.5 11.5Z"/><path d="M8.5 11.5h7"/></svg>';
const sendIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21 3-6.8 18-3.5-7.6L3 9.6 21 3ZM10.7 13.4 21 3"/></svg>';
const listMarkup = '<p role="status"></p><div class="dm-people"></div>'+pager;

function messageList(section, fetchRows, makeRow, emptyLabel, alive) {
  const note = section.querySelector('[role=status]'), list = section.querySelector('.dm-people');
  const prev = section.querySelector('[data-prev]'), next = section.querySelector('[data-next]');
  let offset = 0, version = 0, busy = false, signature;
  async function load(background = false) {
    if (background && busy) return;
    const ticket = ++version;
    busy = true;
    if (!background) {
      signature = null; list.replaceChildren(); note.textContent = 'Yükleniyor…';
      prev.hidden = next.hidden = true;
    }
    try {
      const rows = await fetchRows(offset);
      if (!alive() || version !== ticket) return;
      prev.hidden = offset === 0; next.hidden = rows.length < pageSize;
      note.textContent = rows.length ? '' : offset ? 'Listenin sonuna ulaştın.' : emptyLabel;
      const current = JSON.stringify(rows);
      if (signature !== current) {
        signature = current;
        list.replaceChildren(...rows.map(makeRow));
      }
    } catch (e) { if (alive() && ticket === version) { note.textContent = e.message; prev.hidden = !offset; } }
    finally { if (ticket === version) busy = false; }
  }
  prev.onclick = () => { offset = Math.max(0, offset-pageSize); void load(); };
  next.onclick = () => { offset += pageSize; void load(); };
  return {load, reset() { offset = 0; return load(); }};
}

function inbox(host, alive, open) {
  host.className = 'dm-inbox';
  host.innerHTML = '<div class="dm-title"><span>'+chatIcon+'</span><h1>Mesajlar</h1></div>'+
    '<div class="dm-tabs" role="group" aria-label="Mesaj görünümü"><button type="button" data-tab="chats" aria-pressed="true">Sohbetler</button><button type="button" data-tab="new" aria-pressed="false">Yeni mesaj</button></div>'+
    '<div class="dm-scroll"><div data-directory hidden><form class="dm-search"><input type="search" aria-label="Kullanıcı adıyla ara" maxlength="35" placeholder="Kullanıcı ara"><button>Ara</button></form>'+listMarkup+'</div>'+
    '<div data-chats>'+listMarkup+'</div><div data-friends><h2>Arkadaşların</h2>'+listMarkup+'</div></div>';
  const chats = host.querySelector('[data-chats]'), friends = host.querySelector('[data-friends]');
  const directory = host.querySelector('[data-directory]'), tabs = host.querySelectorAll('[data-tab]');
  const form = directory.querySelector('form'), input = form.querySelector('input');
  const photos = new Map();
  let query = '';
  async function withPhotos(rows) {
    const ids = rows.map(row => row.user_id || row.peer).filter(id => !photos.has(id));
    if (ids.length) {
      try {
        const loaded = await profilePhotos(ids);
        ids.forEach(id => photos.set(id, ''));
        loaded.forEach(p => photos.set(p.user_id, p.avatar));
      } catch { /* The name and initials stay usable if photos are unavailable. */ }
    }
    return rows.map(p => ({...p, avatar: photos.get(p.user_id || p.peer)}));
  }
  function portrait(person) {
    const face = document.createElement('span');
    face.className = 'dm-avatar';
    face.setAttribute('aria-hidden', 'true');
    face.textContent = (person.name || '?').trim().slice(0,1).toLocaleUpperCase('tr');
    if (person.avatar) {
      const img = document.createElement('img');
      img.alt = ''; img.loading = 'lazy'; img.onerror = () => img.remove();
      img.src = person.avatar; face.append(img);
    }
    return face;
  }
  function personRow(person) {
    const isChat = Boolean(person.peer);
    const button = document.createElement('button');
    button.type = 'button'; button.className = isChat ? 'dm-person' : 'dm-contact';
    button.setAttribute('aria-label', person.name+' ile sohbeti aç');
    button.innerHTML = '<span class="dm-label"><strong>'+escape(person.name)+'</strong>'+
      (isChat ? '<span class="dm-preview">'+escape(person.preview)+'</span>' : '')+'</span>'+
      (isChat ? '<small>'+escape(formatTime(person.sent_at))+'</small>' : '<span class="dm-write">'+sendIcon+'</span>');
    if (isChat) {
      button.dataset.peer = person.peer; button.dataset.name = person.name;
      const badge = document.createElement('span'); badge.className = 'dm-unread';
      badge.setAttribute('aria-hidden','true'); button.append(badge);
      paintPersonBadge(button);
    }
    button.prepend(portrait(person)); button.onclick = () => open(person.peer || person.user_id);
    return button;
  }
  const history = messageList(chats, async offset => withPhotos(await conversations(offset)), personRow,
    'Henüz arkadaşlarından gelen bir mesajın yok.', alive);
  const recipients = messageList(directory, async offset => withPhotos(await contacts(false, query, offset)), personRow,
    'Bu adla mesaj gönderebileceğin bir kullanıcı bulunamadı.', alive);
  const friendList = friends.querySelector('.dm-people'), note = friends.querySelector('[role=status]');
  async function loadFriends() {
    note.textContent = 'Yükleniyor…';
    try {
      const seen = new Set();
      for (let offset = 0; alive(); offset += pageSize) {
        const rows = await withPhotos(await contacts(true, '', offset));
        if (!alive()) return;
        for (const friend of rows) {
          if (!seen.has(friend.user_id)) friendList.append(personRow(friend));
          seen.add(friend.user_id);
        }
        note.textContent = seen.size ? '' : 'Henüz karşılıklı takip ettiğin kimse yok.';
        if (rows.length < pageSize) break;
      }
    } catch (e) { if (alive()) note.textContent = e.message; }
  }
  for (const tab of tabs) tab.onclick = () => {
    const showNew = tab.dataset.tab === 'new';
    if (tab.getAttribute('aria-pressed') === 'true') return;
    tabs.forEach(t => t.setAttribute('aria-pressed', String(t === tab)));
    directory.hidden = !showNew; chats.hidden = friends.hidden = showNew;
    host.querySelector('.dm-scroll').scrollTop = 0;
    if (showNew) { input.focus(); void recipients.reset(); }
    else void history.load();
  };
  form.onsubmit = event => { event.preventDefault(); query = input.value.trim(); void recipients.reset(); };
  return background => {
    if (!background) void loadFriends();
    if (directory.hidden) return history.load(background);
  };
}

function thread(host, peer, alive, open, signal) {
  host.className = 'dm-thread';
  host.innerHTML = '<div class="dm-thread-head"><button data-inbox aria-label="Sohbetlere dön">←</button><h1>Sohbet</h1><button type="button" data-clear aria-label="Sohbeti kendimden sil" title="Sohbeti kendimden sil"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg></button></div><div class="actions"><button data-older hidden>Önceki mesajlar</button><button data-newer hidden>Daha yeni mesajlar</button></div>'+
    '<ol class="dm-history" aria-label="Mesaj geçmişi"></ol><p data-status role="status"></p>'+
    attachmentTools+'<form class="dm-compose" hidden>'+attachmentButtons+'<textarea required aria-label="Mesajın" placeholder="Mesaj yaz…" maxlength="2000" rows="1"></textarea><button class="dm-send" aria-label="Gönder">'+sendIcon+'</button></form><p data-error role="alert"></p>';
  const list = host.querySelector('ol'), form = host.querySelector('form'), input = form.querySelector('textarea');
  const note = host.querySelector('[data-status]'), error = host.querySelector('[data-error]');
  const older = host.querySelector('[data-older]'), newer = host.querySelector('[data-newer]');
  const attachments = bindAttachments(host, form, input, error, alive, signal);
  const media = imageLoader(list, alive);
  signal.addEventListener('abort', () => media.stop(), {once:true});
  const cursors = [null];
  let loadedOnce = false;
  let first, version = 0, busy = false, sending = false, draft, draftFile, requestKey, signature;
  host.querySelector('[data-inbox]').onclick = () => open();
  host.querySelector('[data-clear]').onclick = async () => {
    if (!confirm('Bu sohbetin mevcut mesajları yalnızca senden silinsin mi?')) return;
    try { await clearChat(peer); if (alive()) {void refreshBadge?.(); open();} }
    catch(e) { if(alive())error.textContent=e.message; }
  };
  function messageActions(row,m) {
    const actions=document.createElement('details'); actions.className='dm-message-actions';
    actions.innerHTML='<summary aria-label="Mesaj seçenekleri">⋯</summary><div><button type="button">Kendimden sil</button>'+
      (m.mine?'<button type="button" data-everyone>Herkesten sil</button>':'')+'</div>';
    actions.querySelectorAll('button').forEach(button=>button.onclick=async()=>{
      const everyone=button.hasAttribute('data-everyone');
      if(!confirm(everyone?'Bu mesaj her iki kişiden de silinsin mi?':'Bu mesaj yalnızca senden silinsin mi?'))return;
      button.disabled=true;
      try {
        await deleteChatMessage(m.id,everyone);
        if(alive()){await load();void refreshBadge?.();}
      } catch(e){if(alive())error.textContent=e.message;}
      finally {button.disabled=false;}
    });
    if (!m.mine) actions.querySelector('div').append(reportButton('message',peer,m.id));
    row.append(actions);
  }
  async function load(background = false) {
    if (background && busy) return;
    const ticket = ++version;
    busy = true;
    try {
      const data = await messageThread(peer, cursors.at(-1));
      if (!alive() || ticket !== version) return;
      host.querySelector('h1').textContent = data.name || 'Kullanıcı';
      form.hidden = !data.canSend; attachments.paint();
      note.textContent = !data.canSend ? 'Mesaj göndermek için birbirinizi takip etmelisiniz.' : data.items.length ? '' : cursors.length > 1 ? 'Önceki mesajların sonuna ulaştın.' : 'İlk mesajı yaz.';
      older.hidden = data.items.length < pageSize; newer.hidden = cursors.length === 1;
      first = data.items[0]?.id;
      const current = JSON.stringify(data.items);
      if (signature === current) return;
      const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 48;
      signature = current;
      const wanted = new Set(data.items.map(m => m.id));
      const rows = new Map();
      for (const row of Array.from(list.children)) {
        if (wanted.has(row.dataset.id)) rows.set(row.dataset.id,row);
        else { media.remove(row); row.remove(); }
      }
      let incoming = false;
      data.items.forEach((m,index) => {
        let row = rows.get(m.id);
        if (!row) {
          if (loadedOnce && cursors.length === 1 && m.unread && !m.mine) incoming = true;
          row = document.createElement('li'); row.dataset.id = m.id;
          row.className = m.mine ? 'dm-mine' : 'dm-theirs';
          const defaultLabel=m.mediaType==='image/gif'?'GIF':'Görsel';
          const showText=!m.mediaType || (m.hasCaption ?? (m.body!==defaultLabel));
          row.innerHTML = '<small>'+escape(m.mine?'Sen':data.name || 'Kullanıcı')+' · '+escape(formatTime(m.time))+'</small>'+(showText?'<div>'+escape(m.body)+'</div>':'');
          media.add(row,m);messageActions(row,m);
        }
        if (list.children[index] !== row) list.insertBefore(row,list.children[index] || null);
      });
      if (incoming) popSound();
      loadedOnce = true;
      if (!background || atEnd) list.scrollTop = list.scrollHeight;
      const unread = data.items.filter(m => m.unread && !m.mine).map(m => m.id);
      if (unread.length && !document.hidden) {
        try { await markRead(peer, unread); if (alive()) void refreshBadge?.(); }
        catch { if (alive()) signature = null; }
      } else if (unread.length) signature = null;
    } catch (e) { if (alive() && ticket === version) note.textContent = e.message; }
    finally { if (ticket === version) busy = false; }
  }
  older.onclick = () => { if (!busy && first) { cursors.push(first); void load(); } };
  newer.onclick = () => { if (!busy && cursors.length > 1) { cursors.pop(); void load(); } };
  form.onsubmit = async e => {
    e.preventDefault();
    const body = input.value.trim(), file = attachments.file;
    if ((!body && !file) || sending || form.hidden || attachments.pending) return;
    if (body !== draft || file !== draftFile) { draft = body; draftFile = file; requestKey = uid(); }
    const submit = form.querySelector('.dm-send');
    error.textContent = ''; sending = true; submit.disabled = true;
    attachments.closePalette();
    try {
      if (file?.gifKey) await sendCatalogGif(peer,body,requestKey,file.gifKey,file.gifPath);
      else if (file) await sendChatImage(peer, body, requestKey, file.base64);
      else await sendMessage(peer, body, requestKey);
      if (!alive()) return;
      if (input.value.trim() === body) input.value = '';
      if (file && attachments.file === file) attachments.reset();
      draft = undefined; draftFile = null; cursors.splice(1); await load();
    } catch (e) { if (alive()) { error.textContent = e.message; await load(); } }
    finally { sending = false; submit.disabled = false; }
  };
  input.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
  return load;
}
