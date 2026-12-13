// Bill reminders the person sets (features README, feature 2). User-entered: BolPay does not check them with a
// biller, and "done" only means the person said so. Reminders open the normal payment flow; nothing is paid here.
import { query } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import { notify } from '../notify/notify.js';
import { dueDate, reminderStatus, sendToday, indiaToday } from '../../shared/reminders.js';

const MAX = 30;
const CATEGORIES = ['electricity', 'water', 'gas', 'mobile', 'broadband', 'dth', 'lpg', 'insurance', 'tax', 'rent', 'other'];
const COLS = `id, user_id, title, category, day_of_month, to_char(once_date, 'YYYY-MM-DD') AS once_date, lead_days, paused_at, saved_bill_id,
  to_char(last_sent_for, 'YYYY-MM-DD') AS last_sent_for, to_char(done_for, 'YYYY-MM-DD') AS done_for,
  EXISTS (SELECT 1 FROM orders o WHERE o.saved_bill_id = user_reminders.saved_bill_id AND o.state = 'BILL_CONFIRMED') AS paid`;

function clean(body, partial = false) {
  const out = {};
  if (!partial || body.title !== undefined) {
    out.title = String(body.title || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);
    if (out.title.length < 2) throw new HttpError(400, 'bad_title', 'Please give the reminder a name.');
  }
  if (!partial || body.category !== undefined) out.category = CATEGORIES.includes(body.category) ? body.category : null;
  if (!partial || body.day_of_month !== undefined || body.once_date !== undefined) {
    const day = body.day_of_month == null ? null : Number(body.day_of_month);
    const once = body.once_date == null ? null : String(body.once_date);
    if ((day == null) === (once == null)) throw new HttpError(400, 'bad_date', 'Please choose a day of the month or one date.');
    if (day != null && !(Number.isInteger(day) && day >= 1 && day <= 28)) throw new HttpError(400, 'bad_date', 'Please choose a day from 1 to 28.');
    if (once != null && (!/^\d{4}-\d{2}-\d{2}$/.test(once) || once < indiaToday() || isNaN(Date.parse(once)))) throw new HttpError(400, 'bad_date', 'Please choose a date from today on.');
    out.day_of_month = day; out.once_date = once;
  }
  if (!partial || body.lead_days !== undefined) {
    const lead = Number(body.lead_days ?? 1);
    if (!Number.isInteger(lead) || lead < 0 || lead > 7) throw new HttpError(400, 'bad_lead', 'Please choose 0 to 7 days before.');
    out.lead_days = lead;
  }
  return out;
}
const shown = (r, today = indiaToday()) => ({ id: String(r.id), title: r.title, category: r.category, dayOfMonth: r.day_of_month, onceDate: r.once_date,
  leadDays: r.lead_days, dueDate: dueDate(r, today), status: r.paid ? 'done' : reminderStatus(r, today), userEntered: true, savedBillId: r.saved_bill_id && String(r.saved_bill_id), paid: Boolean(r.paid) });
const mine = async (userId, id) => {
  const r = (await query(`SELECT ${COLS} FROM user_reminders WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`, [id, userId])).rows[0];
  if (!r) throw new HttpError(404, 'not_found');
  return r;
};

export async function listReminders(userId) {
  const today = indiaToday();
  const { rows } = await query(`SELECT ${COLS} FROM user_reminders WHERE user_id = $1 AND deleted_at IS NULL ORDER BY id`, [userId]);
  // A one-time reminder that is done and in the past is finished; it is no longer listed.
  return rows.filter(r => !(r.once_date && r.done_for === r.once_date && r.once_date < today)).map(r => shown(r, today))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

// savedBillId: the scanned bill this is for; only the server sets it.
export async function createReminder(userId, body, savedBillId = null) {
  const v = clean(body || {});
  const n = (await query('SELECT count(*)::int AS n FROM user_reminders WHERE user_id = $1 AND deleted_at IS NULL', [userId])).rows[0].n;
  if (n >= MAX) throw new HttpError(400, 'too_many', 'You can keep up to 30 reminders.');
  const r = (await query(`INSERT INTO user_reminders (user_id, title, category, day_of_month, once_date, lead_days, saved_bill_id) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING ${COLS}`,
    [userId, v.title, v.category, v.day_of_month, v.once_date, v.lead_days, savedBillId])).rows[0];
  return shown(r);
}

export async function updateReminder(userId, id, body) {
  await mine(userId, id);
  const v = clean(body || {}, true);
  const keys = Object.keys(v);
  if (!keys.length) throw new HttpError(400, 'nothing_to_change');
  // A new date starts fresh: it may be sent again and is not done.
  const dateChanged = keys.includes('day_of_month');
  const sets = keys.map((k, i) => k + ' = $' + (i + 3)).concat(dateChanged ? ['last_sent_for = NULL', 'done_for = NULL'] : []);
  const r = (await query(`UPDATE user_reminders SET ${sets.join(', ')} WHERE id = $1 AND user_id = $2 RETURNING ${COLS}`, [id, userId, ...keys.map(k => v[k])])).rows[0];
  return shown(r);
}

export async function setReminderState(userId, id, action) {
  const r = await mine(userId, id);
  if (action === 'pause') await query('UPDATE user_reminders SET paused_at = now() WHERE id = $1', [id]);
  else if (action === 'resume') await query('UPDATE user_reminders SET paused_at = NULL WHERE id = $1', [id]);
  else if (action === 'done') await query('UPDATE user_reminders SET done_for = $2 WHERE id = $1', [id, dueDate(r, indiaToday())]);
  else if (action === 'delete') await query('UPDATE user_reminders SET deleted_at = now() WHERE id = $1', [id]);
  else throw new HttpError(400, 'bad_action');
  return { ok: true };
}

// Daily at 9:00 India time (scheduler.js). Sent once per due date. The notice names only what the person called
// the reminder, never an amount or account number, so a locked phone shows nothing private.
export async function sendUserReminders(c, today = indiaToday()) {
  const { rows } = await c.query(`SELECT ${COLS} FROM user_reminders WHERE deleted_at IS NULL AND paused_at IS NULL`);
  let sent = 0;
  for (const r of rows) {
    if (!sendToday(r, today)) continue;
    const due = dueDate(r, today);
    const claimed = await c.query('UPDATE user_reminders SET last_sent_for = $2 WHERE id = $1 AND last_sent_for IS DISTINCT FROM $2 RETURNING id', [r.id, due]);
    if (!claimed.rows.length) continue; // another server copy sent it
    await notify(r.user_id, 'user_reminder', 'Bill reminder', 'A bill reminder you set is due. Open BolPay to see it.', { reminderId: String(r.id) }).catch(() => {});
    sent++;
  }
  return sent;
}
