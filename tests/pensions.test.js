// Pension schemes: the edges of every rule, honest "maybe" answers, and links only to government sites.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MYSCHEME, QUESTIONS, REVIEWED, SCHEMES, STATES, checkScheme, findSchemes, incomeBand, officialHost, questionsFor, spokenIncome, validAge } from '../shared/pensions.js';
import { detectCommandFor } from '../shared/commands.js';
import { SCREEN_LINES } from '../shared/screens.js';

const result = (id, answers) => checkScheme(SCHEMES.find(s => s.id === id), answers).result;
const poor = { state: 'Karnataka', income: 'low', bpl: 'yes', widow: 'no', disability: 'none', worker: 'yes', tax: 'no' };

test('age limits, on both sides of each edge', () => {
  for (const [id, extra, rows] of [
    ['ignoaps', {}, [[59, 'no'], [60, 'likely'], [100, 'likely']]], ['ka-old', {}, [[59, 'no'], [60, 'likely']]], ['ka-sandhya', {}, [[64, 'no'], [65, 'likely']]],
    ['ignwps', { widow: 'yes' }, [[39, 'no'], [40, 'likely'], [59, 'likely'], [60, 'maybe'], [79, 'maybe'], [80, 'no']]], // official pages disagree about 60 to 79
    ['igndps', { disability: 'severe' }, [[17, 'no'], [18, 'likely'], [59, 'likely'], [60, 'maybe'], [80, 'no']]],
    ['pmsym', {}, [[17, 'no'], [18, 'likely'], [40, 'likely'], [41, 'no']]], ['apy', {}, [[17, 'no'], [18, 'likely'], [40, 'likely'], [41, 'no']]]
  ]) for (const [age, want] of rows) assert.equal(result(id, { ...poor, ...extra, age }), want, id + ' at ' + age);
});

test('other answers: each one that does not fit rules the scheme out', () => {
  const old = { ...poor, age: 70 };
  assert.equal(result('ignoaps', { ...old, bpl: 'no' }), 'no'); assert.equal(result('ka-old', { ...old, income: 'mid' }), 'no');
  assert.equal(result('ka-widow', { ...old, widow: 'yes' }), 'likely'); assert.equal(result('ka-widow', old), 'no');
  assert.equal(result('igndps', { ...poor, age: 30, disability: 'some' }), 'no');
  assert.equal(result('apy', { ...poor, age: 30, tax: 'yes' }), 'no'); assert.equal(result('pmsym', { ...poor, age: 30, worker: 'no' }), 'no');
  assert.equal(result('pmsym', { ...poor, age: 30, income: 'high' }), 'maybe'); // family income says little about one person's
});

test('nothing is promised when an answer is missing or unsure', () => {
  for (const s of SCHEMES) { assert.equal(checkScheme(s, {}).result, 'maybe', s.id); assert.equal(checkScheme(s, Object.fromEntries(QUESTIONS.map(q => [q.key, q.options ? 'unsure' : null]))).result, 'maybe', s.id); }
  assert.equal(result('ignoaps', { age: 70, bpl: 'unsure' }), 'maybe');
});

test('another state’s pension is never shown, and the best matches come first', () => {
  assert.ok(!findSchemes({ ...poor, state: 'Kerala', age: 70 }).some(f => f.scheme.state));
  const order = findSchemes({ ...poor, age: 70 }).map(f => f.result);
  assert.deepEqual(order, [...order].sort((a, b) => ['likely', 'maybe', 'no'].indexOf(a) - ['likely', 'maybe', 'no'].indexOf(b)));
  assert.equal(STATES.length, 36); assert.equal(new Set(STATES).size, 36);
});

test('questions: only what is needed, and nothing sensitive', () => {
  assert.ok(!questionsFor({ age: 75, state: 'Kerala' }).some(q => ['worker', 'tax'].includes(q.key))); assert.ok(questionsFor({ age: 30 }).some(q => q.key === 'tax'));
  // Sandhya Suraksha needs the kind of work, so it is asked in Karnataka from 65.
  assert.ok(questionsFor({ age: 82, state: 'Karnataka' }).some(q => q.key === 'worker'));
  for (const q of QUESTIONS) assert.doesNotMatch(q.ask, /aadhaar|account|pin|otp|password/i);
  assert.deepEqual([0, 121, 1.5, 65].map(validAge), [false, false, false, true]);
  assert.deepEqual([32000, 32001, 180000, 180001].map(incomeBand), ['low', 'mid', 'mid', 'high']);
});

test('a spoken income: lakhs, thousands and monthly pay', () => {
  for (const [text, want] of [['two lakh', 200000], ['1.5 lakh', 150000], ['1,50,000 rupees', 150000], ['30 thousand', 30000], ['thirty thousand rupees', 30000], ['15000 a month', 180000], ['दो लाख', 200000], ['तीस हज़ार', 30000], ['महीने के 10000', 120000],
    ['2 ಲಕ್ಷ', 200000], ['30000 ரூபாய்', 30000], ['2 லட்சம்', 200000], ['2 ലക്ഷം', 200000], ['2 లక్షలు', 200000], ['দুই লাখ', 200000], ['banana', null]]) assert.equal(spokenIncome(text), want, text);
});

test('links: government sites over https only, and every scheme has its source', () => {
  for (const s of SCHEMES) { assert.ok(officialHost(s.source), s.id); assert.ok(officialHost(s.apply), s.id); assert.ok(s.rules.length && s.where, s.id); }
  assert.ok(officialHost(MYSCHEME)); assert.match(REVIEWED, /^\d{4}-\d{2}-\d{2}$/);
  for (const bad of ['http://nsap.dord.gov.in/', 'https://gov.in.example.com/', 'https://fakegov.in/', 'https://pfrda.org.in.evil.com/', 'https://gov.in@evil.com/', 'javascript:alert(1)', 'https://maandhan.in.co/', '', null]) assert.equal(officialHost(bad), null, String(bad));
});

test('the answers stay on the phone', () => {
  const web = readFileSync('public/js/pension.js', 'utf8');
  assert.doesNotMatch(web, /localStorage|sessionStorage|console\.|method: 'POST'/); assert.deepEqual(web.match(/fetch\([^)]*\)/g), ["fetch('/api/config')"]);
  for (const f of ['index', 'find', '[id]']) { const text = readFileSync('app/src/app/pension/' + f + '.tsx', 'utf8'); assert.doesNotMatch(text, /api\(|fetch\(|SecureStore|console\.|trace\(/, f); assert.doesNotMatch(text, /params: \{[^}]*answers/, f); }
});

test('every question, scheme and result is translated, and "pension" opens the screen', () => {
  const lines = [...QUESTIONS.flatMap(q => [q.ask, ...(q.options ?? []).map(o => o[1])]), ...SCHEMES.flatMap(s => [s.name, s.gives, s.where, ...s.also, ...s.rules.map(r => r[0])]), ...STATES];
  for (const line of new Set(lines)) assert.equal(SCREEN_LINES[line]?.filter(Boolean).length, 7, line);
  for (const [lang, text] of [['en', 'pension'], ['en', 'is there a pension for me'], ['hi', 'पेंशन'], ['kn', 'ಪಿಂಚಣಿ ತೋರಿಸಿ'], ['ta', 'பென்ஷன்'], ['bn', 'পেনশন'], ['ml', 'പെൻഷൻ'], ['mr', 'पेन्शन'], ['te', 'పెన్షన్']]) assert.equal(detectCommandFor(text, lang)?.go, 'pension', text);
});
