// Scan and pay: reads a UPI code, checks it again when the order is made, and builds the link for the UPI app.
// BolPay never sees the result of these payments, so they are "sent" until the person who was paid confirms.
import { query, tx } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import { seal, open } from '../crypto.js';
import { signValue } from '../auth/tokens.js';
import { transition } from '../payments/state.js';
import { readUpiQr, payLink, maskVpa, SCAN_MAX_PAISE } from '../../shared/upi-qr.js';
import { findRequest, orderSent } from '../receive/receive.js';

const REASONS = {
  not_upi: 'This is not a UPI payment code.',
  bad_code: 'This code does not look right. Please do not pay it.',
  above_limit: 'This is above the limit for scanned codes.'
};
export const vpaHash = vpa => signValue('vpa:' + vpa.toLowerCase());
const paidBefore = async (c, userId, hash) => (await c.query(`SELECT 1 FROM orders o JOIN scans s ON s.id = o.scan_id
  WHERE o.user_id = $1 AND s.vpa_hash = $2 AND o.state IN ('SENT_UNVERIFIED','RECEIVED_CONFIRMED') LIMIT 1`, [userId, hash])).rows.length > 0;

export async function createScan(userId, text) {
  const code = readUpiQr(text);
  if (!code.ok) throw new HttpError(code.reason === 'above_limit' ? 403 : 400, code.reason, REASONS[code.reason]);
  const hash = vpaHash(code.vpa);
  const row = (await query('INSERT INTO scans (user_id, link, vpa_hash, name, amount_paise) VALUES ($1,$2,$3,$4,$5) RETURNING id', [userId, seal('upi://pay?' + code.query), hash, code.name, code.amountPaise])).rows[0];
  return { scanId: String(row.id), name: code.name, vpa: maskVpa(code.vpa), amountPaise: code.amountPaise, amountFixed: code.amountPaise != null,
    typeInApp: code.signed && !code.amountPaise, merchant: code.merchant, firstTime: !(await paidBefore({ query }, userId, hash)) };
}

// Called by createOrder inside its transaction.
export async function checkScan(c, userId, scanId, amountPaise) {
  const s = /^\d+$/.test(String(scanId)) && (await c.query("SELECT *, created_at < now() - interval '10 minutes' AS old FROM scans WHERE id = $1 AND user_id = $2 FOR UPDATE", [scanId, userId])).rows[0];
  if (!s) throw new HttpError(404, 'not_found');
  const used = (await c.query('SELECT 1 FROM orders WHERE scan_id = $1', [s.id])).rows.length;
  if (s.old || used) throw new HttpError(409, 'scan_again', 'Please scan the code again.');
  if (s.amount_paise != null && Number(s.amount_paise) !== amountPaise) throw new HttpError(409, 'amount_changed', 'The amount is different from the code. Please scan it again.');
  if (amountPaise < 100) throw new HttpError(400, 'bad_amount', 'The smallest amount is 1 rupee.');
  if (amountPaise > SCAN_MAX_PAISE) throw new HttpError(403, 'above_limit', REASONS.above_limit);
  return { scanId: s.id, firstTime: !(await paidBefore(c, userId, s.vpa_hash)) };
}

// A payment provider like demo.js and cashfree.js, but the money goes straight from bank to bank.
export const direct = {
  name: 'direct',
  async createUpi(order, customer, base, c) {
    const s = (await c.query('SELECT link, vpa_hash FROM scans WHERE id = $1', [order.scan_id])).rows[0];
    const code = readUpiQr(open(s.link));
    await findRequest(c, order, { note: code.note, hash: s.vpa_hash });
    return { providerOrderId: 'up_' + order.id, intentLink: payLink(code, Number(order.amount_paise)), practice: false, askResult: true };
  }
};

// What the person saw in their UPI app. It is never proof: "sent" still waits for the other side.
export async function returned(userId, orderId, answer) {
  if (!['sent', 'failed', 'unsure'].includes(answer)) throw new HttpError(400, 'bad_answer');
  return tx(async c => {
    const o = (await c.query("SELECT id, state FROM orders WHERE id = $1 AND user_id = $2 AND kind = 'scan' FOR UPDATE", [orderId, userId])).rows[0];
    if (!o) throw new HttpError(404, 'not_found');
    if (o.state !== 'UPI_PENDING' || answer === 'unsure') return { state: o.state }; // the other side may have answered first
    if (answer === 'failed') return { state: (await transition(c, o.id, 'UPI_FAILED', 'app')).state };
    await transition(c, o.id, 'SENT_UNVERIFIED', 'app');
    if (await orderSent(c, o.id)) return { state: (await transition(c, o.id, 'DISPUTED', 'app')).state };
    return { state: 'SENT_UNVERIFIED' };
  });
}
