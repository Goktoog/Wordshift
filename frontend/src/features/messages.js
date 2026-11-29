import { $, escape, uid } from '../core/utils.js';
import { page, user, setTimer } from '../core/state.js';
import { go } from '../core/router.js';
import { contacts, conversations, messageThread, sendMessage, unreadCount, markRead } from '../services/social.js';

const pageSize = 50;
const formatTime = value => new Date(value).toLocaleString('tr-TR', {dateStyle:'short',timeStyle:'short'});
const pager = '<div class="actions"><button data-prev hidden>Önceki</button><button data-next hidden>Sonraki</button></div>';

export function messagesPage(view, peer) {
  if (!user || user.guest) { view.textContent = 'Mesajlar için hesabınla giriş yap.'; return; }
  const open = id => go('messages', id ? {id} : undefined);
  setTimer(mountMessages(view, peer, () => page === 'messages', open));
}

function mountMessages(container, peer, visible, open) {
  const account = user, host = document.createElement('section');
  container.replaceChildren(host);
  const alive = () => host.isConnected && visible() && user === account;
  const refresh = peer ? thread(host, peer, alive, open) : inbox(host, alive, open);
  void refresh();
  const timer = window.setInterval(() => {
    if (!alive()) window.clearInterval(timer);
    else if (!document.hidden) void refresh(true);
  }, 3000);
  return timer;
}

let dockAccount, badgeTimer, panelTimer, refreshBadge;

function closeChat(restoreFocus = false) {
  window.clearInterval(panelTimer);
  $('chatPanel').hidden = true;
  $('chatContent').replaceChildren();
  $('chatToggle').setAttribute('aria-expanded', 'false');
  if (restoreFocus) $('chatToggle').focus();
}

export function openChat(peer) {
  if (!dockAccount || user !== dockAccount) return;
  window.clearInterval(panelTimer);
  $('chatPanel').hidden = false;
  $('chatToggle').setAttribute('aria-expanded', 'true');
  panelTimer = mountMessages($('chatContent'), peer, () => !$('chatPanel').hidden, openChat);
  $('chatClose').focus();
}

export function mountChatDock(account) {
  window.clearInterval(badgeTimer);
  closeChat();
  dockAccount = account?.guest ? null : account;
  refreshBadge = null;
  const dock = $('chatDock'), badge = $('chatCount');
  dock.hidden = !dockAccount;
  badge.hidden = true; badge.textContent = '';
  if (!dockAccount) return;
  let version = 0;
  refreshBadge = async () => {
    const ticket = ++version;
    try {
      const count = Number(await unreadCount());
      if (dockAccount !== account || user !== account || ticket !== version) return;
      badge.hidden = !count;
      badge.textContent = count ? String(count) : '';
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

function inbox(host, alive, open) {
  host.innerHTML = '<h1>Mesajlar</h1><div class="actions"><button data-list="chats" aria-pressed="true">Sohbetler</button><button data-list="contacts" aria-pressed="false">Yeni mesaj</button></div>'+
    '<form hidden class="actions"><label>Kişi ara <input maxlength="35" type="search" placeholder="Kullanıcı adı"></label><button>Ara</button></form>'+
    '<p role="status"></p><div class="dm-people"></div>'+pager;
  const form = host.querySelector('form'), list = host.querySelector('.dm-people'), note = host.querySelector('[role=status]');
  const prev = host.querySelector('[data-prev]'), next = host.querySelector('[data-next]');
  let kind = 'chats', offset = 0, query = '', version = 0, busy = false, signature;
  async function load(background = false) {
    if (background && (busy || kind !== 'chats')) return;
    const ticket = ++version;
    busy = true;
    if (!background) {
      signature = null; list.replaceChildren(); note.textContent = 'Yükleniyor…';
      prev.hidden = next.hidden = true;
    }
    try {
      const chats = kind === 'chats';
      const rows = chats ? await conversations(offset) : await contacts(false, query, offset);
      if (!alive() || version !== ticket) return;
      prev.hidden = offset === 0; next.hidden = rows.length < pageSize;
      note.textContent = rows.length ? '' : offset ? 'Listenin sonuna ulaştın.' : chats ? 'Henüz mesajın yok.' : 'Mesaj gönderebileceğin bir kişi bulunamadı.';
      const current = JSON.stringify(rows);
      if (signature === current) return;
      signature = current;
      list.replaceChildren(...rows.map(person => {
        const button = document.createElement('button');
        button.className = 'dm-person';
        button.innerHTML = '<strong>'+escape(person.name)+'</strong>'+(chats ? '<small>'+escape(formatTime(person.sent_at))+'</small><span>'+escape(person.preview)+'</span>' : '');
        button.onclick = () => open(person.peer || person.user_id);
        return button;
      }));
    } catch (e) { if (alive() && ticket === version) { note.textContent = e.message; prev.hidden = !offset; } }
    finally { if (ticket === version) busy = false; }
  }
  host.querySelectorAll('[data-list]').forEach(b => b.onclick = () => {
    kind = b.dataset.list; offset = 0; form.hidden = kind !== 'contacts';
    host.querySelectorAll('[data-list]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    void load();
  });
  form.onsubmit = e => { e.preventDefault(); offset = 0; query = form.querySelector('input').value.trim(); void load(); };
  prev.onclick = () => { offset = Math.max(0, offset-pageSize); void load(); };
  next.onclick = () => { offset += pageSize; void load(); };
  return load;
}

function thread(host, peer, alive, open) {
  host.innerHTML = '<button data-inbox>← Mesajlar</button><h1>Sohbet</h1><div class="actions"><button data-older hidden>Önceki mesajlar</button><button data-newer hidden>Daha yeni mesajlar</button></div>'+
    '<ol class="dm-history" aria-label="Mesaj geçmişi"></ol><p data-status role="status"></p>'+
    '<form class="dm-compose" hidden><label>Mesajın<textarea required maxlength="2000" rows="2"></textarea></label><button class="primary">Gönder</button></form><p data-error role="alert"></p>';
  const list = host.querySelector('ol'), form = host.querySelector('form'), input = form.querySelector('textarea');
  const note = host.querySelector('[data-status]'), error = host.querySelector('[data-error]');
  const older = host.querySelector('[data-older]'), newer = host.querySelector('[data-newer]');
  const cursors = [null];
  let first, version = 0, busy = false, sending = false, draft, requestKey, signature;
  host.querySelector('[data-inbox]').onclick = () => open();
  async function load(background = false) {
    if (background && (busy || cursors.length > 1)) return;
    const ticket = ++version;
    busy = true;
    try {
      const data = await messageThread(peer, cursors.at(-1));
      if (!alive() || ticket !== version) return;
      host.querySelector('h1').textContent = data.name || 'Kullanıcı';
      form.hidden = !data.canSend;
      note.textContent = !data.canSend ? 'Mesaj göndermek için birbirinizi takip etmelisiniz.' : data.items.length ? '' : cursors.length > 1 ? 'Önceki mesajların sonuna ulaştın.' : 'İlk mesajı yaz.';
      older.hidden = data.items.length < pageSize; newer.hidden = cursors.length === 1;
      first = data.items[0]?.id;
      const current = JSON.stringify(data.items);
      if (signature === current) return;
      const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 48;
      signature = current;
      list.innerHTML = data.items.map(m => '<li class="'+(m.mine?'dm-mine':'dm-theirs')+'"><small>'+
        escape(m.mine?'Sen':data.name || 'Kullanıcı')+' · '+escape(formatTime(m.time))+'</small><div>'+escape(m.body)+'</div></li>').join('');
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
    const body = input.value.trim();
    if (!body || sending || form.hidden) return;
    if (body !== draft) { draft = body; requestKey = uid(); }
    const submit = form.querySelector('button');
    error.textContent = ''; sending = true; submit.disabled = true;
    try {
      await sendMessage(peer, body, requestKey);
      if (!alive()) return;
      if (input.value.trim() === body) input.value = '';
      draft = undefined; cursors.splice(1); await load();
    } catch (e) { if (alive()) { error.textContent = e.message; await load(); } }
    finally { sending = false; submit.disabled = false; }
  };
  input.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
  return load;
}
