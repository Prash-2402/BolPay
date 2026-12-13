// Keeps paid AI requests about BolPay: which facts are sent, what may be spoken, and off-topic chat.
import { STRINGS, VARIANTS, ITEM_NAMES, ENGLISH, labels } from '../shared/strings.js';
import { BILLERS } from '../shared/billers.js';
import { SCREEN_LINES } from '../shared/screens.js';
import { QUIZ } from '../shared/quiz.js';

const OFF_TOPIC_LIMIT = 5;
const PAUSE_MS = 2 * 60 * 1000;
const MAX_REMEMBERED = 1000;
const PICKER_LINES = { hi: 'भाषा चुनिए', ta: 'மொழியைத் தேர்ந்தெடுக்கவும்', bn: 'ভাষা বেছে নিন', kn: 'ಭಾಷೆ ಆಯ್ಕೆ ಮಾಡಿ', en: 'Choose a language' };

const DATE = '[\\p{L}\\p{M}\\p{N} ]{3,25}';
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const tidy = text => text.trim().replace(/\s+/g, ' ');

// Turns each line the app can say into a strict pattern. A placeholder only accepts its own kind of value.
const patterns = Object.fromEntries(Object.keys(STRINGS).map(lang => {
  const values = {
    amt: '[\\d,]{1,9}', last: '[\\d,]{1,9}', date: DATE, num: '\\+91 [\\dx ]{10,14}',
    item: '(?:' + Object.values(ITEM_NAMES[lang]).map(escape).join('|') + ')'
  };
  const lines = [...Object.values(STRINGS[lang]), ...Object.values(labels[lang]), ...Object.values(VARIANTS[lang]).flat(), PICKER_LINES[lang] ?? PICKER_LINES.en,
    ...Object.entries(SCREEN_LINES).map(([en, lines]) => lang === 'en' ? en : lines[['hi', 'ta', 'bn', 'kn', 'ml', 'mr', 'te'].indexOf(lang)] ?? en),
    ...QUIZ.flat().map(line => line[['en', 'hi', 'ta', 'bn', 'kn', 'ml', 'mr', 'te'].indexOf(lang)])];
  return [lang, lines.map(line => new RegExp('^' + tidy(line).split(/(\{\w+\})/)
    .map(part => /^\{\w+\}$/.test(part) ? values[part.slice(1, -1)] ?? '(?!)' : escape(part)).join('') + '$', 'u'))];
}));
const isAppLine = (lang, text) => patterns[lang].some(pattern => pattern.test(text));

const oneOf = (value, allowed) => allowed.includes(value) ? value : null;
const amount = value => Number.isSafeInteger(value) && value > 0 && value <= 100000 ? value : null;
function cleanBill(bill, lang) {
  return {
    item: oneOf(bill?.item, Object.values(ENGLISH)),
    name: oneOf(bill?.name, Object.values(ITEM_NAMES[lang])),
    biller: oneOf(bill?.biller, Object.values(BILLERS).map(entry => entry.name)),
    amount: amount(bill?.amount),
    lastMonthAmount: amount(bill?.lastMonthAmount),
    dueDate: typeof bill?.dueDate === 'string' && new RegExp('^' + DATE + '$', 'u').test(bill.dueDate) ? bill.dueDate : null
  };
}
// Keeps only known bill details, so nothing else can be added to the AI request as a "fact".
export function cleanFacts(facts, lang) {
  const bills = Array.isArray(facts?.bills) ? facts.bills.slice(0, 4).map(bill => cleanBill(bill, lang)) : undefined;
  return { ...cleanBill(facts, lang), paid: facts?.paid === true, ...(bills && { bills }) };
}

export function createScope({ now = Date.now } = {}) {
  const replies = new Set();   // recent AI replies that passed the checks
  const visitors = new Map();  // id -> { count, pausedUntil }
  const trim = collection => { while (collection.size > MAX_REMEMBERED) collection.delete(collection.keys().next().value); };
  const isReply = (lang, text) => replies.has(lang + '|' + text);

  return {
    rememberReply(lang, reply) {
      if (!reply) return;
      replies.add(lang + '|' + tidy(reply));
      trim(replies);
    },

    // Allows one app line or a checked reply, on its own or just before an app line.
    maySpeak(lang, value) {
      const text = tidy(value);
      if (isAppLine(lang, text) || isReply(lang, text)) return true;
      for (let i = text.indexOf(' '); i > 0; i = text.indexOf(' ', i + 1)) {
        const lead = text.slice(0, i);
        if ((isReply(lang, lead) || isAppLine(lang, lead)) && isAppLine(lang, text.slice(i + 1))) return true;
      }
      return false;
    },

    isPaused: id => (visitors.get(id)?.pausedUntil ?? 0) > now(),

    // One related message resets the count, so a few stray questions never pause a real user.
    recordTopic(id, related) {
      if (related) { visitors.delete(id); return; }
      const count = (visitors.get(id)?.count ?? 0) + 1;
      visitors.delete(id); // add it again as the newest entry
      visitors.set(id, count >= OFF_TOPIC_LIMIT ? { count: 0, pausedUntil: now() + PAUSE_MS } : { count, pausedUntil: 0 });
      trim(visitors);
    }
  };
}
