import { commonsMedia } from '../services/commons-gifs.js';
import { gifSearch } from './gif-search.js';
const categories = [
  ['Yüz ifadeleri','😀 😃 😄 😁 😆 😅 😂 🤣 🥲 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😋 😛 😜 🤪 🤨 🧐 🤓 😎 🥳 🤩 😏 😒 😞 😔 😟 😕 🙁 ☹️ 😣 😖 😫 😩 🥺 😢 😭 😤 😠 😡 🤯 😳 🥵 🥶 😱 😨 😰 😥 🤗 🤔 🫢 🤫 🤥 😶 😐 😑 😬 🙄 😮 😲 🥱 😴 🤤 😵 🤐 🥴 🤢 🤧 😷 🤠 👻 👽 🤖 👋 👏 👍 👎 🙌 🤝 💪 🫶'],
  ['Hayvanlar','🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🐤 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄 🐝 🪲 🦋 🐌 🐞 🐜 🐢 🐍 🦎 🐙 🦑 🦀 🐠 🐬 🐳 🦈 🦒 🐘 🦘 🦔'],
  ['Yiyecek ve içecek','🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍈 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🍆 🥑 🥦 🥕 🌽 🥔 🥐 🥖 🧀 🥚 🍳 🥞 🥓 🍔 🍟 🍕 🌮 🥗 🍣 🍜 🍝 🍩 🍪 🎂 🍦 🍫 ☕ 🍵 🥛 🧃'],
  ['Aktiviteler','⚽ 🏀 🏈 ⚾ 🎾 🏐 🏉 🎱 🏓 🏸 🥅 ⛳ 🏹 🥊 🥋 🎣 🤿 🛹 🛼 ⛸️ 🎿 🏂 🏋️ 🚴 🧗 🏊 🏆 🥇 🎨 🎭 🎬 🎤 🎧 🎹 🎸 🎲 ♟️ 🎯 🎮 🧩 🎳'],
  ['Seyahat ve yerler','🚗 🚕 🚙 🚌 🚎 🏎️ 🚓 🚑 🚒 🚚 🚲 🛵 🏍️ 🚂 🚆 🚇 🚊 ✈️ 🚁 🚀 🛸 🚢 ⛵ 🛶 🗺️ 🗽 🗼 🗿 🏰 🏟️ 🏔️ 🌋 🏝️ 🏖️ 🏜️ 🏡 🌁 🌃 🌉 🎡 🎢'],
  ['Nesneler','⌚ 📱 💻 ⌨️ 🖥️ 🖨️ 🖱️ 📷 📸 🎥 📺 📻 🎙️ ⏰ ⏳ 🔋 🔌 💡 🔦 🕯️ 🧯 💰 💳 💎 ⚙️ 🔧 🔨 🔑 🗝️ 🧲 🎁 🎈 ✉️ 📦 📚 📖 ✏️ 🖊️ 📎 🔍 🔔'],
  ['Simgeler','❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 💖 💕 💞 💯 💢 💥 💫 💬 ✨ ⭐ 🌟 🔥 🎵 🎶 ❗ ❓ ⁉️ ✅ ❌ ⭕ ⚠️ ♻️ ➕ ➖ ✖️ ➗ ➡️ ⬅️ ⬆️ ⬇️ 🔁 🔀 ♾️ ✔️']
];

// Only pre-v15 messages can refer to these discontinued local GIFs.
const legacy=new Set(['cheer','love','wow','wink','sleep','laugh','cool','party']);
export const gifPath = key => commonsMedia(key)?.src || (legacy.has(key) ? './assets/chat-gifs/'+key+'.gif' : '');
const icons=['😀','🐾','🥤','🏋️','🏔️','💡','❤️'];

export function mountPicker(panel,insert,chooseGif,close) {
  panel.innerHTML='<div class="dm-picker-tabs" role="group" aria-label="İfade türü"><button type="button" data-kind="emoji">Emoji</button><button type="button" data-kind="gif">GIF</button><button type="button" data-close aria-label="İfade panelini kapat" title="Kapat">×</button></div>'+
    '<div data-emoji-pane><div class="dm-category-icons" role="group" aria-label="Emoji kategorileri"></div><div class="dm-emojis"></div></div><div data-gif-pane hidden></div>';
  const emojiPane=panel.querySelector('[data-emoji-pane]'),gifPane=panel.querySelector('[data-gif-pane]');
  const strip=panel.querySelector('.dm-category-icons'),choices=panel.querySelector('.dm-emojis');
  const search=gifSearch(gifPane,chooseGif);
  function category(index){
    Array.from(strip.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    choices.replaceChildren(...categories[index][1].split(' ').map(value=>{
      const b=document.createElement('button');b.type='button';b.textContent=value;b.onclick=()=>insert(value);return b;
    }));
    choices.scrollTop=0;
  }
  categories.forEach(([name],i)=>{
    const b=document.createElement('button');b.type='button';b.textContent=icons[i];b.title=name;b.setAttribute('aria-label',name);
    b.onclick=()=>category(i);strip.append(b);
  });
  function show(kind){
    const gifs=kind==='gif';
    panel.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===kind)));
    emojiPane.hidden=gifs;gifPane.hidden=!gifs;
    if(gifs)search.start();else search.stop();
  }
  panel.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{if(b.getAttribute('aria-pressed')!=='true')show(b.dataset.kind);});
  panel.querySelector('[data-close]').onclick=close;
  category(0);show('emoji');
  return {reset(){category(0);show('emoji');},stop:search.stop};
}
