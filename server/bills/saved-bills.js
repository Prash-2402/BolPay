import { query, tx } from '../db/pool.js';
import { seal, open, mask } from '../crypto.js';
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
    const has = await c.query('SELECT 1 FROM saved_bills WHERE user_id = $1 LIMIT 1', [userId]);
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

// Elder or a helper linked to the elder (role helper/approver) may manage bills.
export async function canManage(actorId, ownerId) {
  if (String(actorId) === String(ownerId)) return true;
  const { rows } = await query("SELECT 1 FROM family_links WHERE elder_id = $1 AND member_id = $2 AND role IN ('helper','approver') AND consent_at IS NOT NULL AND revoked_at IS NULL", [ownerId, actorId]);
  return rows.length > 0;
}

export async function listBills(userId) {
  const { rows } = await query(`SELECT s.id, s.nickname, s.consumer_ref, b.name AS biller, b.category, b.verified,
      f.amount_paise, f.due_date, f.fetched_at,
      (SELECT o.state FROM orders o WHERE o.saved_bill_id = s.id ORDER BY o.id DESC LIMIT 1) AS last_state
    FROM saved_bills s JOIN billers b ON b.id = s.biller_id
    LEFT JOIN LATERAL (SELECT * FROM bill_fetches WHERE saved_bill_id = s.id ORDER BY id DESC LIMIT 1) f ON true
    WHERE s.user_id = $1 AND s.deleted_at IS NULL ORDER BY f.due_date NULLS LAST, s.id`, [userId]);
  return rows.map(r => ({ id: String(r.id), nickname: r.nickname, biller: r.biller, category: r.category, verified: r.verified,
    consumer: mask(open(r.consumer_ref)), amountPaise: r.amount_paise == null ? null : Number(r.amount_paise),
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
  const s = (await query('SELECT s.id, s.user_id, b.provider_biller_id, b.name, b.category FROM saved_bills s JOIN billers b ON b.id = s.biller_id WHERE s.id = $1 AND s.deleted_at IS NULL', [savedBillId])).rows[0];
  if (!s || !(await canManage(userId, s.user_id))) throw new HttpError(404, 'not_found');
  const bill = await billProvider().fetchBill(s.provider_biller_id, s);
  if (!bill) throw new HttpError(400, 'not_a_bill', 'This is a recharge, not a bill.');
  // The bill before this one: checking the same bill twice must not make it look usual.
  const prev = (await query('SELECT amount_paise FROM bill_fetches WHERE saved_bill_id = $1 AND due_date IS DISTINCT FROM $2::date ORDER BY id DESC LIMIT 1', [s.id, bill.dueDate])).rows[0];
  const lastPaise = bill.lastMonthPaise ?? (prev ? Number(prev.amount_paise) : null);
  const high = lastPaise != null && unusual(s.category, bill.amountPaise / 100, lastPaise / 100);
  await query('INSERT INTO bill_fetches (saved_bill_id, amount_paise, due_date, customer_name, provider_ref, unusual) VALUES ($1,$2,$3,$4,$5,$6)', [s.id, bill.amountPaise, bill.dueDate, bill.customerName, bill.providerRef, high]);
  return { savedBillId: String(s.id), biller: s.name, category: s.category, amountPaise: bill.amountPaise, dueDate: bill.dueDate,
    customerName: bill.customerName, lastMonthPaise: lastPaise, unusual: high };
}
