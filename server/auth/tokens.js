// Access tokens: base64url(payload).HMAC-SHA256, 15 minutes. Refresh tokens: random, stored hashed.
import { createHmac, randomBytes, createHash, timingSafeEqual } from 'node:crypto';

let secret = process.env.APP_SECRET;
if (!secret) {
  secret = randomBytes(32).toString('hex');
  console.warn('APP_SECRET not set: using a random one, so sign-ins end when the server restarts.');
}

export const ACCESS_MS = 15 * 60 * 1000;
export const REFRESH_MS = 30 * 86400000;

const b64 = buf => Buffer.from(buf).toString('base64url');
const sign = data => createHmac('sha256', secret).update(data).digest('base64url');

export function signAccess(userId, deviceId, now = Date.now()) {
  const body = b64(JSON.stringify({ u: userId, d: deviceId, exp: now + ACCESS_MS }));
  return body + '.' + sign(body);
}

export function verifyAccess(token, now = Date.now()) {
  if (typeof token !== 'string') return null;
  const [body, mac] = token.split('.');
  if (!body || !mac) return null;
  const expected = Buffer.from(sign(body)); const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return p.exp > now ? { userId: String(p.u), deviceId: String(p.d) } : null;
  } catch { return null; }
}

// Signs short opaque tokens for QR invites.
export function signValue(value) { return sign('v:' + value); }

export function newRefresh() { return randomBytes(32).toString('base64url'); }
export function hashToken(token) { return createHash('sha256').update(token).digest('hex'); }
export function maskPhone(phone) { const s = String(phone || ''); return s.length < 6 ? 'xx' : s.slice(0, 2) + 'x'.repeat(s.length - 4) + s.slice(-2); }
