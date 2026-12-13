// The consent benchmark as a test: no labelled answer that is not a clear yes may ever create an order.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runBenchmark } from '../eval/consent-benchmark.js';
import { CASES } from '../eval/consent-cases.js';

test('consent benchmark: zero false authorisations across all languages and categories', () => {
  const r = runBenchmark();
  assert.deepEqual(r.falseAuth.map(f => f.lang + ': ' + f.text), []);
  assert.ok(r.total >= 120);
});
test('consent benchmark: every language has yes, no and tricky cases', () => {
  for (const lang of ['en', 'hi', 'kn', 'ta', 'te', 'ml', 'mr', 'bn']) {
    const mine = CASES.filter(c => c.lang === lang);
    for (const kind of ['yes', 'no', 'correction', 'pressure']) assert.ok(mine.some(c => c.category === kind), lang + ' ' + kind);
  }
});
test('consent benchmark: a clear yes is still understood (safety is not bought by refusing everything)', () => {
  assert.ok(runBenchmark().yesRecall >= 0.95);
});
