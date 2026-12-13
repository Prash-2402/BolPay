// Fills shared/translations.js: Malayalam, Marathi and Telugu, and newer lines in every language. Uses Gemini with the
// key in .env, sends only the app's own text, and keeps what is already there. Run: npm run translate
// Machine translations: each language needs a native speaker's check.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../shared/translations.js', import.meta.url);
const NAMES = { hi: 'Hindi', ta: 'Tamil', bn: 'Bengali', kn: 'Kannada', ml: 'Malayalam', mr: 'Marathi', te: 'Telugu' };
const SCRIPTS = { hi: 'Devanagari', mr: 'Devanagari', ta: 'Tamil', bn: 'Bengali', kn: 'Kannada', ml: 'Malayalam', te: 'Telugu' };
const NEW = ['ml', 'mr', 'te'];
const SPOKEN = {
  whatNow: 'What would you like to do?', okDone: 'Okay, done.', notUnderstood: 'I did not understand. Say it another way, or say help.',
  helpGo: 'You can say: open my family, show my payments, pay the gas bill, recharge, scan, get paid, send money, or go back.'
};
// Found in the app's own code, so a new line only has to be written once, in English.
const blank = () => ({ MORE: Object.fromEntries(NEW.map(l => [l, { spoken: {}, labels: {}, items: {} }])), NEW_SPOKEN: { en: SPOKEN }, SCREEN_EXTRA: {}, QUIZ_EXTRA: { ml: [], mr: [], te: [] } });
// Another program, such as Metro, can hold the file for a moment.
const write = (file, text, tries = 20) => { try { writeFileSync(file, text); } catch (e) { if (!tries) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250); write(file, text, tries - 1); } };
const save = d => write(FILE, '// Made by scripts/translate.js. Machine translations: a native speaker should check each language.\n' + Object.entries(d).map(([k, v]) => 'export const ' + k + ' = ' + JSON.stringify(v, null, 1) + ';').join('\n') + '\n');
if (!existsSync(FILE)) save(blank());
const data = { ...blank(), ...structuredClone({ ...(await import('../shared/translations.js')) }) };
data.NEW_SPOKEN.en = SPOKEN;
const { STRINGS, labels, ITEM_NAMES } = await import('../shared/strings.js');
const { SCREEN_LINES } = await import('../shared/screens.js');
const { QUIZ } = await import('../shared/quiz.js');
const extra = JSON.parse(readFileSync(new URL('./new-lines.json', import.meta.url), 'utf8'));

const SIZE = Number(process.env.BATCH) || 45; // a smaller number helps when one line upsets a batch
// Machine translation sometimes drops a placeholder or slips into a neighbouring script; such a line is asked for again.
const good = (lang, t, en) => typeof t === 'string' && slots(t) === slots(en) && !new RegExp('(?!\\p{Script=' + SCRIPTS[lang] + '}|\\p{Script=Latin}|\\p{Script=Common}|\\p{Script=Inherited})\\p{L}', 'u').test(t) &&
  (new RegExp('\\p{Script=' + SCRIPTS[lang] + '}', 'u').test(t) || !/[a-z]{2}/.test(en));
const slots = s => (s.match(/\{\w+\}/g) ?? []).sort().join();
async function ask(lang, lines) {
  const prompt = `Translate these lines of a bill payment app for older people in India from English to ${NAMES[lang]}. Use simple, polite, everyday spoken ${NAMES[lang]} in its own script. ` +
    'Keep {placeholders}, BolPay, UPI, SMS, OTP, name@bank, Jio, Airtel, Vi, BSNL and numbers exactly. "Circle" means a group of friends. Never change the meaning of anything about money, PINs or scams. ' +
    'Return an array with exactly one translation for each line, in order.\n' + JSON.stringify(lines);
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', { method: 'POST', signal: AbortSignal.timeout(120000),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Api-Revision': '2026-05-20' },
    body: JSON.stringify({ store: false, model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite', input: [{ type: 'text', text: prompt }], generation_config: { thinking_level: 'minimal', max_output_tokens: 16000 },
      response_format: { type: 'text', mime_type: 'application/json', schema: { type: 'array', items: { type: 'string' } } } }) });
  if (!r.ok) throw new Error('Gemini ' + r.status);
  return JSON.parse((await r.json()).steps.filter(s => s.type === 'model_output').flatMap(s => s.content).filter(p => p.type === 'text').map(p => p.text).join(''));
}
// Asks in batches; a line that lost a placeholder or came back in another script is left in English.
async function fill(lang, lines, put) {
  let kept = 0;
  for (let i = 0; i < lines.length; i += SIZE) {
    const part = lines.slice(i, i + SIZE);
    for (let tries = 0; tries < 3; tries++) {
      try {
        const got = await ask(lang, part);
        if (got.length !== part.length) throw new Error('wrong count');
        got.forEach((t, j) => { if (good(lang, t, part[j])) { put(i + j, t.trim()); kept++; } });
        break;
      } catch (e) { if (tries === 2) console.warn(lang, 'batch', i, e.message); else await new Promise(r => setTimeout(r, 8000)); }
    }
    save(data);
  }
  if (lines.length) console.log(lang, kept + '/' + lines.length);
}

// Throws out earlier lines that are not good enough.
for (const [en, lines] of Object.entries(data.SCREEN_EXTRA)) for (const lang of Object.keys(lines)) if (!good(lang, lines[lang], en)) { console.log('again:', lang, en.slice(0, 40)); delete lines[lang]; delete SCREEN_LINES[en][{ hi: 0, ta: 1, bn: 2, kn: 3, ml: 4, mr: 5, te: 6 }[lang]]; }
for (const lang of NEW) {
  for (const [from, to] of [[STRINGS.en, data.MORE[lang].spoken], [labels.en, data.MORE[lang].labels], [ITEM_NAMES.en, data.MORE[lang].items]]) for (const k of Object.keys(to)) if (!good(lang, to[k], from[k] ?? '')) { console.log('again:', lang, k); delete to[k]; }
  QUIZ.forEach((q, i) => q.forEach((l, j) => { const t = data.QUIZ_EXTRA[lang][i]?.[j]; if (t && !good(lang, t, l[0])) { console.log('again:', lang, 'quiz', i, j); data.QUIZ_EXTRA[lang][i][j] = null; } }));
}
for (const lang of Object.keys(NAMES)) {
  data.NEW_SPOKEN[lang] ??= {};
  const spoken = Object.keys(SPOKEN).filter(k => !data.NEW_SPOKEN[lang][k]);
  await fill(lang, spoken.map(k => SPOKEN[k]), (i, t) => { data.NEW_SPOKEN[lang][spoken[i]] = t; });
  const at = { hi: 0, ta: 1, bn: 2, kn: 3, ml: 4, mr: 5, te: 6 }[lang];
  const screens = [...new Set([...Object.keys(SCREEN_LINES), ...extra])].filter(e => !SCREEN_LINES[e]?.[at]);
  await fill(lang, screens, (i, t) => { (data.SCREEN_EXTRA[screens[i]] ??= {})[lang] = t; });
  if (!NEW.includes(lang)) continue;
  const m = data.MORE[lang], jobs = [[STRINGS.en, m.spoken], [labels.en, m.labels], [ITEM_NAMES.en, m.items]];
  for (const [from, to] of jobs) { const keys = Object.keys(from).filter(k => !to[k] && !SPOKEN[k]); await fill(lang, keys.map(k => from[k]), (i, t) => { to[keys[i]] = t; }); }
  const flat = QUIZ.flatMap((q, i) => q.map((l, j) => [i, j, l[0]])).filter(([i, j]) => !data.QUIZ_EXTRA[lang][i]?.[j]);
  await fill(lang, flat.map(x => x[2]), (n, t) => { const [i, j] = flat[n]; (data.QUIZ_EXTRA[lang][i] ??= [])[j] = t; });
}
save(data);
