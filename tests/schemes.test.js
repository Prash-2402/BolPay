import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMES, findSchemes } from '../shared/schemes.js';

const ids = answers => findSchemes(answers).map(s => s.id);

test('old age pension needs 60+ and a BPL card', () => {
  assert.ok(ids({ age: 65, bpl: true }).includes('ignoaps'));
  assert.ok(!ids({ age: 65, bpl: false }).includes('ignoaps'));
  assert.ok(!ids({ age: 59, bpl: true }).includes('ignoaps'));
});
test('widow and disability pensions stop at 79', () => {
  assert.ok(ids({ age: 79, bpl: true, widow: true }).includes('ignwps'));
  assert.ok(!ids({ age: 80, bpl: true, widow: true }).includes('ignwps'));
  assert.ok(ids({ age: 50, bpl: true, disability: true }).includes('igndps'));
  assert.ok(!ids({ age: 50, bpl: false, disability: true }).includes('igndps'));
});
test('Ayushman 70+ does not depend on income', () => {
  assert.ok(ids({ age: 70, bpl: false }).includes('ayushman70'));
  assert.ok(!ids({ age: 69, bpl: true }).includes('ayushman70'));
});
test('nonsense ages find nothing', () => {
  for (const age of ['', 'abc', -1, 5, 200, NaN]) assert.deepEqual(ids({ age, bpl: true }), []);
});
test('every scheme links to an official government site over https', () => {
  for (const s of SCHEMES) assert.match(s.url, /^https:\/\/[a-z.]+\.(gov|nic)\.in\//, s.id);
});
