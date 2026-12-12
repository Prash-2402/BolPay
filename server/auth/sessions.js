// Users, devices and refresh-token sessions (hashed, bound to a device, rotated on use).
import { query, tx } from '../db/pool.js';
import { signAccess, newRefresh, hashToken, REFRESH_MS } from './tokens.js';
import { HttpError } from '../http/errors.js';
import { audit } from '../audit/audit.js';

export async function signIn(phone, deviceName) {
  return tx(async c => {
    let user = (await c.query('SELECT id FROM users WHERE phone = $1 AND deleted_at IS NULL', [phone])).rows[0];
    const isNew = !user;
    if (!user) {
      user = (await c.query('INSERT INTO users (phone) VALUES ($1) RETURNING id', [phone])).rows[0];
      await c.query('INSERT INTO profiles (user_id) VALUES ($1)', [user.id]);
    }
    const device = (await c.query('INSERT INTO devices (user_id, name, last_seen_at) VALUES ($1, $2, now()) RETURNING id', [user.id, String(deviceName || 'phone').slice(0, 60)])).rows[0];
    const refresh = newRefresh();
    await c.query('INSERT INTO sessions (user_id, device_id, refresh_hash, expires_at) VALUES ($1, $2, $3, $4)', [user.id, device.id, hashToken(refresh), new Date(Date.now() + REFRESH_MS)]);
    await audit(c, user.id, isNew ? 'user.created' : 'device.added', 'device:' + device.id, {});
    return { access: signAccess(user.id, device.id), refresh, userId: String(user.id), isNew };
  });
}

export async function refreshSession(refresh) {
  return tx(async c => {
    const s = (await c.query('SELECT id, user_id, device_id FROM sessions WHERE refresh_hash = $1 AND revoked_at IS NULL AND expires_at > now() FOR UPDATE', [hashToken(String(refresh || ''))])).rows[0];
    if (!s) throw new HttpError(401, 'signed_out', 'Please sign in again.');
    const next = newRefresh();
    await c.query('UPDATE sessions SET refresh_hash = $1, expires_at = $2 WHERE id = $3', [hashToken(next), new Date(Date.now() + REFRESH_MS), s.id]);
    await c.query('UPDATE devices SET last_seen_at = now() WHERE id = $1', [s.device_id]);
    return { access: signAccess(s.user_id, s.device_id), refresh: next };
  });
}

export async function signOut(deviceId) {
  await query('UPDATE sessions SET revoked_at = now() WHERE device_id = $1 AND revoked_at IS NULL', [deviceId]);
}

export async function signOutEverywhere(userId) {
  await query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [userId]);
}
