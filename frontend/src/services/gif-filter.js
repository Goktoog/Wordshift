// These rules apply only to GIF discovery and provider metadata.
export const blockedGifTerms = [
  'sex', 'mex', 'seks', 'sexy', 'sexual', 'sexually', 'sexuality', 'sexting', 'sex tape',
  'cinsel', 'cinsellik', 'cinsel ilişki', 'porno', 'porn', 'pornografi', 'pornographic',
  'pornography', 'xxx', 'nsfw', 'hentai', 'erotik', 'erotic', 'erotica', 'onlyfans',
  'dick', 'dicks', 'dickpic', 'penis', 'penises', 'yarrak', 'yarak', 'vagina', 'vajina',
  'masturbation', 'masturbate', 'masturbating', 'masturbated', 'mastürbasyon', 'masturbasyon',
  'nude', 'nudes', 'nudity', 'naked', 'çıplak', 'çıplaklık', 'orgasm', 'orgazm',
  'blowjob', 'handjob', 'oral sex', 'anal sex', 'boobs', 'tits', 'pussy', 'dildo',
  'fuck', 'fucking', 'gangbang', 'hardcore porn', 'sevişmek', 'sikiş', 'tecavüz',
  'suicide', 'suicides', 'suicidal', 'suicidality', 'suicade', 'sucide', 'suiside',
  'intihar', 'özkıyım', 'self harm', 'self injury', 'self mutilation', 'kill myself',
  'kill yourself', 'killing myself', 'kys', 'end my life', 'take my own life',
  'kendimi öldürmek', 'kendimi öldüreceğim', 'kendine zarar', 'kendime zarar', 'canıma kıymak'
];

const substitutions = {'0':'o','1':'i','3':'e','4':'a','5':'s','7':'t','@':'a','$':'s','!':'i'};
function normalize(value) {
  return value.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/ı/g,'i')
    .replace(/\p{Cf}/gu,'');
}
const compact = text => normalize(text).replace(/[^a-z0-9]/g,'');
const terms = new Set(blockedGifTerms.map(compact));
const maxLength = Math.max(...Array.from(terms, word => word.length));
const inflected = /^(?:intihar|masturbasyon|cinsellik|cinsel|ciplak|pornograf|orgazm|tecavuz|sikis|sevisme|ozkiyim|suicid|masturbat|pornhub|kendimioldur|kendinioldur)/;

function matchesTerms(value) {
  const words = value.match(/[a-z0-9]+/g) || [];
  for (let start=0; start<words.length; start++) {
    let joined='';
    for (let end=start; end<words.length; end++) {
      joined+=words[end];
      if (terms.has(joined) || inflected.test(joined)) return true;
      // Catch padded spellings without turning a benign word like "Essex" into a match.
      if (terms.has(joined.replace(/(.)\1+/g,'$1'))) return true;
      if (joined.length >= maxLength) break;
    }
  }
  return false;
}

export function blockedGifText(text) {
  const plain = normalize(String(text ?? ''));
  const variants = plain.replace(/[013457@$!]/g, char => substitutions[char]);
  return matchesTerms(plain) || (variants !== plain && matchesTerms(variants));
}
