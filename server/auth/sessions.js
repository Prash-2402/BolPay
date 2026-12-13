// Users, devices and refresh-token sessions (hashed, bound to a device, rotated on use).
import { query, tx } from '../db/pool.js';
import { signAccess, newRefresh, hashToken, REFRESH_MS } from './tokens.js';
import { HttpError } from '../http/errors.js';
import { notifyFamily } from '../notify/notify.js';
import { audit } from '../audit/audit.js';

// deviceKey is the secret this phone was given the first time; with it the phone keeps its place (and its age).
export async function signIn(phone, deviceName, deviceKey) {
  const done = await tx(async c => {
    let user = (await c.query('SELECT id FROM users WHERE phone = $1 AND deleted_at IS NULL', [phone])).rows[0];
    const isNew = !user;
    if (!user) {
      user = (await c.query('INSERT INTO users (phone) VALUES ($1) RETURNING id', [phone])).rows[0];
      await c.query('INSERT INTO profiles (user_id) VALUES ($1)', [user.id]);
    }
    const known = deviceKey ? (await c.query('UPDATE devices SET last_seen_at = now() WHERE user_id = $1 AND key_hash = $2 AND revoked_at IS NULL RETURNING id', [user.id, hashToken(String(deviceKey))])).rows[0] : null;
    const key = known ? String(deviceKey) : newRefresh();
    const device = known ?? (await c.query('INSERT INTO devices (user_id, name, key_hash, last_seen_at) VALUES ($1, $2, $3, now()) RETURNING id', [user.id, String(deviceName || 'phone').slice(0, 60), hashToken(key)])).rows[0];
    const refresh = newRefresh();
    await c.query('INSERT INTO sessions (user_id, device_id, refresh_hash, expires_at) VALUES ($1, $2, $3, $4)', [user.id, device.id, hashToken(refresh), new Date(Date.now() + REFRESH_MS)]);
    await audit(c, user.id, isNew ? 'user.created' : known ? 'device.signed_in' : 'device.added', 'device:' + device.id, {});
    return { access: signAccess(user.id, device.id), refresh, userId: String(user.id), isNew, deviceKey: key, newPhone: !known && !isNew };
  });
  // There is no waiting time on a new phone, so family hears about it straight away (rule 18).
  if (done.newPhone) await notifyFamily(done.userId, 'new_phone', 'BolPay was opened on a new phone', 'If your family member did not do this, call them now.').catch(() => {});
  return done;
}

export async function refreshSession(refresh) {
  return tx(async c => {
    const s = (await c.query('SELECT id, user_id, device_id FROM sessions WHERE refresh_hash = $1 AND revoked_at IS NULL AND expires_at > now() FOR UPDATE', [hashToken(String(refresh || ''))])).rows[0];
    if (!s) throw new HttpError(401, 'signed_out', 'Please sign in again.');
    const next = newRefresh();
    await c.query('UPDATE sessions SET refresh_hash = $1, expires_at = $2 WHERE id = $3', [hashToken(next), new Date(Date.now() + REFRESH_MS), s.id]);
    await c.query('UPDATE devices SET last_seen_at = now() WHERE id = $1', [s.device_id]);
    // Phones signed in before device keys existed get theirs now.
    const key = newRefresh();
    const given = (await c.query('UPDATE devices SET key_hash = $1 WHERE id = $2 AND key_hash IS NULL RETURNING id', [hashToken(key), s.device_id])).rows.length;
    return { access: signAccess(s.user_id, s.device_id), refresh: next, ...(given ? { deviceKey: key } : {}) };
  });
}

export async function signOut(deviceId) {
  await query('UPDATE sessions SET revoked_at = now() WHERE device_id = $1 AND revoked_at IS NULL', [deviceId]);
}

export async function signOutEverywhere(userId) {
  await query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [userId]);
}
