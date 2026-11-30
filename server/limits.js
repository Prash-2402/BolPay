// Protects the paid AI services with an access code, a per-visitor limit and a daily cap.
// Counts are kept in memory, so they start again whenever the server restarts.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const COOKIE = 'bolpay_session';
export const MIN_CODE_LENGTH = 12;
const MINUTE = 60 * 1000;
export const SESSION_MS = 12 * 60 * MINUTE;
const MAX_WRONG_CODES_PER_MINUTE = 60;
const MAX_VISITORS = 5000;

// Uses the default for anything that is not a whole number. 0 is allowed and turns AI off.
export function readLimit(value, fallback) {
  const text = String(value ?? '').trim();
  return /^\d{1,7}$/.test(text) ? Number(text) : fallback;
}

const digest = text => createHash('sha256').update(text).digest();
const sameText = (a, b) => timingSafeEqual(digest(a), digest(b));
// The daily cap resets at midnight in India.
const indianDay = time => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(time);

export function createLimits({ code = '', perMinute, perDay, now = Date.now }) {
  const visitors = new Map();
  let day = '', usedToday = 0;
  let wrongCodes = 0, wrongCodesReset = 0;
  // Sessions are signed instead of stored, so they still work after a restart.
  // Changing the access code ends them all.
  const sign = text => createHmac('sha256', 'bolpay-session:' + code).update(text).digest('base64url');

  function startDay() {
    const today = indianDay(now());
    if (today !== day) { day = today; usedToday = 0; }
  }

  return {
    needsCode: Boolean(code),

    // Returns { token }, or { error } if the code is wrong or there were too many wrong attempts.
    unlock(attempt) {
      if (now() >= wrongCodesReset) { wrongCodes = 0; wrongCodesReset = now() + MINUTE; }
      // Once the limit is reached, even the right code is refused, so nobody can keep guessing.
      if (wrongCodes >= MAX_WRONG_CODES_PER_MINUTE) return { error: 'too_many_attempts' };
      if (!code || typeof attempt !== 'string' || attempt.length > 200 || !sameText(attempt.trim(), code)) {
        wrongCodes++;
        return { error: 'wrong_code' };
      }
      const payload = randomBytes(12).toString('base64url') + '.' + (now() + SESSION_MS);
      return { token: payload + '.' + sign(payload) };
    },

    // Returns the visitor's id if their session cookie is valid, or null.
    sessionId(cookieHeader = '') {
      const pair = cookieHeader.split(';').map(part => part.trim()).find(part => part.startsWith(COOKIE + '='));
      const [id, expires, signature, ...extra] = (pair?.slice(COOKIE.length + 1) ?? '').split('.');
      if (!code || !id || !signature || extra.length || !/^\d+$/.test(expires)) return null;
      return sameText(signature, sign(id + '.' + expires)) && Number(expires) > now() ? id : null;
    },

    // Counts one request from a visitor. Returns false once they reach their limit for the minute.
    allowVisitor(id) {
      const time = now();
      let visitor = visitors.get(id);
      if (!visitor || time >= visitor.resetAt) {
        if (visitors.size >= MAX_VISITORS) {
          for (const [key, value] of visitors) if (time >= value.resetAt) visitors.delete(key);
          if (visitors.size >= MAX_VISITORS && !visitors.has(id)) return false;
        }
        visitor = { count: 0, resetAt: time + MINUTE };
        visitors.set(id, visitor);
      }
      if (visitor.count >= perMinute) return false;
      visitor.count++;
      return true;
    },

    dailyLimitReached() { startDay(); return usedToday >= perDay; },

    // Counts one real call to an AI service. Returns false, without counting it, once the cap is reached.
    takeDaily() {
      startDay();
      if (usedToday >= perDay) return false;
      usedToday++;
      return true;
    }
  };
}
