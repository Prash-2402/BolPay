// Fixed-window rate limit stored in Postgres, so restarts do not reset counts.
import { query } from './pool.js';

// Returns true when this hit is allowed.
export async function hit(key, windowMs, max) {
  const start = new Date(Math.floor(Date.now() / windowMs) * windowMs);
  const { rows } = await query(
    `INSERT INTO rate_limits (key, window_start, count) VALUES ($1, $2, 1)
     ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limits.count + 1
     RETURNING count`, [key, start]);
  return rows[0].count <= max;
}

export async function purgeOld(olderThanMs = 2 * 86400000) {
  await query('DELETE FROM rate_limits WHERE window_start < $1', [new Date(Date.now() - olderThanMs)]);
}
