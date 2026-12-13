import { query } from '../db/pool.js';
import { HttpError } from '../http/errors.js';

const LANGS = ['en', 'hi', 'kn', 'ta', 'bn', 'ml', 'mr', 'te'];

export async function getMe(userId) {
  const { rows } = await query(`SELECT u.id, u.phone, p.name, p.lang, p.voice_id, p.voice_speed, p.text_size, p.simple_mode, p.mode, p.regional_numbers,
    p.payments_stopped_at, p.daily_limit_paise, p.per_payment_limit_paise, p.approver_limit_paise
    FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.id = $1 AND u.deleted_at IS NULL`, [userId]);
  if (!rows[0]) throw new HttpError(401, 'signed_out', 'Please sign in again.');
  const r = rows[0];
  return {
    user: { id: String(r.id), phone: r.phone },
    profile: { name: r.name, lang: r.lang, voiceId: r.voice_id, voiceSpeed: r.voice_speed, textSize: r.text_size, simpleMode: r.simple_mode, mode: r.mode, regionalNumbers: r.regional_numbers },
    safety: { paymentsStopped: Boolean(r.payments_stopped_at), dailyLimitPaise: r.daily_limit_paise, perPaymentLimitPaise: r.per_payment_limit_paise, approverLimitPaise: r.approver_limit_paise },
    serverMode: { payments: process.env.PAYMENT_PROVIDER || 'demo', bills: process.env.BILL_PROVIDER || 'demo',
      realMoney: process.env.PAYMENT_PROVIDER === 'cashfree' && process.env.CASHFREE_ENV === 'production' }
  };
}

export async function updateProfile(userId, body) {
  const sets = []; const vals = [];
  const put = (col, v) => { vals.push(v); sets.push(col + ' = $' + vals.length); };
  if (body.name !== undefined) put('name', String(body.name).trim().slice(0, 40));
  if (body.lang !== undefined) { if (!LANGS.includes(body.lang)) throw new HttpError(400, 'bad_lang'); put('lang', body.lang); }
  if (body.voiceId !== undefined) put('voice_id', String(body.voiceId).slice(0, 400));
  if (body.voiceSpeed !== undefined) { if (!['slow', 'normal'].includes(body.voiceSpeed)) throw new HttpError(400, 'bad_speed'); put('voice_speed', body.voiceSpeed); }
  if (body.textSize !== undefined) { const n = Number(body.textSize); if (![1, 2, 3].includes(n)) throw new HttpError(400, 'bad_size'); put('text_size', n); }
  if (body.regionalNumbers !== undefined) put('regional_numbers', Boolean(body.regionalNumbers));
  if (body.simpleMode !== undefined) put('simple_mode', Boolean(body.simpleMode));
  if (body.mode !== undefined) { if (!['elder', 'helper'].includes(body.mode)) throw new HttpError(400, 'bad_mode'); put('mode', body.mode); }
  if (sets.length) { vals.push(userId); await query('UPDATE profiles SET ' + sets.join(', ') + ' WHERE user_id = $' + vals.length, vals); }
  return getMe(userId);
}

export async function setPushToken(deviceId, token) {
  await query('UPDATE devices SET push_token = $1 WHERE id = $2', [String(token || '').slice(0, 200), deviceId]);
}
