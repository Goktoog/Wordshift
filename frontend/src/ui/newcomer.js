// The server grants this badge only once. A local completion hides it while
// the final lesson is syncing, but a local reset can never grant it again.
export function canWearNewcomer(account, granted) {
 return granted === true && !account.guest && Number(account.a1Path?.completed ?? 0) < 7;
}

export function newcomerBadge(visible) {
 if (visible !== true) return '';
 const label = 'Yeni Gelen · İlk Yedi Gün derslerini tamamlayana kadar görünür.';
 return `<span class="ws-newcomer" role="img" aria-label="${label}" title="${label}"><svg viewBox="0 0 32 32" width="24" height="24" fill="none" aria-hidden="true">
  <path d="M5 5h22c2 0 3 1 3 3v18l-4 4H6l-4-4V8q0-3 3-3" fill="#53832f" stroke="#243715" stroke-width="1.4"/>
  <path d="M5 5h22q3 0 3 3v16l-4 4H6l-4-4V8q0-3 3-3" fill="#c2fb6a"/>
  <path d="M5 12h22v11l-3 3H8l-3-3z" fill="#233f2a"/>
  <path d="M5 12h22L5 23z" fill="#355739"/>
  <path d="M3.5 10V8q0-1.5 2-1.5H26" stroke="#e6ffad" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M9 3v5m14-5v5" stroke="#283920" stroke-width="5" stroke-linecap="round"/>
  <path d="M9 3v4m14-4v4" stroke="#eeffd5" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M11 14h10v2.4L16.7 24h-3.8l4.6-7.2H11z" fill="#efffcf"/>
 </svg></span>`;
}

export function newcomerSetting(account, granted) {
 if (!canWearNewcomer(account, granted)) return '';
 return `<label class="ws-newcomer-setting" for="wsShowNewcomer">
  <span class="ws-newcomer-caption">${newcomerBadge(true)}<strong>Yeni Gelen rozetini göster</strong></span>
  <input id="wsShowNewcomer" type="checkbox" role="switch" name="showNewcomer" aria-label="Yeni Gelen rozetini göster" aria-describedby="wsNewcomerNote" ${account.hideNewcomerBadge === true ? '' : 'checked'}>
  <small id="wsNewcomerNote">Rozetin profilinde ve sıralamalarda görünür. İlk Yedi Gün’ün son dersini bitirdiğinde kalıcı olarak kalkar.</small>
 </label>`;
}
