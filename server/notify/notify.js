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

// The person has seen it: only their own notice.
export async function markRead(userId, id) {
  await query('UPDATE notifications SET read_at = COALESCE(read_at, now()) WHERE id = $1 AND user_id = $2', [id, userId]);
  return { ok: true };
}

export async function listNotifications(userId) {
  // waiting: this person still has something to do about it.
  const { rows } = await query(`SELECT n.id, n.kind, n.title, n.body, n.data, n.sent_at, n.read_at, CASE n.kind
      WHEN 'pay_request' THEN EXISTS (SELECT 1 FROM pay_requests r WHERE r.id::text = n.data->>'requestId' AND r.state = 'open' AND r.created_at > now() - interval '7 days')
      WHEN 'approval' THEN EXISTS (SELECT 1 FROM orders o WHERE o.id::text = n.data->>'orderId' AND o.state = 'AWAITING_SECOND_APPROVAL')
      WHEN 'paid_for_you' THEN n.read_at IS NULL
      ELSE false END AS waiting
    FROM notifications n WHERE n.user_id = $1 ORDER BY n.id DESC LIMIT 50`, [userId]);
  return rows.map(r => ({ ...r, id: String(r.id) }));
}
