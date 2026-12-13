// One tick per minute. Each job holds a Postgres advisory lock so two server copies never double-run (9.4).
import { getPool, hasDb } from '../db/pool.js';
import { notify } from '../notify/notify.js';
import { purgeOld } from '../db/rate-limits.js';
import { pollPending } from '../payments/orders.js';
import { sendUserReminders } from './user-reminders.js';

const LOCKS = { reminders: 7101, expire: 7102, purge: 7103, checkins: 7104, poll: 7105, userReminders: 7106 };

async function withLock(id, fn) {
  const c = await getPool().connect();
  try {
    const got = (await c.query('SELECT pg_try_advisory_lock($1) AS ok', [id])).rows[0].ok;
    if (!got) return;
    try { await fn(c); } finally { await c.query('SELECT pg_advisory_unlock($1)', [id]); }
  } finally { c.release(); }
}

function istNow(now = new Date()) { const d = new Date(now.getTime() + 5.5 * 3600000); return { h: d.getUTCHours(), m: d.getUTCMinutes() }; }

// Bill reminders 3 days and 1 day before due, at 9:00 IST. Scanned bills have their own reminder (user-reminders.js).
async function billReminders(c) {
  const { rows } = await c.query(`SELECT s.user_id, s.id, b.name, f.amount_paise, f.due_date FROM saved_bills s JOIN billers b ON b.id = s.biller_id
    JOIN LATERAL (SELECT * FROM bill_fetches WHERE saved_bill_id = s.id ORDER BY id DESC LIMIT 1) f ON true
    WHERE s.deleted_at IS NULL AND b.provider <> 'scanned' AND f.due_date - (now() AT TIME ZONE 'Asia/Kolkata')::date IN (1, 3)
      AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.saved_bill_id = s.id AND o.state = 'BILL_CONFIRMED' AND o.created_at > now() - interval '20 days')
      AND NOT EXISTS (SELECT 1 FROM reminders r WHERE r.saved_bill_id = s.id AND r.kind = 'due' AND r.sent_at > now() - interval '20 hours')`);
  for (const r of rows) {
    await c.query("INSERT INTO reminders (user_id, saved_bill_id, kind, remind_at, sent_at) VALUES ($1,$2,'due',now(),now())", [r.user_id, r.id]);
    await notify(r.user_id, 'reminder', 'Bill due soon', r.name + ' bill is due on ' + r.due_date.toISOString().slice(0, 10), { savedBillId: String(r.id) });
  }
}

// Orders stuck before payment expire after 24 h.
async function expireOrders(c) {
  const { rows } = await c.query(`SELECT id, state FROM orders WHERE state IN ('CREATED','AWAITING_SECOND_APPROVAL','APPROVED','UPI_PENDING') AND created_at < now() - interval '24 hours' LIMIT 100`);
  for (const o of rows) {
    await c.query('BEGIN');
    try {
      await c.query("INSERT INTO payment_events (order_id, from_state, to_state, source) VALUES ($1,$2,'EXPIRED','poll')", [o.id, o.state]);
      await c.query("UPDATE orders SET state = 'EXPIRED' WHERE id = $1 AND state = $2", [o.id, o.state]);
      await c.query('COMMIT');
    } catch (e) { await c.query('ROLLBACK'); }
  }
}

async function purge(c) {
  await c.query("DELETE FROM otp_requests WHERE expires_at < now() - interval '1 day'");
  await c.query("DELETE FROM family_invites WHERE accepted_at IS NULL AND expires_at < now() - interval '1 day'");
  await c.query("DELETE FROM circle_invites WHERE expires_at < now() - interval '1 day'");
  await c.query("UPDATE media SET bytes = NULL WHERE expires_at < now() AND bytes IS NOT NULL");
  await purgeOld();
}

// Missed check-in alert to family at 20:00 IST for circle members who checked in yesterday but not today.
async function missedCheckins(c) {
  const { rows } = await c.query(`SELECT DISTINCT p.author_id AS user_id FROM posts p WHERE p.kind = 'checkin'
      AND (p.created_at AT TIME ZONE 'Asia/Kolkata')::date = (now() AT TIME ZONE 'Asia/Kolkata')::date - 1
      AND NOT EXISTS (SELECT 1 FROM posts q WHERE q.author_id = p.author_id AND q.kind = 'checkin' AND (q.created_at AT TIME ZONE 'Asia/Kolkata')::date = (now() AT TIME ZONE 'Asia/Kolkata')::date)`);
  for (const r of rows) {
    const fam = (await c.query('SELECT member_id FROM family_links WHERE elder_id = $1 AND consent_at IS NOT NULL AND revoked_at IS NULL', [r.user_id])).rows;
    for (const f of fam) await notify(f.member_id, 'missed_checkin', 'No check-in today', 'Your family member has not checked in today.', { elderId: String(r.user_id) });
  }
}

export async function tick(now = new Date()) {
  const { h, m } = istNow(now);
  if (h === 9 && m === 0) await withLock(LOCKS.reminders, billReminders);
  if (h === 9 && m === 0) await withLock(LOCKS.userReminders, c => sendUserReminders(c));
  if (h === 20 && m === 0) await withLock(LOCKS.checkins, missedCheckins);
  if (m % 10 === 0) await withLock(LOCKS.expire, expireOrders);
  await withLock(LOCKS.poll, () => pollPending());
  if (h === 3 && m === 30) await withLock(LOCKS.purge, purge);
}

export function startScheduler() {
  if (!hasDb()) return null;
  return setInterval(() => tick().catch(e => console.error('scheduler:', e.message)), 60000);
}
