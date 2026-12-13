// Voice notes (≤60 s, sent as ≤1 MB base64) and photos (≤2 MB). STORAGE_PROVIDER=db keeps bytes in Postgres.
import { randomBytes } from 'node:crypto';
import { query } from '../db/pool.js';
import { HttpError } from '../http/errors.js';

const TYPES = { 'audio/m4a': 1048576, 'audio/mp4': 1048576, 'audio/aac': 1048576, 'audio/wav': 2097152, 'image/jpeg': 2097152, 'image/png': 2097152, 'image/webp': 2097152 };
const VOICE_KEEP_MS = 90 * 86400000; // Default retention
const VOICE_MAX_SECONDS = 60, SPARE_SECONDS = 3; // the phone stops at 60; its last second can run over a little

// Length of an .m4a in seconds, from its "mvhd" box (ISO 14496-12); null when there is none.
export function m4aSeconds(bytes) {
  const at = bytes.indexOf('mvhd', 0, 'latin1');
  if (at < 0) return null;
  const long = bytes[at + 4] === 1, scaleAt = at + 8 + (long ? 16 : 8);
  if (bytes.length < scaleAt + (long ? 12 : 8)) return null;
  const scale = bytes.readUInt32BE(scaleAt);
  return scale ? (long ? Number(bytes.readBigUInt64BE(scaleAt + 4)) : bytes.readUInt32BE(scaleAt + 4)) / scale : null;
}

export async function saveMedia(userId, { mime, data }) {
  if ((process.env.STORAGE_PROVIDER || 'db') !== 'db') throw new HttpError(503, 'key_not_set', 'Storage provider is not set up.');
  const max = TYPES[mime];
  if (!max) throw new HttpError(400, 'bad_type');
  const bytes = Buffer.from(String(data || ''), 'base64');
  if (!bytes.length || bytes.length > max) throw new HttpError(413, 'too_large');
  if (['audio/mp4', 'audio/m4a'].includes(mime)) {
    const seconds = bytes.toString('latin1', 4, 8) === 'ftyp' ? m4aSeconds(bytes) : null;
    if (seconds === null) throw new HttpError(400, 'bad_audio');
    if (seconds > VOICE_MAX_SECONDS + SPARE_SECONDS) throw new HttpError(400, 'too_long', 'A voice note can be up to 60 seconds.');
  }
  if (mime === 'audio/wav') { // from the website: 16 kHz, one channel, 16 bits
    const ok = bytes.length > 44 && bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WAVE', perSecond = ok ? bytes.readUInt32LE(28) : 0;
    if (!perSecond) throw new HttpError(400, 'bad_audio');
    if ((bytes.length - 44) / perSecond > VOICE_MAX_SECONDS + SPARE_SECONDS) throw new HttpError(400, 'too_long', 'A voice note can be up to 60 seconds.');
  }
  const key = randomBytes(16).toString('hex');
  const expires = mime.startsWith('audio/') ? new Date(Date.now() + VOICE_KEEP_MS) : null;
  await query('INSERT INTO media (key, owner_id, mime, bytes, size, expires_at) VALUES ($1,$2,$3,$4,$5,$6)', [key, userId, mime, bytes, bytes.length, expires]);
  return { media_key: key };
}

// Only the owner, or members of a circle where it was posted.
export async function readMedia(userId, key) {
  const { rows } = await query(`SELECT m.mime, m.bytes FROM media m WHERE m.key = $1 AND m.bytes IS NOT NULL AND (m.owner_id = $2 OR EXISTS (
      SELECT 1 FROM posts p JOIN circle_members cm ON cm.circle_id = p.circle_id
      WHERE p.media_key = m.key AND p.hidden_at IS NULL AND cm.user_id = $2 AND cm.left_at IS NULL))`, [key, userId]);
  if (!rows[0]) throw new HttpError(404, 'not_found');
  return rows[0];
}
