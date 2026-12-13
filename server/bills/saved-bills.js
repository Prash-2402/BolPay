import { query, tx } from '../db/pool.js';
import { seal, tryOpen, mask } from '../crypto.js';
import { HttpError } from '../http/errors.js';
import { unusual } from '../../shared/billers.js';
import * as demo from './providers/demo.js';

export function billProvider() {
  const name = process.env.BILL_PROVIDER || 'demo';
  if (name === 'demo') return demo;
  throw new HttpError(503, 'key_not_set', 'Bill provider ' + name + ' is not set up.');
}

async function ensureBillers(c) {
  const p = billProvider();
  for (const b of p.listBillers()) {
    await c.query(`INSERT INTO billers (provider, provider_biller_id, name, category, verified) VALUES ($1,$2,$3,$4,$5)
      ON CONFLICT (provider, provider_biller_id) DO NOTHING`, [p.name, b.providerBillerId, b.name, b.category, b.verified]);
  }
}

// Demo mode: every new user starts with the four practice bills.
export async function seedDemoBills(userId) {
  if ((process.env.BILL_PROVIDER || 'demo') !== 'demo') return;
  await tx(async c => {
    await ensureBillers(c);
    const has = await c.query("SELECT 1 FROM saved_bills s JOIN billers b ON b.id = s.biller_id WHERE s.user_id = $1 AND b.provider = 'demo' LIMIT 1", [userId]);
    if (has.rows.length) return;
    const billers = (await c.query("SELECT id, provider_biller_id FROM billers WHERE provider = 'demo'")).rows;
    for (const b of billers) await c.query('INSERT INTO saved_bills (user_id, biller_id, consumer_ref, nickname, created_by) VALUES ($1,$2,$3,$4,$1)', [userId, b.id, seal('DEMO-' + b.provider_biller_id.toUpperCase()), b.provider_biller_id]);
  });
}

export async function listBillersFor(category, q) {
  await tx(ensureBillers);
  const { rows } = await query(`SELECT id, name, category, verified FROM billers WHERE provider = $1
    AND ($2::text IS NULL OR category = $2) AND ($3::text IS NULL OR name ILIKE '%' || $3 || '%') ORDER BY name LIMIT 50`, [billProvider().name, category || null, q || null]);
  return rows.map(r => ({ ...r, id: String(r.id) }));
}

// A bill read from a photo or PDF, after the person checked it. It can be paid only while bills are practice: BolPay cannot
// reach the real company, so real money must never be collected for it.
const SCANNED_KINDS = ['electricity', 'water', 'gas', 'other'];
const scannedOff = () => (process.env.BILL_PROVIDER || 'demo') !== 'demo';
export async function addScannedBill(userId, body = {}) {
  if (scannedOff()) throw new HttpError(503, 'not_ready', 'Real payments are not ready for this bill.');
  const category = SCANNED_KINDS.includes(body.kind) ? body.kind : 'other';
  const company = String(body.company || '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 60), ref = String(body.consumer_no || '').trim().slice(0, 40) || '-';
  const amount = Number(body.amount_paise), due = String(body.due_date || '');
  if (company.length < 2) throw new HttpError(400, 'bad_company', 'Please type the company name.');
  if (!Number.isSafeInteger(amount) || amount < 100 || amount > 10000000) throw new HttpError(400, 'bad_amount');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || Number.isNaN(Date.parse(due)) || new Date(due).toISOString().slice(0, 10) !== due) throw new HttpError(400, 'bad_date', 'Please type the last date from your bill.');
  return tx(async c => {
    await c.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]); // two quick taps save one bill
    // The company name was typed by this person, so the entry is theirs alone.
    const b = (await c.query(`INSERT INTO billers (provider, provider_biller_id, name, category, verified) VALUES ('scanned', $1, $2, $3, false)
      ON CONFLICT (provider, provider_biller_id) DO UPDATE SET name = excluded.name RETURNING id`, [userId + ':' + category + ':' + company.toLowerCase(), company, category])).rows[0];
    const same = (await c.query(`SELECT s.id, s.consumer_ref, EXISTS (SELECT 1 FROM orders o WHERE o.saved_bill_id = s.id AND o.state = 'BILL_CONFIRMED') AS paid FROM saved_bills s
      WHERE s.user_id = $1 AND s.biller_id = $2 AND s.deleted_at IS NULL AND EXISTS (SELECT 1 FROM bill_fetches f WHERE f.saved_bill_id = s.id AND f.due_date = $3)`, [userId, b.id, due])).rows.find(r => tryOpen(r.consumer_ref) === ref);
    if (same?.paid) throw new HttpError(409, 'already_paid', 'This bill is already paid or being paid.');
    const id = same?.id ?? (await c.query('INSERT INTO saved_bills (user_id, biller_id, consumer_ref, nickname, created_by) VALUES ($1,$2,$3,$4,$1) RETURNING id', [userId, b.id, seal(ref), company.slice(0, 40)])).rows[0].id;
    await c.query("INSERT INTO bill_fetches (saved_bill_id, amount_paise, due_date, provider_ref) VALUES ($1,$2,$3,'photo')", [id, amount, due]);
    return { id: String(id), isNew: !same };
  });
}
// What the person checked is the bill; it is read again only to keep the amount fresh for paying.
async function scannedFetch(savedBillId) {
  if (scannedOff()) throw new HttpError(503, 'not_ready', 'Real payments are not ready for this bill.');
  const f = (await query("SELECT amount_paise, to_char(due_date, 'YYYY-MM-DD') AS due FROM bill_fetches WHERE saved_bill_id = $1 ORDER BY id DESC LIMIT 1", [savedBillId])).rows[0];
  return f && { amountPaise: Number(f.amount_paise), dueDate: f.due, lastMonthPaise: null, customerName: null, providerRef: 'photo' };
}

// Elder or a helper linked to the elder (role helper/approver) may manage bills.
export async function canManage(actorId, ownerId) {
  if (String(actorId) === String(ownerId)) return true;
  const { rows } = await query("SELECT 1 FROM family_links WHERE elder_id = $1 AND member_id = $2 AND role IN ('helper','approver') AND consent_at IS NOT NULL AND revoked_at IS NULL", [ownerId, actorId]);
  return rows.length > 0;
}

export async function listBills(userId) {
  const { rows } = await query(`SELECT s.id, s.nickname, s.consumer_ref, b.provider = 'scanned' AS scanned, b.name AS biller, b.category, b.verified,
      f.amount_paise, f.due_date, f.fetched_at,
      (SELECT o.state FROM orders o WHERE o.saved_bill_id = s.id ORDER BY o.id DESC LIMIT 1) AS last_state
    FROM saved_bills s JOIN billers b ON b.id = s.biller_id
    LEFT JOIN LATERAL (SELECT * FROM bill_fetches WHERE saved_bill_id = s.id ORDER BY id DESC LIMIT 1) f ON true
    WHERE s.user_id = $1 AND s.deleted_at IS NULL ORDER BY f.due_date NULLS LAST, s.id`, [userId]);
  return rows.map(r => ({ id: String(r.id), nickname: r.nickname, biller: r.biller, category: r.category, verified: r.verified, scanned: r.scanned,
    consumer: mask(tryOpen(r.consumer_ref) ?? ''), amountPaise: r.amount_paise == null ? null : Number(r.amount_paise),
    dueDate: r.due_date, fetchedAt: r.fetched_at, lastState: r.last_state }));
}

export async function addBill(actorId, ownerId, { billerId, consumerRef, nickname }) {
  if (!(await canManage(actorId, ownerId))) throw new HttpError(403, 'not_allowed');
  const ref = String(consumerRef || '').trim();
  if (!ref || ref.length > 40) throw new HttpError(400, 'bad_consumer_ref');
  const { rows } = await query('INSERT INTO saved_bills (user_id, biller_id, consumer_ref, nickname, created_by) VALUES ($1,$2,$3,$4,$5) RETURNING id', [ownerId, billerId, seal(ref), String(nickname || '').slice(0, 40) || null, actorId]);
  return { id: String(rows[0].id) };
}

// Fresh fetch from the provider; this is the amount the server will accept for an order.
export async function fetchSavedBill(userId, savedBillId) {
  const s = (await query('SELECT s.id, s.user_id, b.provider, b.provider_biller_id, b.name, b.category FROM saved_bills s JOIN billers b ON b.id = s.biller_id WHERE s.id = $1 AND s.deleted_at IS NULL', [savedBillId])).rows[0];
  if (!s || !(await canManage(userId, s.user_id))) throw new HttpError(404, 'not_found');
  const bill = s.provider === 'scanned' ? await scannedFetch(s.id) : await billProvider().fetchBill(s.provider_biller_id, s);
  if (!bill) throw new HttpError(400, 'not_a_bill', 'This is a recharge, not a bill.');
  // The bill before this one: checking the same bill twice must not make it look usual.
  const prev = (await query('SELECT amount_paise FROM bill_fetches WHERE saved_bill_id = $1 AND due_date IS DISTINCT FROM $2::date ORDER BY id DESC LIMIT 1', [s.id, bill.dueDate])).rows[0];
  const lastPaise = bill.lastMonthPaise ?? (prev ? Number(prev.amount_paise) : null);
  const high = lastPaise != null && unusual(s.category, bill.amountPaise / 100, lastPaise / 100);
  await query('INSERT INTO bill_fetches (saved_bill_id, amount_paise, due_date, customer_name, provider_ref, unusual) VALUES ($1,$2,$3,$4,$5,$6)', [s.id, bill.amountPaise, bill.dueDate, bill.customerName, bill.providerRef, high]);
  return { savedBillId: String(s.id), biller: s.name, category: s.category, amountPaise: bill.amountPaise, dueDate: bill.dueDate,
    customerName: bill.customerName, lastMonthPaise: lastPaise, unusual: high };
}
