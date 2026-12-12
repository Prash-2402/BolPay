import test from 'node:test';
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
  for (const lang of ['hi', 'ta', 'bn', 'en']) {
    const c = { ...toConfirm('electricity', bill, lang) };
    const r = step(c, { type: 'tap', action: 'stop' });
    for (const s of r.say) assert.ok(lineText(lang, s).length > 0);
    assert.ok(lineText(lang, { key: 'billRead', vars: { intent: 'electricity', amt: 840, due: '2026-12-20' } }).includes('840'));
  }
});
