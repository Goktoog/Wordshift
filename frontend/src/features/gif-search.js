import { findGifs, klipyEnabled } from '../services/klipy.js';
import { blockedGifText } from '../services/gif-filter.js';

export function gifSearch(host,choose) {
  host.innerHTML='<div class="dm-gif-search"><input type="search" maxlength="50" placeholder="Search KLIPY" aria-label="GIF ara"></div>'+
    '<div class="dm-gif-scroll"><div class="dm-gifs"></div><div data-end></div></div><p role="status"></p><button type="button" data-more hidden>Daha fazla GIF</button>';
  const input=host.querySelector('input'),scroll=host.querySelector('.dm-gif-scroll'),grid=host.querySelector('.dm-gifs');
  const end=host.querySelector('[data-end]'),status=host.querySelector('[role=status]'),more=host.querySelector('[data-more]');
  let session,delay,observer;
  function stop(){
    clearTimeout(delay);session?.controller.abort();session=null;observer?.disconnect();
  }
  function append(result){
    const card=document.createElement('div'),button=document.createElement('button'),img=document.createElement('img'),source=document.createElement('a');
    button.type='button';button.title=result.title;button.setAttribute('aria-label',result.title);
    img.loading='lazy';img.referrerPolicy='no-referrer';img.src=result.thumbnail;img.alt='';
    button.append(img);button.onclick=()=>choose(result);
    source.href=result.source;source.target='_blank';source.rel='noopener noreferrer';source.textContent='↗';
    source.setAttribute('aria-label',result.title+' · KLIPY’de aç');source.title='KLIPY’de aç';
    card.append(button,source);grid.append(card);
  }
  async function load(){
    const s=session;
    if(!s || s.busy || s.done)return;
    observer?.unobserve(end);s.busy=true;more.hidden=true;status.textContent='GIF’ler yükleniyor…';
    const controller=new AbortController();
    const cancel=()=>controller.abort();
    s.controller.signal.addEventListener('abort',cancel,{once:true});
    const timeout=setTimeout(cancel,20000);
    try {
      const {results,next}=await findGifs(s.term,s.cursor,controller.signal);
      if(session!==s)return;
      for(const result of results){if(!s.seen.has(result.key)){s.seen.add(result.key);append(result);}}
      s.done=!next || JSON.stringify(next)===JSON.stringify(s.cursor);s.cursor=next;
      status.textContent=s.seen.size || !s.done?'':'Bu aramayla eşleşen GIF bulunamadı.';
      more.textContent='Daha fazla GIF';more.hidden=s.done || Boolean(observer);
      if(!s.done)observer?.observe(end);
    }catch(e){if(session===s){status.textContent=e.name==='AbortError'?'GIF araması zaman aşımına uğradı.':e.message;more.textContent='Tekrar dene';more.hidden=false;}}
    finally{clearTimeout(timeout);s.controller.signal.removeEventListener('abort',cancel);s.busy=false;}
  }
  function reset(term,debounce){
    stop();scroll.scrollTop=0;grid.replaceChildren();more.hidden=true;status.textContent='';
    if(blockedGifText(term)){status.textContent='Bu ifadeyle GIF aranamaz.';return;}
    if(!klipyEnabled){input.disabled=true;status.textContent='GIF araması henüz etkinleştirilmedi.';return;}
    session={term:term.trim(),controller:new AbortController(),seen:new Set(),cursor:null,busy:false,done:false};
    if(debounce)delay=setTimeout(load,300);else void load();
  }
  if(window.IntersectionObserver)observer=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting))void load();
  },{root:scroll,rootMargin:'0px 0px 40px'});
  more.onclick=load;
  input.oninput=()=>reset(input.value,true);
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();reset(input.value,false);}};
  return {start(){input.value='';reset('',false);},stop};
}
