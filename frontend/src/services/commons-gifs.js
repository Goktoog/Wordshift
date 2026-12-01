// Store only a Commons file reference. The GIF itself is served by Wikimedia.
const mediaRoot = 'https://upload.wikimedia.org/wikipedia/commons/';
const fileRef = /^wm:([0-9a-f])\/([0-9a-f]{2})\/([^/?#\\\s]+\.gif)$/i;
export function commonsMedia(key) {
  if (typeof key !== 'string' || key.length>1200) return null;
  const match=fileRef.exec(key);
  if (!match || match[1]!==match[2][0]) return null;
  return {src:mediaRoot+key.slice(3),source:'https://commons.wikimedia.org/wiki/File:'+match[3]};
}
