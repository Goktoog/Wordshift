import {client} from '../services/cloud.js';

const mailChoices=[
 {key:'streak',title:'Günlük seri hatırlatıcısı',help:'Bugünkü hedefine henüz ulaşmadıysan akşam hatırlatma alırsın. Siteye uğramış olman bunu değiştirmez.'},
 {key:'comeback',title:'Genel hatırlatıcılar',help:'Son ziyaretinden 4, 7, 12, 21 ve 30 gün sonra, ardından her 30 günde bir geri dönüş e-postası alırsın.'}
];

export function mailPanel(context){
 const prefix=context==='settings'?'mail-':'setup-mail-';
 const rows=mailChoices.map(({key,title,help})=>`
  <div class="mail-preference">
   <label for="${prefix}${key}">${title}</label>
   <button type="button" class="mail-switch" id="${prefix}${key}" data-mail-key="${key}" role="switch" aria-checked="false" aria-describedby="${prefix}${key}-help" disabled>
    <span class="mail-track" aria-hidden="true"><span class="mail-thumb"></span></span>
   </button>
   <p class="muted" id="${prefix}${key}-help">${help}</p>
  </div>`).join('');
 return `<div data-mail-panel>${rows}<small data-status role="status"></small><button type="button" data-retry hidden>Yeniden dene</button></div>`;
}

export async function bindMailPanel(panel,onPending=()=>{}){
 const status=panel.querySelector('[data-status]'), retry=panel.querySelector('[data-retry]');
 const buttons=[...panel.querySelectorAll('[data-mail-key]')];
 let pending=0;
 async function load(){
  retry.hidden=true;
  status.textContent='E-posta tercihleri yükleniyor…';
  buttons.forEach(b=>{b.disabled=true});
  try{
   const c=await client();
   const {data,error}=await c.rpc('ws_read_mail_preferences');
   if(error||!data)throw error;
   status.textContent='';
   for(const b of buttons){
    const category=b.dataset.mailKey;
    b.setAttribute('aria-checked',String(data[category]===true));
    b.disabled=false;
    b.onclick=async()=>{
     const wanted=b.getAttribute('aria-checked')!=='true';
     b.disabled=true;
     onPending(++pending);
     try{
      const {error}=await c.rpc('ws_set_mail_choice',{category,wanted});
      if(error)throw error;
      b.setAttribute('aria-checked',String(wanted));
      status.textContent='Tercihin kaydedildi.';
     }catch{
      status.textContent='Değişiklik doğrulanamadı. Tercihlerini yeniden yükle.';
      retry.hidden=false;
     }finally{
      b.disabled=false;
      onPending(--pending);
      retry.disabled=pending>0;
     }
    };
   }
  }catch{
   status.textContent='E-posta tercihleri okunamadı. Yeniden deneyebilir veya mevcut tercihlerle devam edebilirsin.';
   retry.hidden=false;
  }
 }
 retry.onclick=load;
 await load();
}
