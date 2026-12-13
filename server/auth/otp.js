// OTP: 6 digits, 5 min expiry, 5 attempts, resend after 30 s, per-phone and per-IP limits.
import { randomInt } from 'node:crypto';
import { query } from '../db/pool.js';
import { hit } from '../db/rate-limits.js';
import { hashToken } from './tokens.js';
import { HttpError } from '../http/errors.js';
import * as dev from './providers/dev.js';

const OTP_MS = 5 * 60 * 1000;
const RESEND_MS = 30 * 1000;
const MAX_ATTEMPTS = 5;

export function normalizePhone(input) {
  const digits = String(input || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
  if (!/^[6-9]\d{9}$/.test(digits)) throw new HttpError(400, 'bad_phone', 'Enter a 10-digit Indian mobile number.');
  return digits;
}

// OTP_TEST_NUMBERS=9999900001:123456,... (dev and sandbox only)
function testCode(phone) {
  if (process.env.OTP_PROVIDER && process.env.OTP_PROVIDER !== 'dev') return null;
  for (const pair of String(process.env.OTP_TEST_NUMBERS || '').split(',')) {
    const [p, c] = pair.trim().split(':');
    if (p === phone && /^\d{6}$/.test(c || '')) return c;
  }
  return null;
}

// OTP_PROVIDER=screen is for a demo website: the code is shown on the page, because no SMS is sent. Anyone can then sign in
// with any number, so it is refused as soon as real payments are on.
// Any path where real money or a real bill could move (E4). One of these on, and codes are never shown on screen.
export const realMoneyOn = () => process.env.CASHFREE_ENV === 'production' || (process.env.BILL_PROVIDER || 'demo') !== 'demo' ||
  (process.env.RECHARGE_PROVIDER || 'demo') !== 'demo';
const showsCode = () => {
  if (process.env.OTP_PROVIDER !== 'screen') return false;
  if (realMoneyOn()) throw new HttpError(503, 'key_not_set');
  return true;
};

function provider() {
  const name = process.env.OTP_PROVIDER || 'dev';
  if (name === 'dev') return dev;
  throw new HttpError(503, 'key_not_set', 'OTP provider ' + name + ' is not set up.');
}

export async function startOtp(phoneInput, ip) {
  const phone = normalizePhone(phoneInput), onScreen = showsCode();
  if (!(await hit('otp:ip:' + ip, 3600000, onScreen ? 200 : 20)) || !(await hit('otp:phone:' + phone, 3600000, 6))) throw new HttpError(429, 'limit_reached', 'Too many codes. Try again later.');
  const last = await query('SELECT id FROM otp_requests WHERE phone = $1 AND expires_at > $2 ORDER BY id DESC LIMIT 1', [phone, new Date(Date.now() + OTP_MS - RESEND_MS)]);
  if (last.rows.length) throw new HttpError(429, 'resend_wait', 'Please wait 30 seconds before asking for a new code.');
  const code = testCode(phone) || String(randomInt(0, 1000000)).padStart(6, '0');
  await query('INSERT INTO otp_requests (phone, code_hash, expires_at) VALUES ($1, $2, $3)', [phone, hashToken(phone + ':' + code), new Date(Date.now() + OTP_MS)]);
  if (onScreen) return { sent: true, code };
  if (!testCode(phone)) await provider().sendOtp(phone, code);
  return { sent: true };
}

// Returns the normalized phone when the code is right; throws otherwise.
export async function verifyOtp(phoneInput, code) {
  const phone = normalizePhone(phoneInput);
  const { rows } = await query('SELECT id, code_hash, attempts FROM otp_requests WHERE phone = $1 AND used_at IS NULL AND expires_at > now() ORDER BY id DESC LIMIT 1', [phone]);
  const row = rows[0];
  if (!row || row.attempts >= MAX_ATTEMPTS) throw new HttpError(400, 'otp_invalid', 'That code has expired. Ask for a new one.');
  if (row.code_hash !== hashToken(phone + ':' + String(code || ''))) {
    await query('UPDATE otp_requests SET attempts = attempts + 1 WHERE id = $1', [row.id]);
    throw new HttpError(400, 'otp_wrong', 'That code is not right.');
  }
  await query('UPDATE otp_requests SET used_at = now() WHERE id = $1', [row.id]);
  return phone;
}
