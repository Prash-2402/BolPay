// Rule 16: stop all payments. Unlock needs a fresh OTP and a 1-hour wait (Default).
import { query, tx } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import { audit } from '../audit/audit.js';

export const UNLOCK_WAIT_MS = 3600000;

export async function stopAll(userId) {
  await tx(async c => {
    await c.query('UPDATE profiles SET payments_stopped_at = COALESCE(payments_stopped_at, now()) WHERE user_id = $1', [userId]);
    await audit(c, userId, 'payments.stopped', 'user:' + userId, {});
  });
  return getSafety(userId);
}

export async function getSafety(userId) {
  const p = (await query('SELECT payments_stopped_at, daily_limit_paise, per_payment_limit_paise, approver_limit_paise FROM profiles WHERE user_id = $1', [userId])).rows[0];
  return { paymentsStoppedAt: p.payments_stopped_at, dailyLimitPaise: p.daily_limit_paise && Number(p.daily_limit_paise),
    perPaymentLimitPaise: p.per_payment_limit_paise && Number(p.per_payment_limit_paise), approverLimitPaise: p.approver_limit_paise && Number(p.approver_limit_paise) };
}

export async function setLimits(userId, body) {
  const v = x => x == null ? null : (Number.isSafeInteger(Number(x)) && Number(x) > 0 ? Number(x) : (() => { throw new HttpError(400, 'bad_limit'); })());
  await tx(async c => {
    await c.query('UPDATE profiles SET daily_limit_paise = $1, per_payment_limit_paise = $2, approver_limit_paise = $3 WHERE user_id = $4', [v(body.dailyLimitPaise), v(body.perPaymentLimitPaise), v(body.approverLimitPaise), userId]);
    await audit(c, userId, 'limits.changed', 'user:' + userId, {});
  });
  return getSafety(userId);
}

// Caller must have verified a fresh OTP (and fingerprint on the device).
export async function unlock(userId) {
  const p = (await query('SELECT payments_stopped_at FROM profiles WHERE user_id = $1', [userId])).rows[0];
  if (!p.payments_stopped_at) return getSafety(userId);
  if (Date.now() - new Date(p.payments_stopped_at).getTime() < UNLOCK_WAIT_MS) throw new HttpError(403, 'unlock_wait', 'Payments can be turned back on one hour after stopping.');
  await tx(async c => {
    await c.query('UPDATE profiles SET payments_stopped_at = NULL WHERE user_id = $1', [userId]);
    await audit(c, userId, 'payments.unlocked', 'user:' + userId, {});
  });
  return getSafety(userId);
}
