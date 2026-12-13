// Scan and pay: which codes are accepted, and that the link always carries the agreed amount.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readUpiQr, payLink, qrText, paiseOf } from '../shared/upi-qr.js';
import { initial, step, lineText } from '../shared/dialogue.js';

test('reads ordinary shop and personal codes', () => {
  const r = readUpiQr('upi://pay?pa=ravi.stores@okbank&pn=Ravi%20Stores&mc=5411&am=10.00&cu=INR');
  assert.deepEqual([r.ok, r.vpa, r.name, r.amountPaise, r.merchant], [true, 'ravi.stores@okbank', 'Ravi Stores', 1000, true]);
  const s = readUpiQr('UPI://PAY?pa=beta@upi&pn=Beta+Kumar&mc=0000');
  assert.deepEqual([s.ok, s.name, s.amountPaise, s.merchant], [true, 'Beta Kumar', null, false]);
  assert.equal(readUpiQr('upi://pay?pa=beta@upi').name, 'beta@upi');
});

test('refuses everything that should not be paid', () => {
  for (const [text, reason] of [
    ['', 'not_upi'], [null, 'not_upi'], ['https://example.com/?pa=a@b', 'not_upi'], ['bolpay://family/x', 'not_upi'],
    ['upi://mandate?pa=ravi@okbank&am=10', 'bad_code'], ['upi://collect?pa=ravi@okbank', 'bad_code'], ['upi://pay?pn=Ravi', 'bad_code'], ['upi://pay?pa=ravi', 'bad_code'],
    ['upi://pay?pa=ravi@okbank&pa=thief@okbank', 'bad_code'], ['upi://pay?pa=ravi@okbank&am=10&AM=1000', 'bad_code'],
    ['upi://pay?pa=ravi@okbank&am=1e5', 'bad_code'], ['upi://pay?pa=ravi@okbank&am=-5', 'bad_code'], ['upi://pay?pa=ravi@okbank&am=10.999', 'bad_code'],
    ['upi://pay?pa=ravi@okbank&cu=USD', 'bad_code'], ['upi://pay?pa=ravi@okbank&pn=%E0%A4%A', 'bad_code'],
    ['upi://pay?pa=ravi@okbank#x', 'bad_code'], ['upi://pay?pa=ravi@okbank&tn=' + 'x'.repeat(1000), 'bad_code'], ['upi://pay?pa=ravi@okbank&am=2000.01', 'above_limit']
  ]) assert.deepEqual(readUpiQr(text), { ok: false, reason }, String(text).slice(0, 60));
});

test('many printed shop codes have plain spaces in the name: they are read, and encoded in the link', () => {
  const r = readUpiQr('upi://pay?pa=ravi@okbank&pn=Ravi Stores');
  assert.deepEqual([r.ok, r.name], [true, 'Ravi Stores']);
  assert.equal(payLink(r, 1000), 'upi://pay?pa=ravi@okbank&pn=Ravi%20Stores&am=10.00&cu=INR');
});

test('a name cannot hide characters that change how it reads', () => {
  assert.equal(readUpiQr('upi://pay?pa=a1@okbank&pn=Ravi%E2%80%AE%00%0A%20Stores').name, 'Ravi Stores');
});

test('the link keeps the code as it was, and adds an amount only when it may', () => {
  const link = (text, paise) => payLink(readUpiQr(text), paise);
  const fixed = 'upi://pay?pa=ravi@okbank&pn=Ravi%20Stores&am=10.00&cu=INR&sign=abc%3D';
  assert.equal(link(fixed, 1000), fixed);
  assert.equal(link('upi://pay?pa=ravi@okbank&pn=Ravi&am=&cu=INR', 2550), 'upi://pay?pa=ravi@okbank&pn=Ravi&am=25.50&cu=INR');
  assert.equal(link('upi://pay?pa=ravi@okbank&sign=abc', 2550), 'upi://pay?pa=ravi@okbank&sign=abc'); // signed: typed in the UPI app
  assert.equal(readUpiQr(link('upi://pay?pa=ravi@okbank', 2550)).amountPaise, 2550);
});

test('our own code reads back exactly, in any script', () => {
  const text = qrText({ vpa: 'ravi@okbank', name: 'रवि & Sons', amountPaise: 1005, note: 'BolPay BP0123456789' });
  const r = readUpiQr(text);
  assert.deepEqual([r.ok, r.name, r.amountPaise, r.note, r.vpa], [true, 'रवि & Sons', 1005, 'BolPay BP0123456789', 'ravi@okbank']);
  assert.ok(text.includes('pa=ravi@okbank&'));
});

test('amounts: whole paise only', () => {
  assert.deepEqual(['10', '10.5', '10.05', '0', '', '1,000', '٣'].map(paiseOf), [1000, 1050, 1005, 0, null, null, null]);
});

test('the name and amount are read out with a warning, and only a clear yes pays', () => {
  for (const lang of ['en', 'hi', 'ta', 'bn', 'kn']) {
    const r = step({ ...initial(lang), state: 'FETCHING', intent: 'scan' }, { type: 'bill', bill: { name: 'Ravi Stores', amount: 10, lastMonthAmount: null, due: null } });
    const said = lineText(lang, r.say[0]);
    assert.ok(said.includes('Ravi Stores') && said.includes('10'), said);
    const order = x => x.effects.find(e => e.type === 'createOrder');
    assert.equal(order(step(r.ctx, { type: 'tap', action: 'yes' })).amount, 10);
    for (const text of ['500', 'no', 'hmm', 'bijli ka bill']) assert.equal(order(step(r.ctx, { type: 'heard', text })), undefined, lang + ' ' + text);
  }
});
