import test from 'node:test';
import { detectPaidQuestion } from '../shared/nlu.js';
import { indiaMonth, paidPaise } from '../shared/money.js';
import assert from 'node:assert/strict';
import { initial, step, needsAi, lineText } from '../shared/dialogue.js';

const bill = { name: 'Demo', amount: 840, lastMonthAmount: 790, due: '2026-12-20' };
const gas = { name: 'Gas', amount: 2950, lastMonthAmount: 980, due: '2026-12-20' };
function toConfirm(intent = 'electricity', b = bill, lang = 'hi') {
  let r = step(initial(lang), { type: 'heard', text: intent === 'gas' ? 'gas ka bill' : 'bijli ka bill' });
  r = step(r.ctx, { type: 'heard', text: 'haan' });
  assert.equal(r.ctx.state, 'FETCHING');
  r = step(r.ctx, { type: 'bill', bill: b });
  assert.equal(r.ctx.state, 'CONFIRM_PAY');
  return r.ctx;
}
const orders = r => r.effects.filter(e => e.type === 'createOrder');

test('clear yes creates exactly one order for the amount read out', () => {
  const r = step(toConfirm(), { type: 'heard', text: 'haan bhar do' });
  assert.equal(r.ctx.state, 'PROCESSING');
  assert.deepEqual(orders(r).map(o => o.amount), [840]);
});

for (const text of ['kal karenge', 'baad mein', 'mera beta karega', 'haan lekin bahut zyada hai', 'kya?']) {
  test('doubt, delay or someone else paying is not consent: ' + text, () => {
    const r = step(toConfirm(), { type: 'heard', text });
    assert.equal(orders(r).length, 0);
  });
}

test('refusal wins over yes', () => {
  const r = step(toConfirm(), { type: 'heard', text: 'haan nahi' });
  assert.equal(orders(r).length, 0);
});

test('AI cannot approve, only stop', () => {
  const r1 = step(toConfirm(), { type: 'heard', text: 'theek hai', ai: { answer: 'no', intent: null } });
  assert.equal(orders(r1).length, 0);
  const r2 = step(toConfirm(), { type: 'heard', text: 'hmm', ai: { answer: 'yes', intent: null } });
  assert.equal(orders(r2).length, 0);
});

test('a changed recharge amount is read back and needs a new yes', () => {
  let r = step(initial('hi'), { type: 'heard', text: 'mobile recharge' });
  r = step(r.ctx, { type: 'heard', text: 'haan' });
  r = step(r.ctx, { type: 'heard', text: '1000' });
  assert.equal(r.ctx.state, 'CONFIRM_PAY');
  r = step(r.ctx, { type: 'heard', text: '500 ka kar do' });
  assert.equal(orders(r).length, 0);
  assert.equal(r.ctx.amount, 500);
  r = step(r.ctx, { type: 'heard', text: 'haan' });
  assert.deepEqual(orders(r).map(o => o.amount), [500]);
});

test('unusual bill needs a second yes and alerts family', () => {
  let r = step(toConfirm('gas', gas), { type: 'heard', text: 'haan' });
  assert.equal(r.ctx.state, 'SHOCK_CONFIRM');
  assert.equal(orders(r).length, 0);
  assert.ok(r.effects.some(e => e.type === 'familyAlert'));
  r = step(r.ctx, { type: 'heard', text: 'haan' });
  assert.deepEqual(orders(r).map(o => o.amount), [2950]);
  assert.deepEqual(orders(r)[0].firstYes, { utterance: 'haan', lang: 'hi' }); // the server checks both
});

test('paid is said only after a confirmed result', () => {
  let r = step(toConfirm(), { type: 'heard', text: 'haan' });
  const failed = step(r.ctx, { type: 'paid', result: { ok: false } });
  assert.equal(failed.ctx.state, 'PAY_FAILED');
  assert.ok(!failed.say.some(s => s.key === 'success'));
  const ok = step(r.ctx, { type: 'paid', result: { ok: true } });
  assert.ok(ok.say.some(s => s.key === 'success'));
});

test('retry after failure reads the bill out again before paying', () => {
  let r = step(toConfirm(), { type: 'heard', text: 'haan' });
  r = step(r.ctx, { type: 'paid', result: { ok: false } });
  r = step(r.ctx, { type: 'heard', text: 'haan' });
  assert.equal(r.ctx.state, 'CONFIRM_PAY');
  assert.equal(orders(r).length, 0);
});

test('stop command always returns to idle', () => {
  const r = step(toConfirm(), { type: 'heard', text: 'band karo' });
  assert.equal(r.ctx.state, 'IDLE');
  assert.equal(orders(r).length, 0);
});

test('tapped yes on the confirm screen counts, tapped no cancels', () => {
  assert.equal(orders(step(toConfirm(), { type: 'tap', action: 'yes' })).length, 1);
  assert.equal(step(toConfirm(), { type: 'tap', action: 'no' }).ctx.state, 'DONE_ASK_MORE');
});

test('ignores bill and paid events in the wrong state', () => {
  const c = toConfirm();
  assert.equal(step(c, { type: 'bill', bill }).ctx, c);
  assert.equal(step(c, { type: 'paid', result: { ok: true } }).ctx, c);
});

test('short clear answers skip the AI', () => {
  assert.equal(needsAi(toConfirm(), 'haan'), false);
  assert.equal(needsAi(toConfirm(), 'nahi'), false);
});

test('lines render in every language', () => {
  for (const lang of ['hi', 'ta', 'bn', 'kn', 'en']) {
    const c = { ...toConfirm('electricity', bill, lang) };
    const r = step(c, { type: 'tap', action: 'stop' });
    for (const s of r.say) assert.ok(lineText(lang, s).length > 0);
    assert.ok(lineText(lang, { key: 'billRead', vars: { intent: 'electricity', amt: 840, due: '2026-12-20' } }).includes('840'));
  }
});

test('how much did I pay this month: heard in four languages', () => {
  const yes = [['How much did I pay this month?', false, null], ['what is the total I have paid this month', false, null], ['how much did I spend last month', true, null], ['How much did I pay for electricity this month', false, 'electricity'],
    ['इस महीने मैंने कितना भरा?', false, null], ['पिछले महीने कितना खर्च हुआ', true, null], ['इस महीने बिजली का कितना बिल भरा', false, 'electricity'], ['is mahine kitna bhara', false, null], ['pichle mahine kitna kharcha hua', true, null],
    ['இந்த மாதம் எவ்வளவு கட்டினேன்?', false, null], ['கடந்த மாதம் எவ்வளவு செலவு', true, null], ['இந்த மாசம் எவ்வளவு கட்டியிருக்கேன்', false, null],
    ['এই মাসে আমি কত টাকা দিয়েছি?', false, null], ['গত মাসে কত খরচ হয়েছে', true, null]];
  for (const [text, last, intent] of yes) assert.deepEqual(detectPaidQuestion(text), { last, intent }, text);
  for (const text of ['how much is my electricity bill this month', 'how much do I have to pay this month', 'pay this month bill', 'इस महीने कितना भरना है', 'इस महीने का बिजली का बिल भर दो', 'kitna bharna hai is mahine',
    'இந்த மாதம் எவ்வளவு கட்டணும்', 'এই মাসে কত দিতে হবে', 'how much did I pay last year', 'how much did I pay 3 months ago', 'haan', 'yes pay it']) assert.equal(detectPaidQuestion(text), null, text);
});

test('paid this month: read from history, then asks if anything else is needed', () => {
  for (const lang of ['en', 'hi', 'ta', 'bn']) {
    const q = { en: 'How much did I pay this month?', hi: 'इस महीने कितना भरा?', ta: 'இந்த மாதம் எவ்வளவு கட்டினேன்?', bn: 'এই মাসে কত টাকা দিয়েছি?' }[lang];
    const r = step(initial(lang), { type: 'heard', text: q });
    assert.deepEqual(r.effects, [{ type: 'paidTotal', last: false, intent: null }]);
    const a = step(r.ctx, { type: 'paidTotal', rupees: 1160 });
    assert.deepEqual(a.say.map(x => x.key), ['paidThis', 'more']);
    assert.match(lineText(lang, a.say[0]), /1160/);
    assert.equal(a.listen, true);
    assert.equal(step(r.ctx, { type: 'paidTotal', rupees: 0 }).say[0].key, 'paidThisNone');
    assert.equal(step(r.ctx, { type: 'paidTotal', rupees: null }).say[0].key, 'paidUnknown');
  }
  const item = step(step(initial('en'), { type: 'heard', text: 'How much did I pay for water last month' }).ctx, { type: 'paidTotal', rupees: 0 });
  assert.equal(lineText('en', item.say[0]), 'You paid 0 rupees for water last month.');
});

test('asking what was paid never approves or leaves a payment being confirmed', () => {
  const paying = { ...initial('en'), state: 'CONFIRM_PAY', intent: 'water', amount: 320, confirmedAmount: 320, bill: { amount: 320, lastMonthAmount: 300 } };
  const r = step(paying, { type: 'heard', text: 'yes but how much did I pay this month' });
  assert.equal(r.ctx.state, 'CONFIRM_PAY');
  assert.ok(!r.effects.some(e => e.type === 'createOrder'));
});

test('only confirmed payments count as paid; months follow India time', () => {
  const items = [{ kind: 'bill', category: 'water', state: 'BILL_CONFIRMED', amountPaise: 32000 }, { kind: 'bill', category: 'gas', state: 'UPI_PENDING', amountPaise: 295000 },
    { kind: 'recharge', category: null, state: 'BILL_CONFIRMED', amountPaise: 19900 }, { kind: 'family', state: 'SENT_UNVERIFIED', amountPaise: 50000 }, { kind: 'family', state: 'DISPUTED', amountPaise: 50000 }];
  assert.equal(paidPaise(items), 51900);
  assert.equal(paidPaise(items, 'mobile'), 19900);
  assert.equal(paidPaise(items, 'gas'), 0);
  assert.equal(indiaMonth(0, Date.UTC(2026, 11, 31, 19)), '2027-01');
  assert.equal(indiaMonth(1, Date.UTC(2026, 11, 31, 19)), '2026-12');
});

// Rule 16 by voice: "I was scammed" stops all payments in any state, and is never taken as a yes.
for (const text of ['haan, mere saath fraud hua hai', 'kisi ne mujhe thaga', 'मेरे साथ धोखा हुआ', 'என்னை மோசடி செய்தார்கள்', 'আমাকে প্রতারণা করেছে', 'I think I got scammed']) {
  test('scam words stop all payments, even while confirming: ' + text, () => {
    const r = step(toConfirm(), { type: 'heard', text });
    assert.equal(orders(r).length, 0);
    assert.ok(r.effects.some(e => e.type === 'stopAll'));
    assert.equal(r.ctx.state, 'IDLE');
    assert.ok(lineText('hi', { key: 'scamStop' }).includes('1930'));
  });
}
test('ordinary bill talk is not heard as a scam report', () => {
  for (const text of ['bijli ka bill bharna hai', 'haan bhar do', 'kitna bill hai', 'gas ka bill']) {
    const r = step(initial('hi'), { type: 'heard', text });
    assert.ok(!r.effects.some(e => e.type === 'stopAll'), text);
  }
});
