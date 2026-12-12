// Append-only audit log with a hash chain. Never put keys, OTPs, PINs, audio or transcripts in detail.
import { createHash } from 'node:crypto';

export async function audit(client, actorId, action, target, detail = {}) {
  await client.query('LOCK TABLE audit_log IN SHARE ROW EXCLUSIVE MODE');
  const prev = (await client.query('SELECT hash FROM audit_log ORDER BY id DESC LIMIT 1')).rows[0]?.hash || '';
  const at = new Date().toISOString();
  const hash = createHash('sha256').update([prev, actorId ?? '', action, target ?? '', JSON.stringify(detail), at].join('|')).digest('hex');
  await client.query('INSERT INTO audit_log (actor_id, action, target, detail, created_at, prev_hash, hash) VALUES ($1,$2,$3,$4,$5,$6,$7)', [actorId, action, target, detail, at, prev, hash]);
}
