// notify(userId, kind, data): stores a notification and pushes it (PUSH_PROVIDER=log prints only).
import { query } from '../db/pool.js';
import * as expo from './providers/expo.js';

async function push(tokens, title, body, data) {
  const name = process.env.PUSH_PROVIDER || 'log';
  if (name === 'log') { console.log('[push]', title, '->', tokens.length, 'device(s)'); return; }
  if (name !== 'expo') throw new Error('PUSH_PROVIDER ' + name + ' is not set up');
  const { dead } = await expo.sendPush(tokens, title, body, data);
  if (dead.length) await query('UPDATE devices SET push_token = NULL WHERE push_token = ANY($1)', [dead]);
}

export async function notify(userId, kind, title, body, data = {}) {
  await query('INSERT INTO notifications (user_id, kind, title, body, data, sent_at) VALUES ($1,$2,$3,$4,$5, now())', [userId, kind, title, body, data]);
  const tokens = (await query('SELECT push_token FROM devices WHERE user_id = $1 AND revoked_at IS NULL AND push_token IS NOT NULL', [userId])).rows.map(r => r.push_token);
  if (tokens.length) await push(tokens, title, body, data).catch(e => console.error('push failed:', e.message));
}

// Family fan-out: every confirmed member whose role allows this kind.
export async function notifyFamily(elderId, kind, title, body, data = {}) {
  const { rows } = await query('SELECT member_id FROM family_links WHERE elder_id = $1 AND consent_at IS NOT NULL AND revoked_at IS NULL', [elderId]);
  for (const r of rows) await notify(r.member_id, kind, title, body, data);
}

export async function listNotifications(userId) {
  const { rows } = await query('SELECT id, kind, title, body, data, sent_at, read_at FROM notifications WHERE user_id = $1 ORDER BY id DESC LIMIT 50', [userId]);
  return rows.map(r => ({ ...r, id: String(r.id) }));
}
