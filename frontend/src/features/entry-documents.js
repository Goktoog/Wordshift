import { $ } from '../core/utils.js';
import { siteTopic, renderSiteInfo } from './site-info.js';

const edition='2026-12-22.1';
const redirectKey='ws57-signup-step';
export function signupRecord(){
 return {termsAccepted:edition,noticeRead:edition,at:new Date().toISOString()};
}
export function resetSignupRules(signup){
 $('signupAgreements').hidden=!signup;
 for(const input of $('signupAgreements').querySelectorAll('input')){
  input.checked=false;
  input.disabled=!signup;
  input.required=signup;
 }
}
export function checkedSignupRules(root=$('signupAgreements')){
 const missing=root.querySelector('input:not(:checked)');
 if(!missing)return true;
 missing.focus();
 missing.reportValidity?.();
 return false;
}
export function prepareGoogle(signup){
 try{
  sessionStorage.removeItem('ws-mail-signup');
  sessionStorage.removeItem(redirectKey);
  if(signup)sessionStorage.setItem(redirectKey,JSON.stringify(signupRecord()));
 }catch{/* First sign-in can still ask before opening the workspace. */}
}
export function readRegistration(account){
 const email=account.user_metadata?.ws_registration;
 let pending;
 try{pending=JSON.parse(sessionStorage.getItem(redirectKey));}catch{}
 prepareGoogle(false);
 const isGoogle=account.app_metadata?.provider==='google';
 const record=isGoogle?pending:email;
 if(record?.termsAccepted!==edition||record?.noticeRead!==edition)return null;
 const t=Date.parse(record.at);
 if(!Number.isFinite(t))return null;
 if(isGoogle&&(Date.now()<t||Date.now()-t>1800000||!(Date.parse(account.created_at)>=t-5000)))return null;
 return {termsAccepted:edition,noticeRead:edition,at:new Date(t).toISOString()};
}

// Supabase may create a new Google account from the sign-in tab.
// Ask once before creating its first workspace, never for an existing member.
export function confirmNewWorkspace(account){
 const dialog=document.createElement('dialog');
 dialog.className='ws-first-access';
 dialog.setAttribute('aria-labelledby','newAccountTitle');
 const google=account.app_metadata?.provider==='google';
 dialog.innerHTML='<h2 id="newAccountTitle">WordShift’e hoş geldin</h2>'+
  '<p class="muted">'+(google?'Google’daki adın profilinde ve sıralamalarda görünebilir. Profilinden takma ad seçebilirsin.':'Çalışma alanını oluşturmadan önce üyelik bilgilerini incele.')+'</p>'+
  '<div class="ws-first-checks"></div><div class="ws-first-actions"><button type="button">Vazgeç</button><button type="button" class="primary">Devam et</button></div>';
 const checks=dialog.querySelector('.ws-first-checks');
 for(const label of $('signupAgreements').querySelectorAll('.ws-agree')){
  const copy=label.cloneNode(true);
  const input=copy.querySelector('input');
  input.id+='New';
  copy.querySelector('span').id=input.id+'Label';
  input.setAttribute('aria-labelledby',input.id+'Label');
  input.checked=false;input.required=true;input.disabled=false;
  checks.append(copy);
 }
 document.body.append(dialog);
 return new Promise(resolve=>{
  let accepted=null;
  const [cancel,ok]=dialog.querySelectorAll('button');
  dialog.onclose=()=>{dialog.remove();resolve(accepted);};
  cancel.onclick=()=>dialog.close();
  ok.onclick=()=>{if(checkedSignupRules(checks)){accepted=signupRecord();dialog.close();}};
  dialog.showModal();
 });
}

function readInPlace(opener,key){
 const dialog=document.createElement('dialog');
 dialog.className='ws-doc-reader';
 dialog.setAttribute('aria-labelledby','wsReadingTitle');
 dialog.innerHTML='<div class="ws-reader-bar"><button type="button" class="ws-reader-back" hidden>← Geri</button><strong>◈ wordshift<span>.</span></strong>'+
   '<button type="button" class="ws-reader-close" aria-label="Pencereyi kapat">×</button></div>'+
   '<div class="ws-reader-body" tabindex="0"></div>'+
   '<div class="ws-reader-actions"><button type="button" class="primary">Kapat</button></div>';
 const body=dialog.querySelector('.ws-reader-body');
 const back=dialog.querySelector('.ws-reader-back');
 const stack=[];
 let current=key;
 function open(topic,position=0){
  current=topic;
  renderSiteInfo(body,topic,{popup:true});
  body.querySelector('h1').id='wsReadingTitle';
  back.hidden=!stack.length;
  body.scrollTop=position;
  if(dialog.open)body.focus({preventScroll:true});
 }
 back.onclick=()=>{const entry=stack.pop();if(entry)open(entry.topic,entry.position);};
 dialog.querySelectorAll('.ws-reader-close,.ws-reader-actions button').forEach(button=>button.onclick=()=>dialog.close());
 dialog.addEventListener('click',event=>{
  if(event.target===dialog){
   const box=dialog.getBoundingClientRect();
   if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();
   return;
  }
  const a=event.target.closest('a');
  if(!a)return;
  const topic=siteTopic(a.getAttribute('href')||'');
  if(topic){
   event.preventDefault();
   if(current!==topic)stack.push({topic:current,position:body.scrollTop});
   open(topic);
  }else if(a.hasAttribute('data-ws-mail')){event.preventDefault();dialog.close();}
 });
 dialog.onclose=()=>{dialog.remove();if(opener.isConnected)opener.focus({preventScroll:true});};
 document.body.append(dialog);
 open(key);
 dialog.showModal();
 body.focus({preventScroll:true});
}
export function bindEntryDocuments(){
 document.addEventListener('click',event=>{
  const row=event.target.closest?.('.ws-agree');
  if(row&&!event.target.closest('input,a')&&!event.defaultPrevented){
   row.querySelector('input').click();
   return;
  }
  const a=event.target.closest?.('a[data-entry-doc]');
  if(!a||event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||event.button>0)return;
  const key=siteTopic(a.getAttribute('href'));
  if(!key)return;
  event.preventDefault();
  readInPlace(a,key);
 });
}
