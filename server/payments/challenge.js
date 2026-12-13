// Payment challenges (IMPROVEMENT_PLAN.md E1). A spoken yes is consent, not proof of who spoke. What the server can
// prove is narrower and still useful: this yes was given on this signed-in phone, within 5 minutes of the server
// issuing a single-use code for exactly this payee or bill and exactly this amount. A yes for one payment can never
// be replayed for another, for a changed amount, from another phone, or later.
import { createHash, randomBytes } from 'node:crypto';
import { query } from '../db/pool.js';
import { HttpError } from '../http/errors.js';

export const CHALLENGE_MS = 5 * 60 * 1000;
const KINDS = ['bill', 'family', 'recharge', 'scan', 'merchant'];
const hash = nonce => createHash('sha256').update('pay-challenge:' + nonce).digest('hex');

// What the yes is about, as one string. Recharge: the plan and the number, so a yes for one number is not used for another.
export function targetOf(body) {
  switch (body.kind) {
    case 'bill': return 'bill:' + String(body.saved_bill_id ?? '');
    case 'family': return 'payee:' + String(body.payee_id ?? '');
    case 'scan': return 'scan:' + String(body.scan_id ?? '');
    case 'merchant': return 'merchant:' + String(body.merchant_id ?? '');
    case 'recharge': return 'plan:' + String(body.plan_id ?? '') + ':' + String(body.recharge_number ?? '').replace(/\D/g, '').slice(-10);
    default: return '';
  }
}

export async function issueChallenge(userId, deviceId, body = {}) {
  if (!KINDS.includes(body.kind)) throw new HttpError(400, 'bad_kind');
  const amountPaise = Number(body.amount_paise);
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) throw new HttpError(400, 'bad_amount');
  const target = targetOf(body);
  if (/:$|::/.test(target)) throw new HttpError(400, 'bad_target');
  const nonce = randomBytes(24).toString('base64url');
  const expiresAt = new Date(Date.now() + CHALLENGE_MS);
  await query('INSERT INTO pay_challenges (user_id, device_id, kind, target, amount_paise, nonce_hash, expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7)',
    [userId, deviceId, body.kind, target, amountPaise, hash(nonce), expiresAt]);
  return { challenge: nonce, expiresAt: expiresAt.toISOString() };
}

// Inside createOrder's transaction. Marks the challenge used only when the order is really made (the caller's
// transaction rolls back otherwise), so a refused payment can be tried again with the same challenge.
export async function useChallenge(c, userId, deviceId, body, nonce) {
  if (typeof nonce !== 'string' || nonce.length < 20 || nonce.length > 80) throw new HttpError(400, 'no_challenge', 'Please hear the amount again and say yes.');
  const ch = (await c.query('SELECT * FROM pay_challenges WHERE nonce_hash = $1 FOR UPDATE', [hash(nonce)])).rows[0];
  // One answer for every mismatch: the client learns nothing about which part was wrong.
  const bad = () => new HttpError(409, 'challenge_mismatch', 'Please hear the amount again and say yes.');
  if (!ch || String(ch.user_id) !== String(userId) || String(ch.device_id) !== String(deviceId)) throw bad();
  if (ch.kind !== body.kind || ch.target !== targetOf(body) || Number(ch.amount_paise) !== Number(body.amount_paise)) throw bad();
  if (ch.used_at) throw new HttpError(409, 'challenge_used', 'Please hear the amount again and say yes.');
  if (new Date(ch.expires_at).getTime() < Date.now()) throw new HttpError(409, 'challenge_expired', 'Please hear the amount again and say yes.');
  return { id: ch.id, issuedAt: ch.created_at, markUsed: orderId => c.query('UPDATE pay_challenges SET used_at = now(), order_id = $1 WHERE id = $2', [orderId, ch.id]) };
}
