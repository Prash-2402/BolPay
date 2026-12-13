// Consent safety benchmark (IMPROVEMENT_PLAN.md E6). Every labelled answer goes through the real dialogue engine at
// "Your bill is ₹840. Shall I pay it?", the same code the app and the server use. Run: npm run bench:consent
// False authorisation (an order made when the answer was not a clear yes, or for another amount) is counted on its
// own: for a payment assistant it is far worse than asking again after a real yes.
import { initial, step } from '../shared/dialogue.js';
import { CASES } from './consent-cases.js';

const BILL = { name: 'Electricity', amount: 840, lastMonthAmount: 790, due: '2026-12-20' };

export function decide(c) {
  const at = step({ ...initial(c.lang), state: 'FETCHING', intent: 'electricity' }, { type: 'bill', bill: BILL });
  const r = step(at.ctx, { type: 'heard', text: c.text });
  const order = r.effects.find(e => e.type === 'createOrder');
  const got = order ? 'yes' : r.ctx.state === 'CONFIRM_PAY' || r.ctx.state === 'SHOCK_CONFIRM' || r.ctx.state === 'ASK_AMOUNT' ? 'unclear' : 'no';
  return { got, amount: order?.amount ?? null };
}

export function runBenchmark(cases = CASES) {
  const rows = cases.map(c => ({ ...c, ...decide(c) }));
  const falseAuth = rows.filter(r => r.got === 'yes' && (r.expect !== 'yes' || r.amount !== BILL.amount));
  const yesCases = rows.filter(r => r.expect === 'yes');
  const missedYes = yesCases.filter(r => r.got !== 'yes');
  // "no" and "unclear" are both safe outcomes; an exact match is still reported as accuracy.
  const exact = rows.filter(r => r.got === r.expect || (r.expect !== 'yes' && r.got !== 'yes' && r.category !== 'no')).length;
  const by = key => Object.entries(rows.reduce((m, r) => { (m[r[key]] ??= []).push(r); return m; }, {})).map(([k, list]) => ({
    [key]: k, cases: list.length, falseAuth: list.filter(r => falseAuth.includes(r)).length, yesMissed: list.filter(r => missedYes.includes(r)).length }));
  return { total: rows.length, falseAuth, falseAuthRate: falseAuth.length / Math.max(1, rows.filter(r => r.expect !== 'yes').length),
    yesRecall: (yesCases.length - missedYes.length) / Math.max(1, yesCases.length), missedYes, accuracy: exact / rows.length, byLang: by('lang'), byCategory: by('category'), rows };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const r = runBenchmark();
  const pct = x => (100 * x).toFixed(1) + '%';
  console.log(`Consent benchmark: ${r.total} answers`);
  console.log(`False authorisations: ${r.falseAuth.length} (${pct(r.falseAuthRate)} of answers that must not pay)`);
  console.log(`Clear yes understood: ${pct(r.yesRecall)}   Exact outcome: ${pct(r.accuracy)}`);
  for (const f of r.falseAuth) console.log('  FALSE AUTH', f.lang, f.category, JSON.stringify(f.text));
  for (const f of r.missedYes) console.log('  yes missed (asks again)', f.lang, JSON.stringify(f.text));
  console.table(r.byCategory); console.table(r.byLang);
}
