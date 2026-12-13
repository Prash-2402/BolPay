// Safety rules that had no test of their own (PRODUCTION_README.md section 8, IMPLEMENTATION.md section 12).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { initial, step, lineText, needsAi, STATES } from '../shared/dialogue.js';
import { STRINGS, t } from '../shared/strings.js';
import { NEXT, MESSAGE } from '../server/payments/state.js';

const LANGS = ['en', 'hi', 'ta', 'bn', 'kn'];
const files = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(dir + '/' + e.name) : [dir + '/' + e.name]);
const app = files('app/src').map(f => [f, readFileSync(f, 'utf8')]);
const server = files('server').filter(f => f.endsWith('.js')).map(f => [f, readFileSync(f, 'utf8')]);
const bill = { name: 'Demo', amount: 840, lastMonthAmount: 790, due: '2026-12-20' };
const confirming = lang => ({ ...initial(lang), state: 'CONFIRM_PAY', intent: 'electricity', bill, amount: 840, confirmedAmount: 840 });
const pays = r => r.effects.some(e => e.type === 'createOrder');

test('rule 3: naming another bill while approving is never a yes', () => {
  for (const [lang, text] of [['en', 'no, the water bill'], ['en', 'yes pay the water bill'], ['hi', 'हाँ पानी का बिल'], ['ta', 'தண்ணீர் பில்'], ['bn', 'জলের বিল']]) assert.equal(pays(step(confirming(lang), { type: 'heard', text })), false, text);
});

test('rules 7 and 19: the app has no PIN step, and never says a line that asks for a PIN', () => {
  assert.ok(!STATES.some(s => /PIN/.test(s)));
  for (const [file, text] of app) assert.doesNotMatch(text, /askPin|pinUnclear|parsePin|mayHoldPin/, file);
  // Whatever is said to it, in any state, the conversation never answers with a PIN question.
  for (const lang of LANGS) for (const state of STATES) for (const text of ['1234', 'my pin is 1234', 'otp 123456', 'yes', 'no', 'help']) {
    const r = step({ ...confirming(lang), state }, { type: 'heard', text });
    assert.ok(!r.say.some(x => ['askPin', 'pinUnclear'].includes(x.key)), state + ' ' + text);
  }
});

test('rule 19: the code screens stay silent, and codes are never read out', () => {
  for (const name of ['(onboarding)/otp.tsx', 'safety/unlock.tsx']) {
    const [, text] = app.find(([f]) => f.endsWith(name));
    assert.doesNotMatch(text, /voice\/|use-talk|speak\(/, name);
  }
});

test('rules 7 and 9: no secrets, speech or codes in logs or in the app', () => {
  for (const [file, text] of server) for (const call of text.match(/console\.\w+\([^\n]*/g) ?? []) {
    if (file.endsWith('auth/providers/dev.js')) continue; // development only: there is no SMS, so the code is printed
    const values = call.replace(/'[^']*'/g, ''); // words in quotes are fine, values are not
    assert.doesNotMatch(values, /\b(text|transcript|audio|utterance|code|pin|otp|password|vpa|phone|secret|\w*Key)\b(?!\s*\|\|)/i, file + ': ' + call);
  }
  for (const [file, text] of app) {
    for (const m of text.matchAll(/EXPO_PUBLIC_\w+/g)) assert.equal(m[0], 'EXPO_PUBLIC_API_URL', file);
    assert.doesNotMatch(text, /API_KEY|_SECRET|api-subscription-key|x-goog-api-key/, file);
    for (const call of text.match(/\btrace\([^\n]*/g) ?? []) assert.doesNotMatch(call.replace(/'[^']*'/g, ''), /,\s*(texts?|heard|line|partial|best)\s*[,)]/, file + ': ' + call);
  }
  assert.match(readFileSync('.gitignore', 'utf8'), /^\.env\r?$/m);
});

test('rule 10: a bill can be paid by talking without any AI, in every language', () => {
  const words = { en: ['electricity bill', 'yes', 'yes pay it'], hi: ['बिजली का बिल', 'हाँ', 'हाँ भर दो'], ta: ['மின்சார பில்', 'ஆமாம்', 'சரி கட்டுங்க'], bn: ['বিদ্যুৎ বিল', 'হ্যাঁ', 'হ্যাঁ দিয়ে দাও'], kn: ['ವಿದ್ಯುತ್ ಬಿಲ್', 'ಹೌದು', 'ಹೌದು ಕಟ್ಟಿ'] };
  for (const lang of LANGS) {
    const [ask, right, pay] = words[lang];
    let r = step(initial(lang), { type: 'heard', text: ask });
    r = step(r.ctx, { type: 'heard', text: right });
    assert.equal(r.ctx.state, 'FETCHING', lang);
    r = step(r.ctx, { type: 'bill', bill });
    assert.equal(pays(r), false);
    r = step(r.ctx, { type: 'heard', text: pay });
    assert.equal(pays(r), true, lang);
    assert.equal(needsAi(confirming(lang), right), false, lang); // a short clear yes is never sent to AI
  }
});

test('rules 11 and 20: only a confirmed payment has a "paid" or "received" message', () => {
  const says = key => Object.entries(MESSAGE).filter(([, k]) => k === key).map(([state]) => state);
  assert.deepEqual(says('state.billConfirmed'), ['BILL_CONFIRMED']);
  assert.deepEqual(says('state.received'), ['RECEIVED_CONFIRMED']);
  assert.deepEqual(Object.keys(NEXT).filter(s => NEXT[s].includes('BILL_CONFIRMED')), ['BILL_PENDING']);
  assert.deepEqual(Object.keys(NEXT).filter(s => NEXT[s].includes('RECEIVED_CONFIRMED')), ['SENT_UNVERIFIED']);
});

test('rule 12: no payment state claims that no money was taken', () => {
  const claim = { en: /no money|not.* taken/i, hi: /पैसे नहीं कटे/, ta: /எடுக்கப்படவில்லை/, bn: /কাটা হয়নি/, kn: /ಕಡಿತವಾಗಿಲ್ಲ/ };
  for (const lang of LANGS) {
    assert.match(STRINGS[lang].payFail, claim[lang]); // the pattern does find the claim in the practice line
    for (const key of new Set(Object.values(MESSAGE))) assert.doesNotMatch(t(lang, key), claim[lang], lang + ' ' + key);
  }
  // Unknown result: pending, with a warning not to pay twice.
  assert.equal(MESSAGE.UPI_PENDING, 'state.upiPending');
  for (const [file, text] of app) assert.doesNotMatch(text, /payFail/, file);
  assert.ok(lineText('en', { key: 'state.upiPending' }).includes('pay again'));
});
