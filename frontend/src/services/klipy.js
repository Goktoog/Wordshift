import { klipyApiKey } from './klipy-config.js';

export const klipyEnabled = Boolean(klipyApiKey);
const base = 'https://api.klipy.com/api/v1/' + encodeURIComponent(klipyApiKey) + '/gifs/';
const validSlug = /^[a-z0-9][a-z0-9_-]{0,249}$/i;

function mediaUrl(format) {
  const url=typeof format==='string' ? format : format?.url;
  try {
    const parsed=new URL(url);
    return parsed.origin==='https://static.klipy.com' && !parsed.username && !parsed.password ? url : '';
  } catch { return ''; }
}

export function storedKlipyMedia(key, path) {
  if (!key?.startsWith('klipy:') || !validSlug.test(key.slice(6)) || typeof path!=='string' || path.length>512 ||
      !/^\/ii\/(?:[A-Za-z0-9_-]+\/)+[A-Za-z0-9_-]+\.gif$/.test(path)) return null;
  return {src:'https://static.klipy.com'+path,source:'https://klipy.com/gifs/'+key.slice(6)};
}

function gif(item, fromItems = false) {
  if (!item || (item.type !== 'gif' && !(fromItems && item.type == null)) || !validSlug.test(item.slug || '') || item.nsfw === true) return null;
  const files=item.file;
  const src=mediaUrl(files?.md?.gif) || mediaUrl(files?.hd?.gif) || mediaUrl(files?.sm?.gif);
  if (!src) return null;
  const key='klipy:'+item.slug, path=new URL(src).pathname;
  return {key, title:item.title || 'GIF', src,
    path:storedKlipyMedia(key,path)?.src===src ? path : null,
    thumbnail:mediaUrl(files?.sm?.gif) || mediaUrl(files?.xs?.gif) || src,
    source:'https://klipy.com/gifs/'+item.slug};
}

async function request(path, params, signal) {
  if (!klipyEnabled) throw Error('GIF araması henüz etkinleştirilmedi.');
  const query=new URLSearchParams({...params,content_filter:'high'});
  const response=await fetch(base+path+'?'+query,{signal,credentials:'omit',cache:'no-store'});
  if (response.status===429) throw Error('GIF arama sınırına ulaşıldı. Biraz sonra tekrar dene.');
  if (!response.ok) throw Error('KLIPY’ye ulaşılamadı.');
  const payload=await response.json();
  if (payload.result!==true || !Array.isArray(payload.data?.data)) throw Error('GIF sonuçları alınamadı.');
  return payload.data;
}

export async function findGifs(term, page, signal) {
  const params={page:page || 1,per_page:16,locale:'tr',format_filter:'gif'};
  if (term) params.q=term;
  const data=await request(term?'search':'trending',params,signal);
  return {results:data.data.map(item=>gif(item)).filter(Boolean), next:data.has_next===true ? params.page+1 : null};
}

// Resolve only visible message attachments, in batches within the current render.
let pending=new Map();
async function resolveBatch() {
  const batch=pending;
  pending=new Map();
  try {
    const data=await request('items',{slugs:[...batch.keys()].join(',')});
    const bySlug=new Map(data.data.map(item=>[item.slug,gif(item,true)]));
    for (const [slug,list] of batch) list.forEach(({resolve})=>resolve(bySlug.get(slug) || null));
  } catch(error) {
    for (const list of batch.values()) list.forEach(({reject})=>reject(error));
  }
}
export function readKlipyGif(key) {
  const slug=key.slice('klipy:'.length);
  if (!validSlug.test(slug)) return Promise.resolve(null);
  return new Promise((resolve,reject)=>{
    if (!pending.size) queueMicrotask(resolveBatch);
    if (!pending.has(slug)) pending.set(slug,[]);
    pending.get(slug).push({resolve,reject});
  });
}
