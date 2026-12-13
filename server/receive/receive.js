// Get paid: shows a UPI code for an exact amount. BolPay cannot see the bank account, so only the person being paid can
// say that the money came.
import { randomBytes } from 'node:crypto';
import { query, tx } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import { seal, open, tryOpen } from '../crypto.js';
import { signValue } from '../auth/tokens.js';
import { audit } from '../audit/audit.js';
import { transition } from '../payments/state.js';
import { SCAN_MAX_PAISE, VPA, cleanName, maskVpa, qrText } from '../../shared/upi-qr.js';

const SHOWN_MS = 15 * 60000;

export async function getReceiver(userId) {
  const r = (await query('SELECT name, vpa FROM receive_profiles WHERE user_id = $1', [userId])).rows[0];
  return { name: r?.name ?? null, vpa: r && tryOpen(r.vpa) ? maskVpa(tryOpen(r.vpa)) : null };
}

export async function saveReceiver(userId, { name, vpa }) {
  const id = String(vpa ?? '').trim().toLowerCase(), n = cleanName(name);
  if (!VPA.test(id)) throw new HttpError(400, 'bad_vpa', 'That UPI ID does not look right.');
  if (!n) throw new HttpError(400, 'name_needed', 'Please enter a name.');
  await tx(async c => {
    await c.query('INSERT INTO receive_profiles (user_id, name, vpa) VALUES ($1,$2,$3) ON CONFLICT (user_id) DO UPDATE SET name = $2, vpa = $3, updated_at = now()', [userId, n, seal(id)]);
    await audit(c, userId, 'receive.upi_saved', 'user:' + userId, {});
  });
  return getReceiver(userId);
}

export async function createRequest(userId, { amount_paise }) {
  const amountPaise = Number(amount_paise);
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 100) throw new HttpError(400, 'bad_amount', 'The smallest amount is 1 rupee.');
  if (amountPaise > SCAN_MAX_PAISE) throw new HttpError(403, 'above_limit', 'This is above the limit for scanned codes.');
  const p = (await query('SELECT name, vpa FROM receive_profiles WHERE user_id = $1', [userId])).rows[0];
  if (!p) throw new HttpError(409, 'no_vpa', 'Please save your UPI ID first.');
  const vpa = open(p.vpa), ref = 'BP' + randomBytes(5).toString('hex').toUpperCase();
  const r = (await query('INSERT INTO receive_requests (user_id, ref, vpa_hash, amount_paise, expires_at) VALUES ($1,$2,$3,$4,$5) RETURNING id, expires_at', [userId, ref, signValue('vpa:' + vpa), amountPaise, new Date(Date.now() + SHOWN_MS)])).rows[0];
  return { id: String(r.id), name: p.name, amountPaise, qrText: qrText({ vpa, name: p.name, amountPaise, note: 'BolPay ' + ref }), expiresAt: r.expires_at };
}

export async function getRequest(userId, id) {
  const r = (await query(`SELECT r.id, r.state, r.amount_paise, r.expires_at < now() AS old, p.name AS from_name FROM receive_requests r
    LEFT JOIN orders o ON o.id = r.order_id LEFT JOIN profiles p ON p.user_id = o.user_id WHERE r.id::text = $1 AND r.user_id = $2`, [String(id), userId])).rows[0];
  if (!r) throw new HttpError(404, 'not_found');
  return { state: r.state === 'waiting' && r.old ? 'expired' : r.state, amountPaise: Number(r.amount_paise), from: r.from_name };
}

// The answer is final. It also closes the payer's order when they paid by scanning with BolPay.
export async function answerRequest(userId, id, received) {
  if (typeof received !== 'boolean') throw new HttpError(400, 'bad_answer');
  return tx(async c => {
    // Orders are locked before requests everywhere, so two phones answering together cannot block each other.
    const found = (await c.query('SELECT id, order_id FROM receive_requests WHERE id::text = $1 AND user_id = $2', [String(id), userId])).rows[0];
    if (!found) throw new HttpError(404, 'not_found');
    const o = found.order_id && (await c.query('SELECT id, state FROM orders WHERE id = $1 FOR UPDATE', [found.order_id])).rows[0];
    const r = (await c.query("UPDATE receive_requests SET state = $2 WHERE id = $1 AND state IN ('waiting','sent') RETURNING id, order_id", [found.id, received ? 'received' : 'not_received'])).rows[0];
    if (!r) throw new HttpError(409, 'already_answered', 'This was already answered.');
    if (String(r.order_id) !== String(found.order_id)) throw new HttpError(409, 'try_again', 'That did not work. Please try again.'); // a payer was linked just now
    if (o?.state === 'UPI_PENDING' && received) await transition(c, o.id, 'SENT_UNVERIFIED', 'app');
    if (o?.state === 'SENT_UNVERIFIED' || (o?.state === 'UPI_PENDING' && received)) await transition(c, o.id, received ? 'RECEIVED_CONFIRMED' : 'DISPUTED', 'app');
    await audit(c, userId, received ? 'receive.received' : 'receive.not_received', 'receive:' + r.id, {});
    return { state: received ? 'received' : 'not_received' };
  });
}

// Links a payer's order to the code it was scanned from, when that code was one of ours and still waiting.
export async function findRequest(c, order, { note, hash }) {
  const ref = /\bBP[0-9A-F]{10}\b/.exec(note ?? '')?.[0];
  if (ref) await c.query(`UPDATE receive_requests SET order_id = $1 WHERE ref = $2 AND vpa_hash = $3 AND amount_paise = $4
    AND state = 'waiting' AND order_id IS NULL AND user_id <> $5 AND expires_at > now()`, [order.id, ref, hash, order.amount_paise, order.user_id]);
}
// The payer says it went. Returns true when the other person has already said it did not come.
export async function orderSent(c, orderId) {
  const r = (await c.query("UPDATE receive_requests SET state = CASE state WHEN 'waiting' THEN 'sent' ELSE state END WHERE order_id = $1 RETURNING state", [orderId])).rows[0];
  return r?.state === 'not_received';
}
