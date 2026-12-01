import { giphyApiKey } from './giphy-config.js';

const endpoint = 'https://api.giphy.com/v1/gifs';
const gifId = /^[a-zA-Z0-9]{1,80}$/;
export const giphyEnabled = Boolean(giphyApiKey);

function mediaUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && /^(?:media\d*|i)\.giphy\.com$/.test(url.host) ? value : '';
  } catch { return ''; }
}

function ratedGif(item) {
  if (item?.rating !== 'g' || !gifId.test(item.id || '')) return null;
  const src = mediaUrl(item.images?.original?.url);
  if (!src) return null;
  return {
    key: 'giphy:' + item.id, src, thumbnail: mediaUrl(item.images.fixed_width?.url) || src,
    title: item.alt_text || item.title || 'GIF', source: 'https://giphy.com/gifs/' + item.id,
    analytics: item.analytics
  };
}

async function request(path, params, signal) {
  if (!giphyEnabled) throw Error('GIF araması henüz etkinleştirilmedi.');
  const query = new URLSearchParams({...params, api_key: giphyApiKey});
  const response = await fetch(endpoint + path + '?' + query, {signal, credentials:'omit', cache:'no-store'});
  if (response.status === 429) throw Error('GIF arama sınırına ulaşıldı. Biraz sonra tekrar dene.');
  if (!response.ok) throw Error('GIPHY’ye ulaşılamadı.');
  return response.json();
}

// A thread can reveal several messages together. Resolve their IDs in one request.
let pending = new Map();
async function readBatch() {
  const batch = pending;
  pending = new Map();
  try {
    const data = await request('', {ids:[...batch.keys()].join(',')});
    const byId = new Map(data.data.map(item => [item.id, ratedGif(item)]));
    for (const [id, listeners] of batch) listeners.forEach(({resolve}) => resolve(byId.get(id) || null));
  } catch (error) {
    for (const listeners of batch.values()) listeners.forEach(({reject}) => reject(error));
  }
}

export function readGiphyGif(key) {
  const id = key.slice('giphy:'.length);
  if (!gifId.test(id)) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    if (!pending.size) queueMicrotask(readBatch);
    if (!pending.has(id)) pending.set(id, []);
    pending.get(id).push({resolve, reject});
  });
}
