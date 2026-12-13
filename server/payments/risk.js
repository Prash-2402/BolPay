// Payment risk warnings (features README, feature 1). Plain rules on the person's own records, checked on the
// server before a payment starts. They explain; they never block on their own and never call anyone a scammer.
// The order itself still needs the normal yes, scam question and the PIN in the UPI app.
import { query } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import { audit } from '../audit/audit.js';
import { tx } from '../db/pool.js';

export const RULES = {
  repeat_payment: 'high',   // same amount to the same bill, shop or person in the last 24 hours
  new_recipient: 'medium',  // first payment to this shop; family gets the scam question instead
  unusual_amount: 'medium', // much more than this person usually pays (needs 3 earlier payments)
  large_amount: 'medium'    // ₹5,000 or more
};
const LARGE_PAISE = Number(process.env.RISK_LARGE_PAISE || 500000);
const UNUSUAL_TIMES = 3;
const DONE = ['UPI_PENDING', 'UPI_PAID', 'BILL_PENDING', 'BILL_CONFIRMED', 'SENT_UNVERIFIED', 'RECEIVED_CONFIRMED'];

// Which column names the recipient for each kind of payment.
const TARGET = { bill: 'saved_bill_id', merchant: 'merchant_id', family: 'payee_id' };

export async function assessRisk(userId, body) {
  const kind = String(body?.kind || '');
  const amount = Number(body?.amount_paise);
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new HttpError(400, 'bad_amount');
  const column = TARGET[kind];
  const target = column ? body[column] : null;
  if (column && !target) throw new HttpError(400, 'bad_target');
  const warnings = [];
  if (column) {
    // Only the person's own orders are read; a target they do not own simply has no history.
    const past = (await query(`SELECT amount_paise, created_at FROM orders WHERE user_id = $1 AND ${column} = $2 AND state = ANY($3) ORDER BY id DESC LIMIT 20`, [userId, target, DONE])).rows;
    if (past.some(o => Number(o.amount_paise) === amount && Date.now() - new Date(o.created_at).getTime() < 24 * 3600000)) warnings.push('repeat_payment');
    if (kind === 'merchant' && !past.length) warnings.push('new_recipient');
  }
  const mine = (await query("SELECT amount_paise FROM orders WHERE user_id = $1 AND paid_by_user_id IS NULL AND state = ANY($2) ORDER BY id DESC LIMIT 10", [userId, DONE])).rows.map(r => Number(r.amount_paise)).sort((a, b) => a - b);
  if (mine.length >= 3 && amount > UNUSUAL_TIMES * mine[Math.floor(mine.length / 2)]) warnings.push('unusual_amount');
  if (amount >= LARGE_PAISE) warnings.push('large_amount');
  return { warnings: warnings.map(rule => ({ rule, severity: RULES[rule] })) };
}

// What the person chose after seeing warnings: rule IDs and the choice only, no amounts or account details.
export async function recordRiskChoice(userId, body) {
  const rules = (Array.isArray(body?.rules) ? body.rules : []).filter(r => Object.hasOwn(RULES, r)).slice(0, 4);
  const choice = ['cancel', 'continue', 'ask_family'].includes(body?.choice) ? body.choice : null;
  if (!rules.length || !choice) throw new HttpError(400, 'bad_choice');
  await tx(c => audit(c, userId, 'risk.' + choice, 'rules:' + rules.join(','), { severity: rules.map(r => RULES[r]) }));
  return { ok: true };
}
