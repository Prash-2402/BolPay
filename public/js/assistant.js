// Optional AI understanding. It suggests what the user meant and offers a short, natural reply.
// It never approves a payment: app.js decides that from the user's own words.
import { normalize, detectScript, hasAmountWord } from '../../shared/nlu.js';

const INTENTS = ['electricity', 'water', 'gas', 'mobile'];
const asksForSecret = /\b(u?pin|otp|cvv|password)\b|पिन|ओटीपी|पासवर्ड|பின்|ஓடிபி|கடவுச்சொல்|পিন|ওটিপি|পাসওয়ার্ড/iu;
const claimsPayment = /भर दिया|भर दी|कर दिया|हो गया|हो चुका|कट गए|செலுத்தப்பட்டது|செலுத்திவிட்ட|கட்டப்பட்டது|கட்டிவிட்ட|முடிந்தது|দেওয়া হয়েছে|দিয়ে দিয়েছি|হয়ে গেছে|কাটা হয়েছে|ಪಾವತಿಸಲಾಗಿದೆ|ಪಾವತಿ ಆಗಿದೆ|ಪಾವತಿಯಾಗಿದೆ|ಕಟ್ಟಲಾಗಿದೆ|ಕಳುಹಿಸಲಾಗಿದೆ|చెల్లించబడింది|చెల్లించాను|పంపబడింది|పూర్తయింది|അടച്ചു|അയച്ചു|പൂർത്തിയായി|भरले|भरलं|पाठवले|झाले आहे/u;
const englishClaim = /\b(?:is|are|was|were|has been|have been|been|already|got|gets) (?:now |already |just )?(?:paid|done|complete|completed|successful|processed|recharged)\b|\b(?:i|we)(?:['’]ve| have)? (?:just |already |now )?(?:paid|recharged|completed|processed)\b|\bpaid successfully\b|\bpayment (?:successful|complete)\b/i;
const numbersIn = text => normalize(String(text).replace(/,/g, '')).match(/\d+/g) || [];

// Returns a reply only if it is safe to speak. Otherwise the app uses its own wording.
export function cleanReply(reply, lang, facts = {}) {
  const text = typeof reply === 'string' ? reply.trim().replace(/\s+/g, ' ') : '';
  if (!text || text.length > 240) return '';
  const script = detectScript(text);
  if (lang === 'en' ? script || !/[a-z]/i.test(text) : script !== (lang === 'mr' ? 'hi' : lang)) return '';
  // The app asks its own questions and cannot use a phone number, so replies must not ask for anything.
  if (/[?？]|number|नंबर|நம்பர|নম্বর|নাম্বার/iu.test(text)) return '';
  if (/https?:|www\.|[<>{}]/i.test(text) || asksForSecret.test(text.normalize('NFC')) || asksForSecret.test(normalize(text))) return '';
  if (!facts.paid && (englishClaim.test(text) || claimsPayment.test(text) || claimsPayment.test(normalize(text)))) return '';
  // Every number must come from the app's own facts. Amounts written as words cannot be checked.
  const known = new Set(numbersIn(JSON.stringify(facts)));
  if (hasAmountWord(text) || numbersIn(text).some(number => !known.has(number))) return '';
  return text;
}

export function cleanResult(data, lang, facts) {
  if (!data || typeof data !== 'object') return null;
  // An off-topic message can never choose a bill or amount, agree to anything or get an answer.
  if (data.offTopic === true) return { intent: null, answer: 'unclear', amount: null, reply: '', offTopic: true };
  return {
    intent: INTENTS.includes(data.intent) ? data.intent : null,
    answer: ['yes', 'no'].includes(data.answer) ? data.answer : 'unclear',
    amount: Number.isSafeInteger(data.amount) && data.amount > 0 ? data.amount : null,
    reply: cleanReply(data.reply, lang, facts),
    offTopic: false
  };
}

let enabled = false, failures = 0, pausedUntil = 0;
export function setEnabled(value) { enabled = value; failures = 0; pausedUntil = 0; }
export const ready = () => enabled && Date.now() >= pausedUntil;

export async function ask({ text, lang, state, facts, history }) {
  try {
    const response = await fetch('/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, lang, state, facts, history }),
      signal: AbortSignal.timeout(6000)
    });
    if ([401, 429].includes(response.status)) failures = 1; // a limit: pause now
    if (!response.ok) throw new Error('assistant unavailable');
    const result = cleanResult(await response.json(), lang, facts);
    failures = 0;
    return result;
  } catch {
    // After two failures in a row, use the built-in understanding for a minute.
    if (++failures >= 2) { failures = 0; pausedUntil = Date.now() + 60000; }
    return null;
  }
}
