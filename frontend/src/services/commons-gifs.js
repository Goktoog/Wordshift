// Store only a Commons file reference. The GIF itself is served by Wikimedia.
const mediaRoot = 'https://upload.wikimedia.org/wikipedia/commons/';
const fileRef = /^wm:([0-9a-f])\/([0-9a-f]{2})\/([^/?#\\\s]+\.gif)$/i;
export function commonsMedia(key) {
  if (typeof key !== 'string' || key.length>1200) return null;
  const match=fileRef.exec(key);
  if (!match || match[1]!==match[2][0]) return null;
  return {src:mediaRoot+key.slice(3),source:'https://commons.wikimedia.org/wiki/File:'+match[3]};
}

const topics=['cat','dog','dance','smile','laugh','celebration','happy'];
const aliases=new Map(Object.entries({kedi:'cat',köpek:'dog',dans:'dance',kahkaha:'laugh',gülmek:'laugh',gülme:'laugh',komik:'funny',mutlu:'happy',üzgün:'sad',kalp:'heart',sevgi:'love',şaşkın:'surprised',alkış:'clapping',kutlama:'celebration',selam:'wave'}));
export const suggestionTopic=()=>topics[Math.floor(Math.random()*topics.length)];

export async function findGifs(term,cursor,signal) {
  const keywords=aliases.get(term.toLocaleLowerCase('tr')) || term;
  const query=new URLSearchParams({
    action:'query',format:'json',formatversion:'2',origin:'*',generator:'search',
    gsrnamespace:'6',gsrlimit:'16',gsrsearch:keywords+' filemime:gif -incategory:"Still GIF files"',
    prop:'imageinfo',iiprop:'url|mime|size',iiurlwidth:'250',...cursor
  });
  const response=await fetch('https://commons.wikimedia.org/w/api.php?'+query,{signal,credentials:'omit'});
  if(!response.ok)throw Error('GIF kaynağına ulaşılamadı.');
  const data=await response.json();
  if(data.error)throw Error('GIF araması tamamlanamadı.');
  const results=[];
  for(const page of (data.query?.pages||[]).sort((a,b)=>a.index-b.index)){
    const info=page.imageinfo?.[0];
    if(info?.mime!=='image/gif' || info.duration===0 || !info.url?.startsWith(mediaRoot))continue;
    const key='wm:'+info.url.slice(mediaRoot.length).split('?')[0];
    const media=commonsMedia(key);
    if(media){
      const thumbnail=info.thumburl?.startsWith(mediaRoot+'thumb/') ? info.thumburl : media.src;
      results.push({key,...media,thumbnail,title:page.title.replace(/^File:/,'').replace(/\.gif$/i,'')});
    }
  }
  return {results,next:data.continue||null};
}
