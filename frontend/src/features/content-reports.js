import { client } from '../services/cloud.js';
import { user } from '../core/state.js';
import { escape } from '../core/utils.js';

const reasons = {
  harassment: 'Taciz, tehdit veya nefret söylemi',
  child: 'Çocuk güvenliği',
  privacy: 'Kişisel bilgi veya izinsiz görüntü',
  copyright: 'Telif hakkı ihlali',
  spam: 'Spam veya yanıltıcı bağlantı',
  other: 'Başka bir sorun'
};
const names = { profile: 'Profil', set: 'Set', message: 'Mesaj' };
const email = 'wordshift.iletisim@gmail.com';

function newButton(text, action) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = text;
  element.addEventListener('click', action);
  return element;
}

export function reportButton(kind, subject, ref = '') {
  const label = { set: 'Seti bildir', profile: 'Profili bildir', message: 'Mesajı bildir' }[kind];
  return newButton(label, () => showForm(kind, subject, String(ref)));
}

function showForm(kind, subject, ref) {
  const account = user;
  const dialog = document.createElement('dialog');
  dialog.className = 'ws-report';
  dialog.setAttribute('aria-labelledby', 'reportTitle');
  const contact = 'mailto:' + email + '?subject=' + encodeURIComponent('WordShift · ' + names[kind] + ' bildirimi');
  const options = Object.entries(reasons).map(([key, label]) => '<option value="' + key + '">' + label + '</option>').join('');
  dialog.innerHTML = `<form>
    <h2 id="reportTitle">${names[kind]} bildirimi</h2>
    <p>İçeriğin kimliği ve açıklaman inceleme ekibine iletilir. Mesaj metni ve ekleri otomatik olarak kopyalanmaz.</p>
    <label for="reportReason">Sorun nedir?</label>
    <select id="reportReason" required><option value="">Bir neden seç</option>${options}</select>
    <label for="reportText">Açıklama <span class="muted">(isteğe bağlı)</span></label>
    <textarea rows="3" id="reportText" maxlength="800" placeholder="İncelenmesini istediğin kısmı belirt."></textarea>
    <p class="notice">Gereksiz kişisel bilgileri paylaşma. <a href="./bilgi.html#kvkk" target="_blank" rel="noopener">Verilerin nasıl kullanılır?</a></p>
    <p role="status"></p>
    <div class="actions"><button type="button" data-cancel>Vazgeç</button>
      <button class="primary" type="submit">Bildirimi gönder</button></div>
    <p class="notice">E-postayla da ulaşabilirsin. <a data-mail href="${contact}">${email}</a></p>
  </form>`;
  const form = dialog.querySelector('form');
  const note = form.querySelector('[role=status]');
  const cancel = form.querySelector('[data-cancel]');
  const send = form.querySelector('[type=submit]');
  const reason = form.querySelector('select');
  const details = form.querySelector('textarea');
  const mail = form.querySelector('[data-mail]');
  function updateMail() {
    const reference = [names[kind], subject, ref].filter(Boolean).join(' · ');
    mail.href = contact + '&body=' + encodeURIComponent([reference, reasons[reason.value], details.value].filter(Boolean).join('\n'));
  }
  form.addEventListener('input', updateMail);
  updateMail();
  cancel.onclick = () => dialog.close();
  if (!account || account.guest) {
    send.hidden = true;
    cancel.textContent = 'Kapat';
    note.textContent = 'Misafir olarak aşağıdaki e-posta adresini seç. Açılan taslağı kontrol edip e-posta uygulamandan gönder.';
  }
  form.onsubmit = async event => {
    event.preventDefault();
    if (!account || account.guest || send.disabled || user !== account) return;
    send.disabled = true;
    note.textContent = 'Gönderiliyor…';
    try {
      const db = await client();
      if (user !== account) return dialog.close();
      const { data, error } = await db.rpc('ws55_report', {
        kind, subject_user: subject, item_ref: ref, reason: reason.value, details: details.value
      });
      if (error || !data) throw error;
      if (!dialog.isConnected || user !== account) return;
      note.textContent = 'Bildirim inceleme sırasında. Başvuru numaran ' + data;
      send.hidden = true;
      reason.disabled = details.disabled = true;
      cancel.textContent = 'Tamam';
      cancel.focus();
    } catch {
      note.textContent = 'Bildirimin kaydı doğrulanamadı. Tekrar deneyebilir veya e-postayla ulaşabilirsin.';
      send.disabled = false;
    }
  };
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), {once: true});
  dialog.showModal();
}

export async function attachReviewQueue(host, account, navigate) {
  const active = () => user === account && host.isConnected;
  let db;
  try {
    db = await client();
    const { data, error } = await db.rpc('wordshift_is_admin', {target: account.id});
    if (!active() || error || data !== true) return;
  } catch { return; }

  const panel = document.createElement('section');
  panel.className = 'card section ws-queue';
  panel.innerHTML = `<h2>İçerik bildirimleri</h2>
    <div class="actions"><select aria-label="Bildirim durumu">
      <option value="pending">Bekleyenler</option><option value="withheld">Yayından kaldırılan setler</option>
      <option value="closed">Sonuçlananlar</option></select><button type="button" data-reload>Yenile</button></div>
    <p role="status"></p><div data-items></div>
    <div class="actions"><button type="button" data-prev hidden>Önceki</button><button type="button" data-next hidden>Sonraki</button></div>`;
  host.append(panel);
  const queue = panel.querySelector('select');
  const items = panel.querySelector('[data-items]');
  const status = panel.querySelector('[role=status]');
  const previous = panel.querySelector('[data-prev]');
  const next = panel.querySelector('[data-next]');
  let offset = 0;
  let version = 0;

  function entry(row, request) {
    const box = document.createElement('article');
    box.innerHTML = `<h3>${names[row.kind]} · ${escape(row.label || 'İçerik')}</h3>
      <p>${escape(reasons[row.reason])} · ${escape(new Date(row.submitted_at).toLocaleString('tr-TR'))}</p>
      <p>${escape(row.details)}</p><small>Başvuru ${escape(row.id)}<br>Hesap ${escape(row.subject_user)} ${escape(row.item_ref)}</small>
      <div class="actions" data-links></div>`;
    const links = box.querySelector('[data-links]');
    if (row.kind === 'set' && row.decision === 'pending' && row.version_at) {
      links.append(newButton('Seti incele', () => navigate('shared', {owner: row.subject_user, id: row.item_ref})));
    }
    if (row.kind === 'profile') links.append(newButton('Profili aç', () => navigate('user', {id: row.subject_user})));
    if (row.review_note) {
      const last = document.createElement('p');
      last.textContent = 'Karar kaydı · ' + row.review_note;
      box.append(last);
    }
    if (row.decision === 'closed' || row.decision === 'restored') return box;
    const note = document.createElement('input');
    note.type = 'text';
    note.placeholder = 'İnceleme sonucu veya yapılan işlem';
    note.setAttribute('aria-label', 'Karar açıklaması');
    note.maxLength = 400;
    const buttons = document.createElement('div');
    buttons.className = 'actions';
    const result = document.createElement('p');
    result.setAttribute('role', 'status');
    box.append(note, buttons, result);
    const act = async action => {
      if (!active() || request !== version) return;
      if (!note.value.trim()) { result.textContent = 'Önce kararını kısaca açıkla.'; note.focus(); return; }
      if (action === 'withheld' && !confirm('Setin herkese açık kopyası yayından kaldırılsın mı?')) return;
      if (action === 'restored' && !confirm('Bu setin yayın kısıtlaması kaldırılsın mı?')) return;
      const controls = [...buttons.querySelectorAll('button')];
      controls.forEach(b => b.disabled = true);
      try {
        const {error} = await db.rpc('ws55_review', { report_id: row.id, action, explanation: note.value, version_at: row.version_at });
        if (error) throw error;
        if (active() && request === version) await load();
      } catch {
        result.textContent = 'İşlem doğrulanamadı. Güncel durumu görmek için listeyi yenile.';
        controls.forEach(b => b.disabled = false);
      }
    };
    if (row.decision === 'withheld') {
      buttons.append(newButton('Kısıtlamayı kaldır', () => act('restored')));
    } else {
      buttons.append(newButton('İncelemeyi kapat', () => act('closed')));
      if (row.kind === 'set' && row.version_at) buttons.append(newButton('Yayından kaldır', () => act('withheld')));
      if (row.kind !== 'set') result.textContent = 'Kapatma işlemi sadece incelemeyi sonuçlandırır. İçerik için gerekli işlemi ayrıca uygula.';
    }
    return box;
  }

  async function load() {
    const request = ++version;
    status.textContent = 'Bildirimler yükleniyor…';
    items.replaceChildren();
    next.hidden = previous.hidden = true;
    try {
      const {data, error} = await db.rpc('ws55_inbox', {queue: queue.value, page_offset: offset});
      if (!active() || request !== version) return;
      if (error) throw error;
      status.textContent = data.length ? '' : 'Bu sayfada bildirim yok.';
      for (const row of data) items.append(entry(row, request));
      previous.hidden = offset === 0;
      next.hidden = data.length < 20;
    } catch {
      if (request === version) status.textContent = 'Bildirimler yüklenemedi. Kurulumu ve bağlantını kontrol et.';
    }
  }
  queue.onchange = () => { offset = 0; load(); };
  previous.onclick = () => { offset = Math.max(0, offset - 20); load(); };
  next.onclick = () => { offset += 20; load(); };
  panel.querySelector('[data-reload]').onclick = load;
  await load();
}
