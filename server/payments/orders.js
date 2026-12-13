// Orders with the server-side guards from IMPLEMENTATION.md 10.3.
import { createHash, randomBytes } from 'node:crypto';
import { query, tx } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import { transition, MESSAGE, SCAN_MESSAGE } from './state.js';
import { detectYesNo } from '../../shared/nlu.js';
import { paidPaise } from '../../shared/money.js';
import { audit } from '../audit/audit.js';
import { billProvider } from '../bills/saved-bills.js';
import { checkRecharge, doRecharge, isLiveRecharge } from '../bills/recharge.js';
import * as demoPay from './providers/demo.js';
import * as cashfreePay from './providers/cashfree.js';
import { checkScan, direct } from '../scan/scan.js';
import { notifyFamily, notify } from '../notify/notify.js';
import { mustWait } from '../family/family.js';
import { merchantForPay } from './merchants.js';
import { upiPayLink } from '../../shared/shop-qr.js';
import { useChallenge } from './challenge.js';

export const SCAM_QUESTION_PAISE = 500000;      // ₹5,000 (Default)

// REAL_UPI=off (a public demo site): scanned codes and saved shops use the practice screen too, so nobody trying the
// site can move real money from their own UPI app by accident (HANDOVER 7.6). Default: on, as on a real phone.
export const realUpi = () => String(process.env.REAL_UPI || 'on').toLowerCase() !== 'off';

export function paymentProvider(kind) {
  if (kind === 'scan' || kind === 'merchant') return realUpi() ? direct : demoPay; // real codes go through the person's own UPI app
  const name = process.env.PAYMENT_PROVIDER || 'demo';
  if (name === 'demo') return demoPay;
  if (name === 'cashfree') {
    // A gateway pays a business, not a person, so real money for family must never go through it. Test money may.
    if (kind === 'family' && cashfreePay.isLive()) throw new HttpError(503, 'not_ready', 'Sending money to family is not ready yet.');
    // Sample bills are never really paid, so real money must never be collected for them.
    if (kind && cashfreePay.isLive() && (kind === 'recharge' ? !isLiveRecharge() : (process.env.BILL_PROVIDER || 'demo') === 'demo')) throw new HttpError(503, 'not_ready', 'Real payments are not ready for this bill.');
    return cashfreePay;
  }
  throw new HttpError(503, 'key_not_set', 'Payment provider ' + name + ' is not set up.');
}

const LIVE = ['CREATED', 'AWAITING_SECOND_APPROVAL', 'APPROVED', 'UPI_PENDING', 'UPI_PAID', 'BILL_PENDING', 'BILL_CONFIRMED', 'SENT_UNVERIFIED', 'RECEIVED_CONFIRMED'];

function istDayStart(now = new Date()) {
  const ist = new Date(now.getTime() + 5.5 * 3600000);
  ist.setUTCHours(0, 0, 0, 0);
  return new Date(ist.getTime() - 5.5 * 3600000);
}

// Reasons this person cannot pay at all right now. The app asks before it takes a fingerprint (GET /api/pay/ready).
export async function checkCanPay(c, userId, lock = '') {
  const p = (await c.query('SELECT * FROM profiles WHERE user_id = $1 ' + lock, [userId])).rows[0];
  if (p.payments_stopped_at) throw new HttpError(403, 'payments_stopped', 'Payments are stopped.');
  return p;
}

// Rule 18, when switched on: NEW_DEVICE_WAIT_MINUTES blocks paying from a phone signed in less than that long ago.
// Family is told about every new phone either way (server/auth/sessions.js). Empty or 0 = no wait (the owner's choice).
export const newDeviceWaitMinutes = () => Math.max(0, Number(process.env.NEW_DEVICE_WAIT_MINUTES) || 0);
export async function checkDevice(c, deviceId) {
  const wait = newDeviceWaitMinutes();
  if (!wait || deviceId == null) return;
  const d = (await c.query("SELECT created_at + make_interval(mins => $2) AS usable_at, created_at + make_interval(mins => $2) > now() AS waiting, revoked_at FROM devices WHERE id = $1", [deviceId, wait])).rows[0];
  if (!d || d.revoked_at) throw new HttpError(401, 'signed_out', 'Please sign in again.');
  if (d.waiting) {
    const e = new HttpError(403, 'new_phone_wait', 'This phone was added recently. For your safety, payments from it start after a waiting time.');
    e.usableAt = d.usable_at;
    throw e;
  }
}
export async function payReady(userId, deviceId) {
  await checkCanPay({ query }, userId);
  await checkDevice({ query }, deviceId);
  return { ok: true, realUpi: realUpi() };
}

export async function createOrder(userId, deviceId, body) {
  const kind = body.kind;
  if (!['bill', 'family', 'recharge', 'scan', 'merchant'].includes(kind)) throw new HttpError(400, 'bad_kind');
  const amountPaise = Number(body.amount_paise);
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) throw new HttpError(400, 'bad_amount');
  const key = String(body.idempotency_key || '');
  if (key.length < 8 || key.length > 80) throw new HttpError(400, 'bad_idempotency_key');
  const consent = body.consent || {};

  // Rule 1: only the user's own clear yes. Re-check the utterance on the server; store only its hash.
  if (typeof consent.utterance !== 'string' || detectYesNo(consent.utterance, consent.lang) !== 'yes') throw new HttpError(400, 'no_consent', 'A clear yes is needed.');
  if (Number(consent.amount_paise) !== amountPaise) throw new HttpError(400, 'amount_mismatch', 'The amount read back is different.');

  // Rule 2 for recharges: the plan is looked up again here, so its price never comes from the phone.
  const recharge = kind === 'recharge' ? await checkRecharge(String(body.plan_id || ''), String(body.recharge_operator || ''), body.recharge_number) : null;
  if (recharge && recharge.plan.pricePaise !== amountPaise) throw new HttpError(409, 'amount_changed', 'The plan price changed. Please hear it again.');

  return tx(async c => {
    const dup = (await c.query('SELECT id, state FROM orders WHERE user_id = $1 AND idempotency_key = $2', [userId, key])).rows[0];
    if (dup) return { id: String(dup.id), state: dup.state, duplicate: true };

    const p = await checkCanPay(c, userId, 'FOR UPDATE');
    await checkDevice(c, deviceId);
    // E1: the yes must answer a challenge this server issued for this phone, this payee or bill and this amount.
    const challenge = await useChallenge(c, userId, deviceId, { ...body, amount_paise: amountPaise }, consent.challenge);

    let savedBillId = null, payeeId = null, scanId = null, merchantId = null, firstTime = false;
    if (kind === 'bill') {
      savedBillId = body.saved_bill_id;
      const s = (await c.query('SELECT id FROM saved_bills WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL', [savedBillId, userId])).rows[0];
      if (!s) throw new HttpError(404, 'not_found');
      // Rule 2: amount must equal the latest server fetch (fresh within 30 minutes).
      const f = (await c.query("SELECT amount_paise, unusual FROM bill_fetches WHERE saved_bill_id = $1 AND fetched_at > now() - interval '30 minutes' ORDER BY id DESC LIMIT 1", [savedBillId])).rows[0];
      if (!f) throw new HttpError(409, 'refetch_needed', 'Please check the bill again.');
      if (Number(f.amount_paise) !== amountPaise) throw new HttpError(409, 'amount_changed', 'The bill amount changed. Please hear it again.');
      // Rule 6: a bill much higher than last month needs two clear yeses.
      const first = consent.first_yes;
      if (f.unusual && (typeof first?.utterance !== 'string' || detectYesNo(first.utterance, first.lang) !== 'yes')) throw new HttpError(409, 'second_yes_needed', 'This bill is much higher than last month. Please hear it again and say yes twice.');
      firstTime = !(await c.query("SELECT 1 FROM orders WHERE saved_bill_id = $1 AND state = 'BILL_CONFIRMED' LIMIT 1", [savedBillId])).rows.length;
    } else if (kind === 'scan') {
      ({ scanId, firstTime } = await checkScan(c, userId, body.scan_id, amountPaise));
    } else if (kind === 'merchant') {
      const shop = await merchantForPay(c, userId, body.merchant_id);
      if (!shop) throw new HttpError(404, 'not_found');
      merchantId = shop.id;
      firstTime = !(await c.query("SELECT 1 FROM orders WHERE merchant_id = $1 AND state IN ('SENT_UNVERIFIED','RECEIVED_CONFIRMED') LIMIT 1", [merchantId])).rows.length;
    } else if (kind === 'family') {
      payeeId = body.payee_id;
      const payee = (await c.query('SELECT p.id, p.usable_after FROM payees p JOIN family_links l ON l.id = p.family_link_id WHERE p.id = $1 AND p.user_id = $2 AND l.revoked_at IS NULL', [payeeId, userId])).rows[0];
      if (!payee) throw new HttpError(404, 'not_found');
      // Rule 14: cooling-off for new payees, when it is switched on.
      if (mustWait(payee.usable_after)) throw new HttpError(403, 'cooling_off', 'This person can be paid after the waiting time.');
      firstTime = !(await c.query("SELECT 1 FROM orders WHERE payee_id = $1 AND state IN ('SENT_UNVERIFIED','RECEIVED_CONFIRMED') LIMIT 1", [payeeId])).rows.length;
    }

    // Rule 17: scam question before first payments and large ones.
    if ((firstTime || amountPaise >= SCAM_QUESTION_PAISE) && consent.scam_answer !== 'no') throw new HttpError(409, 'scam_question', 'Is anyone on a call telling you to make this payment?');

    // Limits.
    if (p.per_payment_limit_paise && amountPaise > Number(p.per_payment_limit_paise)) throw new HttpError(403, 'limit_reached', 'This is above your limit for one payment.');
    if (p.daily_limit_paise) {
      const today = (await c.query('SELECT COALESCE(SUM(amount_paise),0) AS s FROM orders WHERE user_id = $1 AND paid_by_user_id IS NULL AND created_at >= $2 AND state = ANY($3)', [userId, istDayStart(), LIVE])).rows[0];
      if (Number(today.s) + amountPaise > Number(p.daily_limit_paise)) throw new HttpError(403, 'limit_reached', 'This is above your limit for today.');
    }

    const needsApproval = p.approver_limit_paise != null && amountPaise > Number(p.approver_limit_paise);
    const consentHash = createHash('sha256').update(consent.utterance + '|' + consent.lang + '|' + amountPaise).digest('hex');
    const o = (await c.query('INSERT INTO orders (user_id, kind, saved_bill_id, payee_id, amount_paise, state, idempotency_key, plan_id, scan_id, recharge_number, recharge_operator, merchant_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id', [userId, kind, savedBillId, payeeId, amountPaise, 'CREATED', key, kind === 'recharge' ? String(body.plan_id) : null, scanId, recharge?.number ?? null, recharge?.operator ?? null, merchantId])).rows[0];
    await challenge.markUsed(o.id);
    // E3: which check the phone used before this yes. Recorded, not trusted: it comes from the phone.
    const identity = ['biometric', 'device_credential', 'none'].includes(consent.identity) ? consent.identity : 'unknown';
    await c.query("INSERT INTO payment_events (order_id, from_state, to_state, source, payload) VALUES ($1, NULL, 'CREATED', 'app', $2)", [o.id, { consentHash, lang: consent.lang, at: consent.at || null, challengeId: String(challenge.id), identity, deviceId: deviceId == null ? null : String(deviceId) }]);
    const { state } = await transition(c, o.id, needsApproval ? 'AWAITING_SECOND_APPROVAL' : 'APPROVED', 'app');
    await audit(c, userId, 'order.created', 'order:' + o.id, { kind, amountPaise, needsApproval });
    if (needsApproval) {
      const approvers = (await c.query("SELECT member_id FROM family_links WHERE elder_id = $1 AND role = 'approver' AND consent_at IS NOT NULL AND revoked_at IS NULL", [userId])).rows;
      for (const a of approvers) await c.query("INSERT INTO notifications (user_id, kind, title, body, data, sent_at) VALUES ($1, 'approval', 'Second approval needed', 'Your family member wants to make a payment above their limit.', $2, now())", [a.member_id, { orderId: String(o.id) }]);
    }
    return { id: String(o.id), state, needsApproval };
  });
}

export async function getOrder(userId, orderId) {
  await checkNow(userId, orderId);
  const o = (await query(`SELECT o.*, COALESCE(b.name, sc.name, NULLIF(sm.payee_name, ''), sm.nickname) AS biller FROM orders o LEFT JOIN saved_bills s ON s.id = o.saved_bill_id LEFT JOIN billers b ON b.id = s.biller_id LEFT JOIN scans sc ON sc.id = o.scan_id
    LEFT JOIN saved_merchants sm ON sm.id = o.merchant_id
    WHERE o.id = $1 AND (o.user_id = $2 OR o.paid_by_user_id = $2)`, [orderId, userId])).rows[0];
  if (!o) throw new HttpError(404, 'not_found');
  const events = (await query('SELECT to_state, source, created_at FROM payment_events WHERE order_id = $1 ORDER BY id', [o.id])).rows;
  const receipt = (await query('SELECT id, reference, biller_ref, created_at FROM receipts WHERE order_id = $1', [o.id])).rows[0] || null;
  return { id: String(o.id), kind: o.kind, billId: o.saved_bill_id && String(o.saved_bill_id), biller: o.biller, amountPaise: Number(o.amount_paise), state: o.state, message: (o.kind === 'scan' && SCAN_MESSAGE[o.state]) || (o.kind === 'merchant' && o.state === 'RECEIVED_CONFIRMED' ? 'state.shopPaid' : MESSAGE[o.state]) || null,
    // practice: nobody paid anything. sandbox: Cashfree's test money. null: real.
    test: String(o.provider_order_id).startsWith('demo_') ? 'practice' : String(o.provider_order_id).startsWith('bp_') && !cashfreePay.isLive() ? 'sandbox' : null,
    createdAt: o.created_at, timeline: events, receipt: receipt && { ...receipt, id: String(receipt.id) } };
}

// Only from APPROVED. Returns the provider's link; the app never builds UPI links.
// A payment partner is called over the network, so no row lock is held meanwhile (E5): claim the order in a short
// transaction, call the partner, then record the result in another. A second start while one is running is refused.
const CLAIM_SECONDS = 60;
export async function startUpi(userId, orderId, base, deviceId = null) {
  const claimed = await tx(async c => {
    const o = (await c.query('SELECT * FROM orders WHERE id = $1 AND (user_id = $2 OR paid_by_user_id = $2) FOR UPDATE', [orderId, userId])).rows[0];
    if (!o) throw new HttpError(404, 'not_found');
    // Back on the practice screen after leaving it (or after the app was closed): show it again, nothing new is made.
    if (o.state === 'UPI_PENDING' && String(o.provider_order_id).startsWith('demo_') && !(await c.query('SELECT 1 FROM profiles WHERE user_id = $1 AND payments_stopped_at IS NOT NULL', [o.user_id])).rows.length) return { done: { intentLink: null, checkoutPath: null, practice: true, askResult: false } };
    if (o.state !== 'APPROVED') throw new HttpError(409, 'not_approved');
    const p = (await c.query('SELECT payments_stopped_at FROM profiles WHERE user_id = $1', [o.user_id])).rows[0];
    if (p.payments_stopped_at) throw new HttpError(403, 'payments_stopped');
    await checkDevice(c, deviceId);
    const provider = paymentProvider(o.kind);
    // A shop is paid straight from the person's own UPI app; BolPay never holds the money.
    if (o.kind === 'merchant' && provider === direct) {
      const shop = await merchantForPay(c, o.user_id, o.merchant_id);
      if (!shop) throw new HttpError(404, 'not_found');
      await transition(c, o.id, 'UPI_PENDING', 'app');
      return { done: { intentLink: upiPayLink({ vpa: shop.vpa, name: shop.name, amountPaise: Number(o.amount_paise) }), practice: false, direct: true } };
    }
    const customer = (await c.query('SELECT id, phone FROM users WHERE id = $1', [o.paid_by_user_id || o.user_id])).rows[0];
    // Practice and scanned codes only touch our own database, so they finish here.
    if (provider.name !== 'cashfree') {
      const up = await provider.createUpi(o, customer, base, c);
      await c.query('UPDATE orders SET provider_order_id = $1 WHERE id = $2', [up.providerOrderId, o.id]);
      await transition(c, o.id, 'UPI_PENDING', 'app');
      return { done: { intentLink: up.intentLink, checkoutPath: up.checkoutPath ?? null, practice: Boolean(up.practice), askResult: Boolean(up.askResult) } };
    }
    if (o.upi_claimed_at && Date.now() - new Date(o.upi_claimed_at).getTime() < CLAIM_SECONDS * 1000) throw new HttpError(409, 'not_approved');
    await c.query('UPDATE orders SET upi_claimed_at = now() WHERE id = $1', [o.id]);
    return { order: o, customer, provider };
  });
  if (claimed.done) return claimed.done;
  const { order, customer, provider } = claimed;
  let up;
  try { up = await provider.createUpi(order, customer, base); }
  catch (e) { await query('UPDATE orders SET upi_claimed_at = NULL WHERE id = $1', [order.id]).catch(() => {}); throw e; }
  return tx(async c => {
    const now = (await c.query('SELECT state FROM orders WHERE id = $1 FOR UPDATE', [order.id])).rows[0];
    // Cancelled or stopped while the partner was answering: close the partner's order so it can never be paid.
    if (now.state !== 'APPROVED') { provider.closeOrder?.(up.providerOrderId).catch(() => {}); throw new HttpError(409, 'not_approved'); }
    await c.query('UPDATE orders SET provider_order_id = $1, upi_claimed_at = NULL WHERE id = $2', [up.providerOrderId, order.id]);
    await transition(c, order.id, 'UPI_PENDING', 'app');
    return { intentLink: up.intentLink, checkoutPath: up.checkoutPath ?? null, practice: Boolean(up.practice), askResult: Boolean(up.askResult) };
  });
}

// Payments left waiting, so Home can show them after the app was closed in the middle (E11).
export async function openOrders(userId) {
  const { rows } = await query(`SELECT o.id, o.kind, o.amount_paise, o.state, o.created_at FROM orders o
    WHERE (o.user_id = $1 OR o.paid_by_user_id = $1) AND o.state IN ('UPI_PENDING','UPI_PAID','BILL_PENDING','AWAITING_SECOND_APPROVAL')
      AND o.created_at > now() - interval '3 days' ORDER BY o.id DESC LIMIT 5`, [userId]);
  return rows.map(r => ({ id: String(r.id), kind: r.kind, amountPaise: Number(r.amount_paise), state: r.state, createdAt: r.created_at }));
}

// After a shop payment the person says whether their UPI app showed it as paid. BolPay cannot check this itself
// (the money never passes through it), so history keeps it marked as "you said it was paid".
export async function merchantResult(userId, orderId, paid) {
  return tx(async c => {
    const o = (await c.query("SELECT id FROM orders WHERE id = $1 AND user_id = $2 AND kind = 'merchant' AND state = 'UPI_PENDING' FOR UPDATE", [orderId, userId])).rows[0];
    if (!o) throw new HttpError(404, 'not_found');
    if (paid === true) { await transition(c, o.id, 'SENT_UNVERIFIED', 'app'); await transition(c, o.id, 'RECEIVED_CONFIRMED', 'app'); }
    else await transition(c, o.id, 'UPI_FAILED', 'app');
    await audit(c, userId, 'merchant.result', 'order:' + o.id, { paid: paid === true });
    return { ok: true };
  });
}

export async function cancelOrder(userId, orderId) {
  const open = (await query("SELECT id, provider_order_id, amount_paise, currency FROM orders WHERE id = $1 AND (user_id = $2 OR paid_by_user_id = $2) AND state = 'UPI_PENDING'", [orderId, userId])).rows[0];
  if (open) {
    if (String(open.provider_order_id).startsWith('up_')) throw new HttpError(409, 'ask_result', 'Please tell us what your UPI app said.');
    const p = paymentProvider();
    if (p.closeOrder && String(open.provider_order_id).startsWith('bp_')) {
      const st = await p.closeOrder(open.provider_order_id);
      if (st.status === 'paid') { await checkOrder(p, open); return { state: 'BILL_CONFIRMED' }; }
      if (st.status === 'pending') throw new HttpError(409, 'still_pending', 'This payment is still being checked. Please wait a little.');
    }
    return tx(c => transition(c, open.id, 'CANCELLED', 'app'));
  }
  return tx(async c => {
    const o = (await c.query('SELECT id FROM orders WHERE id = $1 AND user_id = $2', [orderId, userId])).rows[0];
    if (!o) throw new HttpError(404, 'not_found');
    return transition(c, o.id, 'CANCELLED', 'app');
  });
}

// UPI money received: pay the biller, receipt only after the biller confirms (rule 20).
// The family member is asked whether it came. The sender does not have to wait for the answer.
async function askFamily(orderId) {
  const to = (await query('SELECT l.member_id FROM orders o JOIN payees p ON p.id = o.payee_id JOIN family_links l ON l.id = p.family_link_id WHERE o.id = $1', [orderId])).rows[0];
  if (to) await notify(to.member_id, 'transfer', 'Did the money arrive?', 'Your family member sent you money. Please check your bank account.', { orderId: String(orderId) }).catch(() => {});
}

export async function afterUpiPaid(orderId, source, eventId) {
  const first = await tx(c => transition(c, orderId, 'UPI_PAID', source, eventId));
  if (first.duplicate) return; // replayed provider event
  const o = (await query('SELECT o.*, b.provider_biller_id FROM orders o LEFT JOIN saved_bills s ON s.id = o.saved_bill_id LEFT JOIN billers b ON b.id = s.biller_id WHERE o.id = $1', [orderId])).rows[0];
  if (o.kind === 'family') { await tx(c => transition(c, orderId, 'SENT_UNVERIFIED', source)); await askFamily(orderId); return; }
  await tx(c => transition(c, orderId, 'BILL_PENDING', source));
  await finishBill(o, source);
}

// Pays the company, then the receipt. A recharge still in progress is asked about again by pollPending.
async function finishBill(o, source) {
  const orderId = o.id, r = await (o.kind === 'recharge' ? doRecharge(o).catch(() => ({ pending: true })) : billProvider().payBill(o));
  if (r.pending) return;
  await tx(async c => {
    if (!r.ok) { await transition(c, orderId, 'BILL_FAILED', source); await transition(c, orderId, 'REFUND_PENDING', source); return; }
    await transition(c, orderId, 'BILL_CONFIRMED', source);
    await c.query('INSERT INTO receipts (order_id, reference, biller_ref) VALUES ($1,$2,$3) ON CONFLICT (order_id) DO NOTHING', [orderId, 'BP' + randomBytes(5).toString('hex').toUpperCase(), r.billerRef]);
    await audit(c, o.user_id, 'bill.confirmed', 'order:' + orderId, { amountPaise: Number(o.amount_paise) });
  });
  // Paid by a family member: tell the elder after it is paid.
  if (r.ok && o.paid_by_user_id) await notify(o.user_id, 'paid_for_you', 'A family member paid your bill', 'Open Money to see which bill was paid.', { orderId: String(orderId) }).catch(() => {});
  if (r.ok) await notifyFamily(o.user_id, 'receipt', 'Bill paid', 'A bill was paid: ₹' + (Number(o.amount_paise) / 100).toLocaleString('en-IN'), { orderId: String(orderId) }).catch(() => {});
}

// Demo provider only: the practice UPI screen reports success or failure.
export async function demoComplete(userId, orderId, result) {
  const o = (await query("SELECT id, kind, provider_order_id FROM orders WHERE id = $1 AND (user_id = $2 OR paid_by_user_id = $2) AND state = 'UPI_PENDING'", [orderId, userId])).rows[0];
  if (!o) throw new HttpError(409, 'not_pending');
  // Both must be practice: a gateway order can never be completed by the app, even if the setting changes meanwhile.
  if (paymentProvider(o.kind).name !== 'demo' || !String(o.provider_order_id).startsWith('demo_')) throw new HttpError(404, 'not_found');
  // Family transfers: BolPay cannot see the result, so the family member must confirm (10.5).
  if (result === 'success' && o.kind === 'family') {
    await tx(c => transition(c, o.id, 'SENT_UNVERIFIED', 'app'));
    await askFamily(o.id);
  } else if (result === 'success' && (o.kind === 'scan' || o.kind === 'merchant')) {
    // Practice scan or shop (REAL_UPI=off): the same steps as the real one, and labelled practice on the receipt.
    await tx(async c => { await transition(c, o.id, 'SENT_UNVERIFIED', 'app'); if (o.kind === 'merchant') await transition(c, o.id, 'RECEIVED_CONFIRMED', 'app'); });
  } else if (result === 'success') await afterUpiPaid(o.id, 'app', null);
  else await tx(c => transition(c, o.id, 'UPI_FAILED', 'app'));
  return getOrder(userId, orderId);
}

export async function history(userId, month) {
  const m = /^\d{4}-\d{2}$/.test(month || '') ? month : null;
  const { rows } = await query(`SELECT o.id, o.kind, o.amount_paise, o.state, o.created_at, o.paid_by_user_id IS NOT NULL AS by_family, COALESCE(b.name, sc.name, sm.nickname) AS biller, b.category
    FROM orders o LEFT JOIN saved_bills s ON s.id = o.saved_bill_id LEFT JOIN billers b ON b.id = s.biller_id LEFT JOIN scans sc ON sc.id = o.scan_id
    LEFT JOIN saved_merchants sm ON sm.id = o.merchant_id
    WHERE o.user_id = $1 AND o.state <> 'CANCELLED'
      AND ($2::text IS NULL OR to_char(o.created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM') = $2)
    ORDER BY o.id DESC LIMIT 200`, [userId, m]);
  const items = rows.map(r => ({ id: String(r.id), kind: r.kind, amountPaise: Number(r.amount_paise), state: r.state, createdAt: r.created_at, biller: r.biller, category: r.category, paidByFamily: r.by_family }));
  return { month: m, paidPaise: paidPaise(items), items };
}

// Money sent to this person that they have not answered about yet.
export async function listTransfers(memberId) {
  const { rows } = await query(`SELECT o.id, o.amount_paise, o.created_at, pr.name AS from_name FROM orders o
    JOIN payees p ON p.id = o.payee_id JOIN family_links l ON l.id = p.family_link_id JOIN profiles pr ON pr.user_id = o.user_id
    WHERE l.member_id = $1 AND o.state = 'SENT_UNVERIFIED' ORDER BY o.id DESC LIMIT 20`, [memberId]);
  return rows.map(r => ({ id: String(r.id), amountPaise: Number(r.amount_paise), createdAt: r.created_at, from: r.from_name }));
}

// The family member confirms the money arrived (or says it did not), and the sender is told.
export async function confirmReceived(memberId, orderId, received) {
  if (typeof received !== 'boolean') throw new HttpError(400, 'bad_answer');
  let elderId;
  const result = await tx(async c => {
    const o = (await c.query(`SELECT o.id, o.user_id FROM orders o JOIN payees p ON p.id = o.payee_id JOIN family_links l ON l.id = p.family_link_id
      WHERE o.id = $1 AND o.state = 'SENT_UNVERIFIED' AND l.member_id = $2`, [orderId, memberId])).rows[0];
    if (!o) throw new HttpError(404, 'not_found');
    const r = await transition(c, o.id, received === false ? 'DISPUTED' : 'RECEIVED_CONFIRMED', 'app');
    await audit(c, memberId, 'family.transfer_' + (received === false ? 'disputed' : 'received'), 'order:' + o.id, {});
    elderId = o.user_id;
    return r;
  });
  await notify(elderId, 'transfer_result', 'Money sent to family', received ? 'Your family member received the money.' : 'Your family member says the money has not come.', { orderId: String(orderId) }).catch(() => {});
  return result;
}

// Complaints for failed or stuck payments; one open complaint per order.
export async function raiseComplaint(userId, orderId, reason) {
  const o = (await query("SELECT id, state, provider_order_id FROM orders WHERE id = $1 AND user_id = $2", [orderId, userId])).rows[0];
  if (!o) throw new HttpError(404, 'not_found');
  if (['CREATED', 'APPROVED', 'AWAITING_SECOND_APPROVAL', 'CANCELLED'].includes(o.state)) throw new HttpError(409, 'nothing_to_complain', 'No money moved for this payment.');
  const r = await query(`INSERT INTO complaints (order_id, user_id, provider_ref, reason) VALUES ($1,$2,$3,$4)
    ON CONFLICT (order_id) WHERE state = 'open' DO UPDATE SET updated_at = now() RETURNING id, state`, [o.id, userId, o.provider_order_id, String(reason || '').slice(0, 300)]);
  return { id: String(r.rows[0].id), state: r.rows[0].state, reference: 'C' + String(r.rows[0].id).padStart(6, '0') };
}

export async function listComplaints(userId) {
  const { rows } = await query('SELECT id, order_id, state, created_at, updated_at FROM complaints WHERE user_id = $1 ORDER BY id DESC', [userId]);
  return rows.map(r => ({ id: String(r.id), orderId: String(r.order_id), state: r.state, reference: 'C' + String(r.id).padStart(6, '0'), createdAt: r.created_at }));
}

// Asks the provider what happened to one pending order. The amount must match ours, as for webhooks.
async function checkOrder(p, o) {
  const st = await p.orderStatus(o.provider_order_id).catch(() => null);
  if (st?.status === 'paid') {
    if (Math.round(Number(st.amount) * 100) !== Number(o.amount_paise) || st.currency !== o.currency) {
      await tx(c => audit(c, null, 'poll.mismatch', 'order:' + o.id, { amount: st.amount, currency: st.currency }));
      return;
    }
    await afterUpiPaid(o.id, 'poll', null).catch(e => { if (e.code !== 'bad_transition') throw e; });
  } else if (st?.status === 'failed' || st?.status === 'expired') await tx(c => transition(c, o.id, st.status === 'expired' ? 'EXPIRED' : 'UPI_FAILED', 'poll')).catch(() => {});
}

// While the person waits, their phone asks every few seconds; the provider is asked at most once every 3 seconds per order.
const asked = new Map();
async function checkNow(userId, orderId) {
  const p = paymentProvider();
  if (!p.orderStatus) return;
  const o = (await query("SELECT id, provider_order_id, amount_paise, currency FROM orders WHERE id = $1 AND (user_id = $2 OR paid_by_user_id = $2) AND state = 'UPI_PENDING' AND provider_order_id LIKE 'bp\\_%'", [orderId, userId])).rows[0];
  const now = Date.now();
  if (!o || now - (asked.get(o.id) ?? 0) < 3000) return;
  if (asked.size > 1000) asked.clear();
  asked.set(o.id, now);
  await checkOrder(p, o).catch(e => console.error('order check failed:', e.code || e.name));
}

// Polling for orders stuck in UPI_PENDING (the scheduler calls this; webhooks may be late or lost).
export async function pollPending(limit = 20) {
  const p = paymentProvider();
  if (!p.orderStatus) return;
  const { rows } = await query("SELECT id, provider_order_id, amount_paise, currency FROM orders WHERE state = 'UPI_PENDING' AND provider_order_id LIKE 'bp\\_%' AND created_at > now() - interval '24 hours' ORDER BY id LIMIT $1", [limit]);
  for (const o of rows) await checkOrder(p, o).catch(() => {});
  if (!isLiveRecharge()) return;
  const open = (await query("SELECT * FROM orders WHERE kind = 'recharge' AND state = 'BILL_PENDING' AND created_at > now() - interval '24 hours' ORDER BY id LIMIT $1", [limit])).rows;
  for (const o of open) await finishBill(o, 'poll').catch(() => {});
}
