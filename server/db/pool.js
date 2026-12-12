// One shared Postgres pool. Without DATABASE_URL the server still starts (demo web app needs no database).
import pg from 'pg';

let pool = null;

export function hasDb() { return Boolean(process.env.DATABASE_URL); }

export function getPool() {
  if (!hasDb()) { const e = new Error('database not set'); e.code = 'db_not_set'; throw e; }
  if (!pool) pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DB_POOL_MAX || 10) });
  return pool;
}

export async function query(text, params) { return getPool().query(text, params); }

// Runs fn(client) inside one transaction; rolls back on any error.
export async function tx(fn) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function closePool() { if (pool) { await pool.end(); pool = null; } }
