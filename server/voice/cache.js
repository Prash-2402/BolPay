// Keeps each spoken line so it is generated once. Only the app's own checked lines reach here.
// Uses the voice_cache table when there is a database, and a small in-memory store as well.
import { createHash } from 'node:crypto';
import { hasDb, query } from '../db/pool.js';

const MAX = 300;
const memory = new Map();
export const voiceKey = (engine, lang, text) => createHash('sha256').update([engine, lang, text].join('|')).digest('hex');
const remember = (key, audio) => { memory.set(key, audio); if (memory.size > MAX) memory.delete(memory.keys().next().value); };

export async function cachedVoice(key) {
  if (memory.has(key)) return memory.get(key);
  if (!hasDb()) return null;
  const row = (await query('SELECT bytes FROM voice_cache WHERE key = $1', [key]).catch(() => ({ rows: [] }))).rows[0];
  if (row) remember(key, row.bytes);
  return row?.bytes ?? null;
}
export async function saveVoice(key, engine, audio) {
  remember(key, audio);
  if (hasDb()) await query('INSERT INTO voice_cache (key, voice_id, mime, bytes) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [key, engine, 'audio/wav', audio]).catch(() => {});
}
