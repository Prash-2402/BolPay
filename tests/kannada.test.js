// Kannada, as people say it and as speech engines write it. Doubt, delay and refusal must never count as yes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { detectIntent, detectYesNo, detectRetry, detectScript, detectLanguageName, romanHint, chosenAmount, parseAmount, detectCommand, detectPaidQuestion, detectQrRequest, mayHoldPin } from '../shared/nlu.js';
import { initial, step, lineText } from '../shared/dialogue.js';

const all = (fn, rows) => { for (const [text, want] of rows) assert.deepEqual(fn(text, 'kn'), want, text); };

test('Kannada: which bill', () => all(detectIntent, [
  ['ಕರೆಂಟ್ ಬಿಲ್ ಕಟ್ಟಬೇಕು', 'electricity'], ['ವಿದ್ಯುತ್ ಬಿಲ್', 'electricity'], ['ಬೆಸ್ಕಾಂ ಬಿಲ್ ಎಷ್ಟು', 'electricity'], ['ಲೈಟ್ ಬಿಲ್ಲು ಕಟ್ಟಿ', 'electricity'], ['current bill kattabeku', 'electricity'],
  ['ನೀರಿನ ಬಿಲ್', 'water'], ['ನೀರು ಬಿಲ್ ಕಟ್ಟಬೇಕಿತ್ತು', 'water'], ['neerina bill', 'water'], ['ಗ್ಯಾಸ್ ಸಿಲಿಂಡರ್', 'gas'], ['ಸಿಲಿಂಡರ್ ಬುಕ್', 'gas'],
  ['ಮೊಬೈಲ್ ರೀಚಾರ್ಜ್ ಮಾಡಿ', 'mobile'], ['ನನ್ನ ಫೋನ್‌ಗೆ ರಿಚಾರ್ಜ್', 'mobile'], ['ಊಟ ಆಯ್ತಾ', null], ['ನಮಸ್ಕಾರ', null]
]));

test('Kannada: a clear yes', () => all(detectYesNo, [
  'ಹೌದು', 'ಹೌದು ಕಟ್ಟಿ', 'ಸರಿ', 'ಸರಿ ಕಟ್ಟಿ', 'ಹೂಂ', 'ಹೂಂ ಕಟ್ಟಿ', 'ಆಯ್ತು', 'ಆಯ್ತು ಮಾಡಿ', 'ಕಟ್ಟಿ', 'ಬಿಲ್ ಕಟ್ಟಿ', 'ಕಟ್ಟಿಬಿಡಿ', 'ಓಕೆ', 'ಪಾವತಿ ಮಾಡಿ', 'ದಯವಿಟ್ಟು ಪಾವತಿ ಮಾಡಿ', 'ಪೇ ಮಾಡಿ', 'ಮಾಡಿ', 'ಖಂಡಿತ', 'ಯೆಸ್', 'ಹೌದು, ಕಳುಹಿಸಿ', 'haudu', 'haudu katti', 'bill pay maadi'
].map(x => [x, 'yes'])));

test('Kannada: refusal and delay', () => all(detectYesNo, [
  'ಬೇಡ', 'ಬೇಡ ಬೇಡ', 'ಕಟ್ಟಬೇಡಿ', 'ಹೌದು ಬೇಡ', 'ಸರಿ, ಈಗ ಬೇಡ', 'ಇಲ್ಲ', 'ಇಲ್ಲ ಇಲ್ಲ', 'ಗೊತ್ತಿಲ್ಲ', 'ಸರಿಯಿಲ್ಲ', 'ಆಮೇಲೆ ಕಟ್ಟಿ', 'ನಾಳೆ ಮಾಡಿ', 'ನಂತರ', 'ನಿಲ್ಲಿಸಿ', 'ಕ್ಯಾನ್ಸಲ್ ಮಾಡಿ', 'ತಪ್ಪು', 'ಬಂದ್ ಮಾಡಿ', 'ಮಾಡಬೇಡಿ', 'ಕಟ್ಟಲ್ಲ', 'beda', 'illa'
].map(x => [x, 'no'])));

test('Kannada: doubt, questions and other people are not consent', () => all(detectYesNo, [
  'ಎಷ್ಟು?', 'ಸರಿ ಎಷ್ಟು', 'ಯಾಕೆ ಇಷ್ಟು ಜಾಸ್ತಿ', 'ಹೌದಾ?', 'ಸರಿ ಆದರೆ ತುಂಬಾ ಜಾಸ್ತಿ', 'ಮಗನಿಗೆ ಫೋನ್ ಮಾಡಿ', 'ಮಗ ಕಟ್ಟುತ್ತಾನೆ', 'ಸರಿ ಮಗನನ್ನು ಕೇಳ್ತೀನಿ', 'ನಾನೇ ಕಟ್ತೀನಿ', 'ಸರಿ ನಾನೇ ಕಟ್ಟುತ್ತೇನೆ', 'ಕಡಿಮೆ ಮಾಡಿ', 'ಬೇರೆ ಬಿಲ್ ಮಾಡಿ',
  'ಅಡುಗೆ ಮಾಡಿ', 'ಊಟ ಕೊಡಿ', 'ಎಲ್ಲಾ', 'ಏನು', 'ನೋಡಿ', 'ಟಿವಿ ಹಾಕಿ', 'ಹೇಳಿ'
].map(x => [x, null])));

test('Kannada: numbers as words, digits and with endings', () => all(parseAmount, [
  ['ಐನೂರು', 500], ['ಐನೂರು ರೂಪಾಯಿ', 500], ['ಇನ್ನೂರು', 200], ['ನೂರು ರೂಪಾಯಿ', 100], ['ಸಾವಿರ', 1000], ['ಎರಡು ಸಾವಿರ', 2000], ['ಮುನ್ನೂರ ಐವತ್ತು', 350], ['ನೂರ ತೊಂಬತ್ತೊಂಬತ್ತು', 199], ['ನೂರಾ ತೊಂಬತ್ತೊಂಬತ್ತು ರೂಪಾಯಿ', 199], ['ಇನ್ನೂರ ಮೂವತ್ತೊಂಬತ್ತು', 239],
  ['ಇನ್ನೂರ ತೊಂಬತ್ತೊಂಬತ್ತು', 299], ['ಎಂಟುನೂರ ನಲವತ್ತು', 840], ['ಸಾವಿರದ ಐನೂರು', 1500], ['ಒಂದೂವರೆ ಸಾವಿರ', 1500], ['ಐನೂರಕ್ಕೆ', 500], ['ಐನೂರರ ರೀಚಾರ್ಜ್', 500], ['ಒಂಬೈನೂರ ಎಂಬತ್ತು', 980], ['೫೦೦', 500], ['₹199', 199], ['199 ರೂಪಾಯಿ ಮಾಡಿ', 199], ['ಎರಡು ಲಕ್ಷ', null], ['ಏನೋ', null]
]));

test('Kannada: changing the amount', () => all(chosenAmount, [
  ['ಐನೂರು ಮಾಡಿ', 500], ['ಬೇಡ, ಇನ್ನೂರು ಮಾಡಿ', 200], ['ಸಾವಿರ ಬೇಡ, ಐನೂರು ಮಾಡಿ', 500], ['ಐನೂರು ಬೇಡ', null], ['28 ದಿನ', null]
]));

test('Kannada: commands, language and script', () => {
  all(detectCommand, [['ಮತ್ತೆ ಹೇಳಿ', 'repeat'], ['ಇನ್ನೊಮ್ಮೆ', 'repeat'], ['ನಿಧಾನವಾಗಿ ಹೇಳಿ', 'slower'], ['ಸಹಾಯ', 'help'], ['ನಿಲ್ಲಿಸಿ', 'stop'], ['ಮತ್ತೆ ನೀರಿನ ಬಿಲ್', null], ['ಐನೂರು ಸಾಕು', null]]);
  all(detectRetry, [['ಹೌದು, ಮತ್ತೆ ಮಾಡಿ', 'yes'], ['ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', 'yes'], ['ಬೇಡ', 'no'], ['ಮತ್ತೆ ಹೇಳಿ', null]]);
  assert.equal(detectScript('ಕರೆಂಟ್ ಬಿಲ್'), 'kn');
  for (const text of ['ಕನ್ನಡ', 'kannada', 'ಕನ್ನಡದಲ್ಲಿ ಮಾತಾಡಿ']) assert.equal(detectLanguageName(text), 'kn', text);
  assert.equal(detectLanguageName('ಹಿಂದಿ'), 'hi'); assert.equal(detectLanguageName('ತಮಿಳು'), 'ta'); assert.equal(detectLanguageName('ಇಂಗ್ಲಿಷ್'), 'en');
  assert.equal(romanHint('nanage neeru bill kattabeku'), 'kn');
  assert.equal(mayHoldPin('ನನ್ನ ಪಿನ್ 1234'), true); assert.equal(mayHoldPin('1500 ರೂಪಾಯಿ'), false);
});

test('Kannada: how much did I pay', () => {
  assert.deepEqual(detectPaidQuestion('ಈ ತಿಂಗಳು ಎಷ್ಟು ಕಟ್ಟಿದ್ದೇನೆ?'), { last: false, intent: null });
  assert.deepEqual(detectPaidQuestion('ಕಳೆದ ತಿಂಗಳು ಕರೆಂಟ್ ಬಿಲ್‌ಗೆ ಎಷ್ಟು ಕಟ್ಟಿದೆ'), { last: true, intent: 'electricity' });
  for (const text of ['ಈ ತಿಂಗಳ ಬಿಲ್ ಎಷ್ಟು', 'ಈ ತಿಂಗಳು ಎಷ್ಟು ಕಟ್ಟಬೇಕು']) assert.equal(detectPaidQuestion(text), null, text);
});

test('asking for the QR screens, in every language', () => {
  for (const text of ['scan', 'I want to scan a QR code', 'स्कैन करना है', 'ஸ்கேன் பண்ணணும்', 'স্ক্যান করব', 'ಸ್ಕ್ಯಾನ್ ಮಾಡಿ', 'ಸ್ಕ್ಯಾನ್ ಮಾಡಬೇಕು']) assert.equal(detectQrRequest(text), 'scan', text);
  for (const text of ['get paid', 'show my QR code', 'मुझे पैसे लेने हैं', 'பணம் வாங்கணும்', 'টাকা নেব', 'ಹಣ ಪಡೆಯಬೇಕು', 'ನನ್ನ ಕ್ಯೂಆರ್ ತೋರಿಸಿ']) assert.equal(detectQrRequest(text), 'receive', text);
  for (const text of ["don't scan", 'ಸ್ಕ್ಯಾನ್ ಬೇಡ', 'electricity bill', 'ಕರೆಂಟ್ ಬಿಲ್', 'बिजली का बिल', '']) assert.equal(detectQrRequest(text), null, text);
});

test('Kannada: whole conversations, from asking to paying, refusing and the second yes', () => {
  const hear = (r, text) => step(r.ctx, { type: 'heard', text });
  const orders = r => r.effects.filter(e => e.type === 'createOrder');
  const bill = (name, amount, last) => ({ type: 'bill', bill: { name, amount, lastMonthAmount: last, due: '2026-12-20' } });
  let r = hear({ ctx: initial('kn') }, 'ಕರೆಂಟ್ ಬಿಲ್ ಕಟ್ಟಬೇಕು');
  assert.match(lineText('kn', r.say.at(-1)), /ವಿದ್ಯುತ್/);
  r = hear(r, 'ಹೌದು'); assert.equal(r.ctx.state, 'FETCHING');
  const asked = step(r.ctx, bill('Demo', 840, 790));
  assert.match(lineText('kn', asked.say[0]), /ವಿದ್ಯುತ್ ಬಿಲ್ 840 ರೂಪಾಯಿ.*ಕಟ್ಟಲೇ/);
  assert.deepEqual(orders(hear(asked, 'ಹೌದು ಕಟ್ಟಿ')).map(o => o.amount), [840]);
  for (const text of ['ಬೇಡ', 'ಎಷ್ಟು', 'ಮಗನಿಗೆ ಫೋನ್ ಮಾಡಿ', 'ನೀರಿನ ಬಿಲ್']) assert.equal(orders(hear(asked, text)).length, 0, text);
  let gas = step({ ...initial('kn'), state: 'FETCHING', intent: 'gas' }, bill('Gas', 2950, 980));
  gas = hear(gas, 'ಹೌದು'); assert.equal(gas.ctx.state, 'SHOCK_CONFIRM'); assert.equal(orders(gas).length, 0);
  gas = hear(gas, 'ಹೌದು ಕಟ್ಟಿ'); assert.equal(orders(gas)[0].amount, 2950); assert.equal(orders(gas)[0].firstYes.lang, 'kn');
  // Speaking Kannada while the app is in Hindi changes the language.
  assert.equal(hear({ ctx: initial('hi') }, 'ನೀರಿನ ಬಿಲ್ ಕಟ್ಟಬೇಕು').ctx.lang, 'kn');
  assert.equal(hear({ ctx: initial('en') }, 'Kannada').ctx.lang, 'kn');
});
