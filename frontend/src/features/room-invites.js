import { escape } from '../core/utils.js';
import { user, page } from '../core/state.js';
import { contacts, profilePhotos } from '../services/social.js';
import { client } from '../services/cloud.js';
import { gameTitles } from '../games/catalog.js';
import { inviteSound, toast } from '../ui/feedback.js';

async function invitations(action,room=null,peer=null){
 const c=await client();
 const {data,error}=await c.rpc('wordshift_room_invites',{action,room_key:room,peer});
 if(error?.code==='PGRST202')throw Error(action==='resend'
  ? 'Davet gönderilemedi. Oda kodunu kopyalayıp arkadaşına gönderebilirsin.'
  : 'Oyun davetleri şu anda kullanılamıyor.');
 if(error)throw Error(error.message);
 return data;
}

export function mountInvitePicker(host,room){
 const owner=user;
 host.innerHTML='<h3>Arkadaşlar</h3><div data-list></div><p role="status"></p><button data-more hidden>Daha fazla göster</button>';
 const list=host.querySelector('[data-list]'),more=host.querySelector('[data-more]'),note=host.querySelector('[role=status]');
 const sent=new Map(),pending=new Set();
 function labels(){
  for(const button of list.querySelectorAll('[data-invite-user]')){
   const id=button.dataset.inviteUser,remaining=Math.max(0,Math.ceil(((sent.get(id)||0)-Date.now())/1000));
   button.disabled=pending.has(id)||remaining>0;
   button.textContent=pending.has(id)?'Gönderiliyor…':remaining?'Gönderildi ('+remaining+' sn)':sent.has(id)?'Tekrar davet et':'Davet et';
  }
 }
 const clock=window.setInterval(()=>{if(host.isConnected)labels();else window.clearInterval(clock)},250);
 let offset=0,request=0;
 async function load(){
  const ticket=++request;
  more.hidden=true;note.textContent='Liste yükleniyor…';
  try{
   const people=await contacts(true,'',offset);
   if(!host.isConnected||request!==ticket||owner!==user)return;
   offset+=people.length;more.hidden=people.length<50;note.textContent=offset?'':'Davet etmek için birbirinizi takip etmelisiniz.';
   for(const person of people){
    const row=document.createElement('div');row.className='invite-person';
    row.innerHTML='<span class="person-initial">'+escape(person.name?.slice(0,1))+'</span><strong>'+escape(person.name)+'</strong><small>'+escape(person.level)+'</small><button>Davet et</button>';
    const button=row.querySelector('button');
    const id=person.user_id;button.dataset.inviteUser=id;
    button.onclick=async()=>{
     if(pending.has(id)||(sent.get(id)||0)>Date.now())return;
     pending.add(id);labels();note.textContent='';
     try{const result=await invitations('resend',room,id);sent.set(id,Date.now()+1000*result.seconds)}
     catch(e){note.textContent=e.message}
     finally{pending.delete(id);labels()}
    };
    list.append(row);
   }
   labels();
   if(people.length){
    const photos=await profilePhotos(people.map(p=>p.user_id)).catch(()=>[]);
    if(!host.isConnected||owner!==user)return;
    const urls=new Map(photos.map(p=>[p.user_id,p.avatar]));
    for(const button of list.querySelectorAll('[data-invite-user]')){
     const url=urls.get(button.dataset.inviteUser),face=button.parentElement.querySelector('.person-initial');
     if(!url||face.querySelector('img'))continue;
     const image=document.createElement('img');image.alt='';image.loading='lazy';
     image.onerror=()=>image.remove();image.src=url;face.append(image);
    }
   }
  }catch(e){if(ticket===request){note.textContent=e.message;more.hidden=false}}
 }
 more.onclick=()=>void load();
 void load();
}

let stop=null;
export function watchInvites(account,onJoin){
 stop?.();stop=null;
 if(!account||account.guest)return;
 const host=document.createElement('aside');host.className='invite-inbox';host.hidden=true;host.setAttribute('aria-label','Oyun davetleri');document.getElementById('app').append(host);
 let polling=false,acting=false,closed=false,signature='',announced=new Set();
 const live=()=>!closed&&user===account;
 async function refresh(){
  if(!live()||polling||acting)return;
  polling=true;
  try{
   const rows=await invitations('inbox');
   if(!live()||acting||!Array.isArray(rows))return;
   const ids=rows.map(i=>i.room+'/'+i.sentAt),key=ids.join(',');
   if(key===signature)return;signature=key;host.hidden=!rows.length;
   if(ids.some(id=>!announced.has(id)))inviteSound();
   announced=new Set(ids);
   host.innerHTML=rows.map(i=>'<section><small>OYUN DAVETİ</small><p><strong>'+escape(i.name)+'</strong> seni '+escape(gameTitles[i.mode])+' oynamaya davet etti.</p><button class="primary" data-join="'+escape(i.room)+'">Katıl</button> <button data-decline="'+escape(i.room)+'">Reddet</button></section>').join('');
   host.querySelectorAll('button').forEach(button=>button.onclick=async()=>{
    if(acting||!live())return;
    const join=button.dataset.join;
    if(join&&['play','study'].includes(page)&&!confirm('Bu çalışmadan ayrılıp davete katılmak istiyor musun?'))return;
    acting=true;button.disabled=true;
    try{
     await invitations(join?'accept':'decline',join||button.dataset.decline);
     if(live()&&join){const dialog=document.getElementById('dialog');if(dialog?.open)dialog.close();onJoin()}
    }catch(e){if(live())toast(e.message)}
    finally{acting=false;button.disabled=false;if(live()){signature='refresh';void refresh()}}
   });
  }catch{/* Retry when the connection returns. */}finally{polling=false}
 }
 const timer=window.setInterval(refresh,1000);
 stop=()=>{closed=true;window.clearInterval(timer);host.remove()};
 void refresh();
}
