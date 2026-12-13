// AES-256-GCM for consumer numbers and VPAs (DATA_KEY: 32 bytes, base64).
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

let key = process.env.DATA_KEY ? Buffer.from(process.env.DATA_KEY, 'base64') : null;
if (!key || key.length !== 32) {
  if (process.env.DATA_KEY) throw new Error('DATA_KEY must be 32 bytes in base64.');
  key = randomBytes(32);
  console.warn('DATA_KEY not set: using a random one, so saved consumer numbers cannot be read after a restart.');
}

export function seal(text) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), data].map(b => b.toString('base64')).join('.');
}

export function open(sealed) {
  const [iv, tag, data] = String(sealed).split('.').map(s => Buffer.from(s, 'base64'));
  const d = createDecipheriv('aes-256-gcm', key, iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString('utf8');
}

// For lists: something sealed with an earlier key gives null, so one old entry cannot hide everything else. Paying always
// uses open(), which refuses.
export function tryOpen(sealed) { try { return open(sealed); } catch { return null; } }

export function mask(text) { const s = String(text); return s.length <= 4 ? '****' : '*'.repeat(s.length - 4) + s.slice(-4); }
