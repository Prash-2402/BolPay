import test from 'node:test';
import assert from 'node:assert/strict';
import { createLimits, readLimit, COOKIE, SESSION_MS } from '../server/limits.js';

const CODE = 'test-only-code-123';
function setup(options = {}) {
  const clock = { time: Date.parse('2026-11-30T10:00:00Z') };
  return { clock, limits: createLimits({ code: CODE, perMinute: 2, perDay: 3, now: () => clock.time, ...options }) };
}
const cookie = token => 'other=1; ' + COOKIE + '=' + token;

test('limit settings use the default unless they are whole numbers',() => {
  for (const value of [undefined,'','abc','-5','1.5','99999999']) assert.equal(readLimit(value,30),30);
  assert.equal(readLimit('12',30),12);
  assert.equal(readLimit('0',30),0);
});

test('only the right code unlocks a session',() => {
  const { limits } = setup();
  for (const attempt of ['','wrong',CODE + 'x',null,{},'x'.repeat(300)]) assert.deepEqual(limits.unlock(attempt),{ error:'wrong_code' });
  assert.ok(limits.sessionId(cookie(limits.unlock(' ' + CODE + ' ').token)));
});

test('a server without a code never unlocks',() => {
  const { limits } = setup({ code:'' });
  assert.equal(limits.needsCode,false);
  assert.deepEqual(limits.unlock(''),{ error:'wrong_code' });
  assert.equal(limits.sessionId(cookie('a.9999999999999.b')),null);
});

test('changed, expired or invalid sessions are refused',() => {
  const { limits, clock } = setup();
  const { token } = limits.unlock(CODE);
  const [id, expires, signature] = token.split('.');
  for (const bad of ['','a','a.b.c',token + '.x',id + '.' + (Number(expires) + 1) + '.' + signature,'other.' + expires + '.' + signature]) {
    assert.equal(limits.sessionId(cookie(bad)),null);
  }
  assert.equal(limits.sessionId(undefined),null);
  assert.equal(limits.sessionId(cookie(token)),id);
  clock.time += SESSION_MS;
  assert.equal(limits.sessionId(cookie(token)),null);
});

test('sessions survive a restart but not a new code',() => {
  const first = setup().limits;
  const { token } = first.unlock(CODE);
  assert.ok(setup().limits.sessionId(cookie(token)));
  assert.equal(setup({ code:'another-test-code' }).limits.sessionId(cookie(token)),null);
});

test('too many wrong codes block every attempt for a minute',() => {
  const { limits, clock } = setup();
  for (let i = 0; i < 60; i++) assert.equal(limits.unlock('wrong').error,'wrong_code');
  assert.equal(limits.unlock(CODE).error,'too_many_attempts');
  clock.time += 60000;
  assert.ok(limits.unlock(CODE).token);
});

test('each visitor has their own limit, which resets after a minute',() => {
  const { limits, clock } = setup();
  assert.deepEqual(['a','a','a','b'].map(limits.allowVisitor),[true,true,false,true]);
  clock.time += 60000;
  assert.equal(limits.allowVisitor('a'),true);
});

test('a flood of visitors cannot use unlimited memory',() => {
  const { limits, clock } = setup();
  for (let i = 0; i < 5000; i++) assert.equal(limits.allowVisitor('v' + i),true);
  assert.equal(limits.allowVisitor('one more'),false);
  clock.time += 60000;
  assert.equal(limits.allowVisitor('one more'),true);
});

test('the daily cap is shared and resets at midnight in India',() => {
  const { limits, clock } = setup();
  assert.deepEqual([1,2,3,4].map(() => limits.takeDaily()),[true,true,true,false]);
  assert.equal(limits.dailyLimitReached(),true);
  clock.time = Date.parse('2026-11-30T18:29:59Z');
  assert.equal(limits.takeDaily(),false);
  clock.time = Date.parse('2026-11-30T18:30:00Z');
  assert.equal(limits.dailyLimitReached(),false);
  assert.equal(limits.takeDaily(),true);
});

test('a limit of 0 turns AI off',() => {
  const { limits } = setup({ perMinute:0, perDay:0 });
  assert.equal(limits.allowVisitor('a'),false);
  assert.equal(limits.takeDaily(),false);
});
