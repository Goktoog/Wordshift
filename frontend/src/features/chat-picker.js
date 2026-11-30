const categories = [
  ['Yüz ifadeleri','😀 😃 😄 😁 😆 😅 😂 🤣 🥲 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😋 😛 😜 🤪 🤨 🧐 🤓 😎 🥳 🤩 😏 😒 😞 😔 😟 😕 🙁 ☹️ 😣 😖 😫 😩 🥺 😢 😭 😤 😠 😡 🤯 😳 🥵 🥶 😱 😨 😰 😥 🤗 🤔 🫢 🤫 🤥 😶 😐 😑 😬 🙄 😮 😲 🥱 😴 🤤 😵 🤐 🥴 🤢 🤧 😷 🤠 👻 👽 🤖 👋 👏 👍 👎 🙌 🤝 💪 🫶'],
  ['Hayvanlar','🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🐤 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄 🐝 🪲 🦋 🐌 🐞 🐜 🐢 🐍 🦎 🐙 🦑 🦀 🐠 🐬 🐳 🦈 🦒 🐘 🦘 🦔'],
  ['Yiyecek ve içecek','🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍈 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🍆 🥑 🥦 🥕 🌽 🥔 🥐 🥖 🧀 🥚 🍳 🥞 🥓 🍔 🍟 🍕 🌮 🥗 🍣 🍜 🍝 🍩 🍪 🎂 🍦 🍫 ☕ 🍵 🥛 🧃'],
  ['Aktiviteler','⚽ 🏀 🏈 ⚾ 🎾 🏐 🏉 🎱 🏓 🏸 🥅 ⛳ 🏹 🥊 🥋 🎣 🤿 🛹 🛼 ⛸️ 🎿 🏂 🏋️ 🚴 🧗 🏊 🏆 🥇 🎨 🎭 🎬 🎤 🎧 🎹 🎸 🎲 ♟️ 🎯 🎮 🧩 🎳'],
  ['Seyahat ve yerler','🚗 🚕 🚙 🚌 🚎 🏎️ 🚓 🚑 🚒 🚚 🚲 🛵 🏍️ 🚂 🚆 🚇 🚊 ✈️ 🚁 🚀 🛸 🚢 ⛵ 🛶 🗺️ 🗽 🗼 🗿 🏰 🏟️ 🏔️ 🌋 🏝️ 🏖️ 🏜️ 🏡 🌁 🌃 🌉 🎡 🎢'],
  ['Nesneler','⌚ 📱 💻 ⌨️ 🖥️ 🖨️ 🖱️ 📷 📸 🎥 📺 📻 🎙️ ⏰ ⏳ 🔋 🔌 💡 🔦 🕯️ 🧯 💰 💳 💎 ⚙️ 🔧 🔨 🔑 🗝️ 🧲 🎁 🎈 ✉️ 📦 📚 📖 ✏️ 🖊️ 📎 🔍 🔔'],
  ['Simgeler','❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 💖 💕 💞 💯 💢 💥 💫 💬 ✨ ⭐ 🌟 🔥 🎵 🎶 ❗ ❓ ⁉️ ✅ ❌ ⭕ ⚠️ ♻️ ➕ ➖ ✖️ ➗ ➡️ ⬅️ ⬆️ ⬇️ 🔁 🔀 ♾️ ✔️']
];
export const gifNames = {
  cheer:'Yaşasın',love:'Sevgi',wow:'Şaşırdım',wink:'Göz kırpma',
  sleep:'Uykum geldi',laugh:'Kahkaha',cool:'Havalı',party:'Kutlama'
};
export const gifPath = key => Object.hasOwn(gifNames,key) ? './assets/chat-gifs/'+key+'.gif' : '';

export function mountPicker(panel, insert, chooseGif) {
  panel.innerHTML = '<div class="dm-picker-tabs" role="group" aria-label="İfade türü"><button type="button" data-kind="emoji">Emoji</button><button type="button" data-kind="gif">GIF</button></div>'+
    '<label class="dm-category">Kategori <select aria-label="Emoji kategorisi"></select></label><div class="dm-choices"></div>';
  const select=panel.querySelector('select'), choices=panel.querySelector('.dm-choices');
  categories.forEach(([name],i)=>select.add(new Option(name,String(i))));
  function show(kind) {
    const emojis=kind==='emoji';
    panel.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===kind)));
    select.parentElement.hidden=!emojis;
    choices.className=emojis?'dm-choices dm-emojis':'dm-choices dm-gifs';
    const items=emojis?categories[Number(select.value)][1].split(' '):Object.keys(gifNames);
    choices.replaceChildren(...items.map(value=>{
      const b=document.createElement('button'); b.type='button';
      if(emojis){b.textContent=value;b.onclick=()=>insert(value);}
      else {
        const img=document.createElement('img'); img.src=gifPath(value); img.alt=gifNames[value]; img.loading='lazy';
        b.append(img); b.title=gifNames[value]; b.onclick=()=>chooseGif(value);
      }
      return b;
    }));
    choices.scrollTop=0;
  }
  select.onchange=()=>show('emoji');
  panel.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>show(b.dataset.kind));
  show('emoji');
  return ()=>{select.value='0';show('emoji');};
}
