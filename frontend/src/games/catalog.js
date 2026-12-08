import { tile } from '../ui/components.js';

const games = [
  ['runner', '🏃', 'Word Runner', 'Engelleri aş, doğru cevabı yetiştir'],
  ['battle', '⚓', 'Amiral Battı', 'Kelimeyi bil, botun gemisini vur'],
  ['blocks', '▦', 'Kelime blokları', 'İngilizce ve Türkçe blokları eşleştir'],
  ['meteor', '🚀', 'Meteor avı', 'Doğru karşılığı vur'],
  ['sentences', '▤', 'Cümle Düellosu', 'Seviyeye uygun hazır cümleleri kur'],
  ['buzzer', '<img src="./assets/mascots/buzzer-donkey.webp" class="buzzer-mascot" width="44" height="44" alt="">', 'Kafanı Kırarım', 'Düğmeye önce bas, doğru cevapla rakibin canını azalt'],
  ['tower', '🧊', 'Kelime Kulesi', 'Doğru platformu seç, bir kat yukarı zıpla'],
  ['detective', '🔎', 'Kelime Dedektifi', 'Türkçe ipucundan İngilizce kelimeyi harf harf çöz'],
  ['crossing', '🐔', 'Kelime Geçidi', 'Doğru cevabı bul, tavuğu karşıya geçir'],
  ['draw','🎨','Çiz ve Bil','Kelimeyi çiz, arkadaşının çizimini tahmin et'],
  ['dungeon','⚔','Zindan Düellosu','Kelimeleri bil, kahramanının kartlarıyla zindanda düello yap'],
  ['taboo','💥','Yasak Kelime','Dört yasak sözcüğü kullanmadan kelimeyi anlat'],
];

export const gameIcons=Object.fromEntries(games.map(([id,icon])=>[id,icon]));
export const gameTitles = Object.fromEntries(games.map(([id,,title])=>[id,title]));
export const gameModes = games.map(([mode]) => mode);
export const gameTiles = () => games.map(([mode, icon, title, description]) =>
  tile(icon, title, description, mode)
).join('');

export const onlineGamePicker=()=>'<label>Çevrimiçi oyun<select id="onlineGamePick">'+
  games.map(([id,,title])=>`<option value="${id}">${title}</option>`).join('')+'</select></label>';
