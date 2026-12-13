// Amounts as each language writes and says them: ₹೮೪೦ and "ಎಂಟುನೂರ ನಲವತ್ತು ರೂಪಾಯಿ". Display only: what is paid is
// always the number of paise the server has.
import { MR, numberWord } from './nlu.js';

// The first digit of each script. English and Urdu-style digits stay 0-9.
const ZERO = { hi: 0x966, mr: 0x966, bn: 0x9E6, ta: 0xBE6, te: 0xC66, kn: 0xCE6, ml: 0xD66 };
export const localDigits = (lang, text) => ZERO[lang] ? String(text).replace(/\d/g, d => String.fromCharCode(ZERO[lang] + Number(d))) : String(text);
export const plainDigits = text => String(text).replace(/[०-९০-৯௦-௯౦-౯೦-೯൦-൯]/gu, ch => { const c = ch.charCodeAt(0); return String(c - Math.max(...Object.values(ZERO).filter(z => z <= c))); });

const split = text => text.trim().split(/\s+/);
const TA = { units: split('ஒன்று இரண்டு மூன்று நான்கு ஐந்து ஆறு ஏழு எட்டு ஒன்பது'), teens: split('பத்து பதினொன்று பன்னிரண்டு பதிமூன்று பதினான்கு பதினைந்து பதினாறு பதினேழு பதினெட்டு பத்தொன்பது'),
  tens: split('இருபது முப்பது நாற்பது ஐம்பது அறுபது எழுபது எண்பது தொண்ணூறு'), joined: split('இருபத்து முப்பத்து நாற்பத்து ஐம்பத்து அறுபத்து எழுபத்து எண்பத்து தொண்ணூற்று') };
const TE = { units: split('ఒకటి రెండు మూడు నాలుగు ఐదు ఆరు ఏడు ఎనిమిది తొమ్మిది'), teens: split('పది పదకొండు పన్నెండు పదమూడు పద్నాలుగు పదిహేను పదహారు పదిహేడు పద్దెనిమిది పందొమ్మిది'), tens: split('ఇరవై ముప్పై నలభై యాభై అరవై డెబ్బై ఎనభై తొంభై') };
const ML = { units: split('ഒന്ന് രണ്ട് മൂന്ന് നാല് അഞ്ച് ആറ് ഏഴ് എട്ട് ഒമ്പത്'), teens: split('പത്ത് പതിനൊന്ന് പന്ത്രണ്ട് പതിമൂന്ന് പതിനാല് പതിനഞ്ച് പതിനാറ് പതിനേഴ് പതിനെട്ട് പത്തൊമ്പത്'),
  tens: split('ഇരുപത് മുപ്പത് നാല്പത് അമ്പത് അറുപത് എഴുപത് എൺപത് തൊണ്ണൂറ്'), joined: split('ഇരുപത്തി മുപ്പത്തി നാല്പത്തി അമ്പത്തി അറുപത്തി എഴുപത്തി എൺപത്തി തൊണ്ണൂറ്റി'), after: split('യൊന്ന് രണ്ട് മൂന്ന് നാല് യഞ്ച് യാറ് യേഴ് യെട്ട് യൊമ്പത്') };
const EN = { units: split('one two three four five six seven eight nine'), teens: split('ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'), tens: split('twenty thirty forty fifty sixty seventy eighty ninety') };
const table = (t, join) => n => n < 10 ? t.units[n - 1] : n < 20 ? t.teens[n - 10] : n % 10 ? join(t, Math.floor(n / 10) - 2, n % 10 - 1) : t.tens[n / 10 - 2];
// One to ninety-nine.
const SMALL = {
  en: table(EN, (t, i, j) => t.tens[i] + '-' + t.units[j]), ta: table(TA, (t, i, j) => t.joined[i] + ' ' + t.units[j]), te: table(TE, (t, i, j) => t.tens[i] + ' ' + t.units[j]), ml: table(ML, (t, i, j) => t.joined[i] + t.after[j]),
  mr: n => MR[n - 1], hi: n => numberWord('Devanagari', n), bn: n => numberWord('Bengali', n), kn: n => numberWord('Kannada', n)
};
const KN100 = split('ನೂರು ಇನ್ನೂರು ಮುನ್ನೂರು ನಾನೂರು ಐನೂರು ಆರುನೂರು ಏಳುನೂರು ಎಂಟುನೂರು ಒಂಬೈನೂರು'), TA100 = split('நூறு இருநூறு முன்னூறு நானூறு ஐந்நூறு அறுநூறு எழுநூறு எண்ணூறு தொள்ளாயிரம்'), ML100 = split('നൂറ് ഇരുനൂറ് മുന്നൂറ് നാനൂറ് അഞ്ഞൂറ് അറുനൂറ് എഴുനൂറ് എണ്ണൂറ് തൊള്ളായിരം');
// h: how many hundreds; more: whether something follows.
const HUNDRED = {
  en: h => EN.units[h - 1] + ' hundred', hi: h => (h > 1 ? SMALL.hi(h) : 'एक') + ' सौ', mr: (h, more) => h === 1 ? (more ? 'एकशे' : 'शंभर') : MR[h - 1] + 'शे', bn: h => SMALL.bn(h) + 'শো',
  kn: (h, more) => more ? KN100[h - 1].slice(0, -1) : KN100[h - 1], ta: (h, more) => more ? TA100[h - 1].replace(/நூறு$/u, 'நூற்று').replace(/ஆயிரம்$|ாயிரம்$/u, 'ாயிரத்து') : TA100[h - 1],
  te: (h, more) => h === 1 ? (more ? 'నూట' : 'వంద') : TE.units[h - 1] + (more ? ' వందల' : ' వందలు'), ml: (h, more) => more ? ML100[h - 1].replace(/നൂറ്$|ഞ്ഞൂറ്$|ണ്ണൂറ്$|ന്നൂറ്$/u, x => x.slice(0, -1) + '്റി').replace(/ായിരം$/u, 'ായിരത്തി') : ML100[h - 1]
};
const THOUSAND = {
  en: w => w + ' thousand', hi: w => w + ' हज़ार', mr: w => w + ' हजार', bn: w => w + ' হাজার', kn: (w, more) => w + (more ? ' ಸಾವಿರದ' : ' ಸಾವಿರ'), ta: (w, more) => w + (more ? ' ஆயிரத்து' : ' ஆயிரம்'),
  te: (w, more, n) => n === 1 ? 'వెయ్యి' : w + (more ? ' వేల' : ' వేలు'), ml: (w, more) => w + (more ? ' ആയിരത്തി' : ' ആയിരം')
};
const RUPEES = { en: 'rupees', hi: 'रुपये', mr: 'रुपये', bn: 'টাকা', kn: 'ರೂಪಾಯಿ', ta: 'ரூபாய்', te: 'రూపాయలు', ml: 'രൂപ' };

// 840 -> "ಎಂಟುನೂರ ನಲವತ್ತು"; null for zero, fractions and anything of one lakh or more.
export function numberInWords(lang, n) {
  if (!SMALL[lang] || !Number.isInteger(n) || n < 1 || n > 99999) return null;
  const th = Math.floor(n / 1000), h = Math.floor(n % 1000 / 100), rest = n % 100;
  return [th && THOUSAND[lang](SMALL[lang](th), n % 1000 > 0, th), h && HUNDRED[lang](h, rest > 0), rest && SMALL[lang](rest)].filter(Boolean).join(' ');
}
export const amountInWords = (lang, paise) => { const w = paise % 100 === 0 ? numberInWords(lang, paise / 100) : null; return w && w + ' ' + RUPEES[lang]; };
export const rupeesIn = (lang, paise, regional = true) => { const text = '₹' + (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 }); return regional ? localDigits(lang, text) : text; };
