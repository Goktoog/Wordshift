import { tile, menuArt } from '../ui/components.js';

const games = [
  ['runner', menuArt('runner'), 'Word Runner', 'Engelleri aş, doğru cevabı yetiştir'],
  ['battle', menuArt('battle'), 'Amiral Battı', 'Kelimeyi bil, botun gemisini vur'],
  ['blocks', menuArt('blocks'), 'Kelime blokları', 'İngilizce ve Türkçe blokları eşleştir'],
  ['meteor', menuArt('meteor'), 'Meteor avı', 'Doğru karşılığı vur'],
  ['sentences', menuArt('sentences'), 'Cümle Düellosu', 'Seviyeye uygun hazır cümleleri kur'],
  ['buzzer', '<img src="./assets/mascots/buzzer-donkey.webp" class="buzzer-mascot" width="44" height="44" alt="">', 'Kafanı Kırarım', 'Düğmeye önce bas, doğru cevapla rakibin canını azalt'],
  ['tower', menuArt('tower'), 'Kelime Kulesi', 'Doğru platformu seç, bir kat yukarı zıpla'],
  ['detective', menuArt('detective'), 'Kelime Dedektifi', 'Türkçe ipucundan İngilizce kelimeyi harf harf çöz'],
  ['crossing', menuArt('crossing'), 'Kelime Geçidi', 'Doğru cevabı bul, tavuğu karşıya geçir'],
  ['draw',menuArt('draw'),'Çiz ve Bil','Kelimeyi çiz, arkadaşının çizimini tahmin et'],
  ['dungeon',menuArt('dungeon'),'Zindan Düellosu','Kelimeleri bil, kahramanının kartlarıyla zindanda düello yap'],
  ['taboo',menuArt('taboo'),'Yasak Kelime','Dört yasak sözcüğü kullanmadan kelimeyi anlat'],
];

export const gameIcons=Object.fromEntries(games.map(([id,icon])=>[id,icon]));
export const gameTitles = Object.fromEntries(games.map(([id,,title])=>[id,title]));
export const gameModes = games.map(([mode]) => mode);
export const gameTiles = () => games.map(([mode, icon, title, description]) =>
  tile(icon, title, description, mode)
).join('');

export const onlineGamePicker=()=>'<label>Çevrimiçi oyun<select id="onlineGamePick">'+
  games.map(([id,,title])=>`<option value="${id}">${title}</option>`).join('')+'</select></label>';
