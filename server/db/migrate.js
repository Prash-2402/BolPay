// Applies server/db/migrations/*.sql in name order, once each. Run with `npm run migrate`.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { tx, query, closePool } from './pool.js';

const dir = fileURLToPath(new URL('./migrations/', import.meta.url));

export async function migrate(log = console.log) {
  await query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
  const done = new Set((await query('SELECT name FROM schema_migrations')).rows.map(r => r.name));
  const files = (await readdir(dir)).filter(f => f.endsWith('.sql')).sort();
  for (const name of files) {
    if (done.has(name)) continue;
    const sql = await readFile(dir + name, 'utf8');
    await tx(async client => {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
    });
    log('applied', name);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  migrate().then(() => closePool()).catch(async error => { console.error('migration failed:', error.message); await closePool(); process.exit(1); });
}
