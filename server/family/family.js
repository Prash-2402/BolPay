// Family links, invites, payees, second approvals and "ask Beta to pay" (IMPLEMENTATION.md 7.4, 10.5; rules 14, 15).
import { randomBytes } from 'node:crypto';
import { query, tx } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import { hashToken } from '../auth/tokens.js';
import { normalizePhone } from '../auth/otp.js';
import { seal, mask, tryOpen } from '../crypto.js';
import { audit } from '../audit/audit.js';
import { transition } from '../payments/state.js';
import { notify } from '../notify/notify.js';
import { fetchSavedBill, listBills } from '../bills/saved-bills.js';

const ROLES = ['viewer', 'helper', 'approver'];
const INVITE_MS = 7 * 86400000;
// No wait by default, at the owner's request. PAYEE_WAIT_MINUTES=1440 brings back the 24 hours that slow a scammer down.
const waitMs = () => Math.max(0, Number(process.env.PAYEE_WAIT_MINUTES) || 0) * 60000;
// People saved while there was a wait can be paid at once when it is switched off.
export const mustWait = usableAfter => waitMs() > 0 && new Date(usableAfter) > new Date();

export async function listFamily(userId) {
  const { rows } = await query(`SELECT l.id, l.elder_id, l.member_id, l.role, l.relation, l.consent_at,
      pe.name AS elder_name, pm.name AS member_name
    FROM family_links l JOIN profiles pe ON pe.user_id = l.elder_id JOIN profiles pm ON pm.user_id = l.member_id
    WHERE (l.elder_id = $1 OR l.member_id = $1) AND l.revoked_at IS NULL ORDER BY l.id`, [userId]);
  return rows.map(r => ({ id: String(r.id), role: r.role, relation: r.relation, confirmed: Boolean(r.consent_at),
    iAmElder: String(r.elder_id) === String(userId), elderName: r.elder_name, memberName: r.member_name,
    elderId: String(r.elder_id), memberId: String(r.member_id) }));
}

// The elder invites a relative (by number, or a QR showing the token).
export async function createInvite(elderId, { phone, role, relation }) {
  if (!ROLES.includes(role)) throw new HttpError(400, 'bad_role');
  const token = randomBytes(18).toString('base64url');
  await query('INSERT INTO family_invites (elder_id, phone, role, token_hash, expires_at) VALUES ($1,$2,$3,$4,$5)', [elderId, phone ? normalizePhone(phone) : null, role, hashToken(token), new Date(Date.now() + INVITE_MS)]);
  return { qr_token: token, relation: relation || null, expires_at: new Date(Date.now() + INVITE_MS) };
}

// The relative accepts; the link is not active until the elder confirms.
export async function acceptInvite(memberId, token) {
  return tx(async c => {
    const inv = (await c.query('SELECT * FROM family_invites WHERE token_hash = $1 AND accepted_at IS NULL AND expires_at > now() FOR UPDATE', [hashToken(String(token || ''))])).rows[0];
    if (!inv) throw new HttpError(404, 'invite_invalid', 'This invite has expired.');
    if (String(inv.elder_id) === String(memberId)) throw new HttpError(400, 'self_invite');
    if (inv.phone) {
      const me = (await c.query('SELECT phone FROM users WHERE id = $1', [memberId])).rows[0];
      if (me.phone !== inv.phone) throw new HttpError(403, 'invite_other_number', 'This invite is for a different number.');
    }
    await c.query('UPDATE family_invites SET accepted_at = now() WHERE id = $1', [inv.id]);
    const link = (await c.query('INSERT INTO family_links (elder_id, member_id, role, invited_by) VALUES ($1,$2,$3,$1) RETURNING id', [inv.elder_id, memberId, inv.role])).rows[0];
    await audit(c, memberId, 'family.accepted', 'link:' + link.id, { role: inv.role });
    return { linkId: String(link.id), elderId: String(inv.elder_id) };
  });
}

async function ownLink(c, linkId, elderId) {
  const l = (await c.query('SELECT * FROM family_links WHERE id = $1 AND revoked_at IS NULL FOR UPDATE', [linkId])).rows[0];
  if (!l || String(l.elder_id) !== String(elderId)) throw new HttpError(404, 'not_found');
  return l;
}

export async function confirmLink(elderId, linkId) {
  await tx(async c => {
    await ownLink(c, linkId, elderId);
    await c.query('UPDATE family_links SET consent_at = now() WHERE id = $1', [linkId]);
    await c.query("INSERT INTO consents (user_id, kind) VALUES ($1, 'family_sharing')", [elderId]);
    await audit(c, elderId, 'family.confirmed', 'link:' + linkId, {});
  });
  return listFamily(elderId);
}

export async function setRole(elderId, linkId, role) {
  if (!ROLES.includes(role)) throw new HttpError(400, 'bad_role');
  await tx(async c => { await ownLink(c, linkId, elderId); await c.query('UPDATE family_links SET role = $1 WHERE id = $2', [role, linkId]); await audit(c, elderId, 'family.role', 'link:' + linkId, { role }); });
  return listFamily(elderId);
}

// The elder or the member can always remove a link.
export async function removeLink(userId, linkId) {
  await tx(async c => {
    const l = (await c.query('SELECT * FROM family_links WHERE id = $1 AND revoked_at IS NULL FOR UPDATE', [linkId])).rows[0];
    if (!l || ![String(l.elder_id), String(l.member_id)].includes(String(userId))) throw new HttpError(404, 'not_found');
    await c.query('UPDATE family_links SET revoked_at = now() WHERE id = $1', [linkId]);
    await audit(c, userId, 'family.removed', 'link:' + linkId, {});
  });
  return { ok: true };
}

// Someone removed from the family can no longer be paid either.
export async function listPayees(userId) {
  const { rows } = await query(`SELECT p.id, p.family_link_id, p.name, p.vpa, p.usable_after FROM payees p JOIN family_links l ON l.id = p.family_link_id
    WHERE p.user_id = $1 AND l.revoked_at IS NULL ORDER BY p.id`, [userId]);
  // One whose UPI ID can no longer be read is left out, so the person is asked to add it again.
  return rows.map(r => ({ ...r, vpa: tryOpen(r.vpa) })).filter(r => r.vpa).map(r => ({ id: String(r.id), linkId: String(r.family_link_id), name: r.name, vpa: mask(r.vpa), usableAfter: mustWait(r.usable_after) ? r.usable_after : new Date(0) }));
}

// Rule 14: when a wait is set, a new payee can be paid only after it. Name comes from the server.
export async function addPayee(elderId, { family_link_id, vpa, name }) {
  const v = String(vpa || '').trim().toLowerCase();
  if (!/^[a-z0-9.\-_]{2,64}@[a-z0-9]{2,64}$/.test(v)) throw new HttpError(400, 'bad_vpa', 'That UPI ID does not look right.');
  const n = String(name || '').trim().slice(0, 40);
  if (!n) throw new HttpError(400, 'name_needed');
  return tx(async c => {
    const l = await ownLink(c, family_link_id, elderId);
    if (!l.consent_at) throw new HttpError(409, 'not_confirmed');
    const usable = new Date(Date.now() + waitMs());
    const p = (await c.query('INSERT INTO payees (user_id, family_link_id, name, vpa, usable_after) VALUES ($1,$2,$3,$4,$5) RETURNING id', [elderId, l.id, n, seal(v), usable])).rows[0];
    await audit(c, elderId, 'payee.added', 'payee:' + p.id, {});
    return { id: String(p.id), usable_after: usable, now: !waitMs() };
  });
}

// Rule 15: an approver can only add a second yes or say no; never approve for the elder alone.
export async function decideApproval(approverId, orderId, decision) {
  if (!['yes', 'no'].includes(decision)) throw new HttpError(400, 'bad_decision');
  return tx(async c => {
    const o = (await c.query("SELECT * FROM orders WHERE id = $1 AND state = 'AWAITING_SECOND_APPROVAL' FOR UPDATE", [orderId])).rows[0];
    if (!o) throw new HttpError(404, 'not_found');
    const ok = (await c.query("SELECT 1 FROM family_links WHERE elder_id = $1 AND member_id = $2 AND role = 'approver' AND consent_at IS NOT NULL AND revoked_at IS NULL", [o.user_id, approverId])).rows.length;
    if (!ok) throw new HttpError(403, 'not_allowed');
    await c.query('INSERT INTO approvals (order_id, approver_id, decision) VALUES ($1,$2,$3)', [o.id, approverId, decision]);
    const r = await transition(c, o.id, decision === 'yes' ? 'APPROVED' : 'CANCELLED', 'app');
    await audit(c, approverId, 'order.second_approval', 'order:' + o.id, { decision });
    return r;
  });
}

// A request nobody answered in 7 days lapses; the bill may have changed or been paid another way.
export const REQUEST_TTL_MS = 7 * 24 * 3600000;
const lapsed = r => r.state === 'open' && Date.now() - new Date(r.created_at).getTime() > REQUEST_TTL_MS;
// What both sides see: open, expired, declined, cancelled, accepted (being paid), paid or failed.
function statusOf(r) {
  if (lapsed(r)) return 'expired';
  if (r.state !== 'accepted') return r.state;
  if (r.order_state === 'BILL_CONFIRMED') return 'paid';
  if (['UPI_FAILED', 'BILL_FAILED', 'REFUND_PENDING', 'REFUNDED', 'EXPIRED', 'CANCELLED'].includes(r.order_state)) return 'failed';
  return 'accepted';
}

// "Ask Beta to pay this bill": the elder asks; the helper pays from their own phone.
export async function createPayRequest(elderId, { saved_bill_id, helper_id }) {
  const ok = (await query("SELECT 1 FROM family_links WHERE elder_id = $1 AND member_id = $2 AND role IN ('helper','approver') AND consent_at IS NOT NULL AND revoked_at IS NULL", [elderId, helper_id])).rows.length;
  const bill = (await query('SELECT 1 FROM saved_bills WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL', [saved_bill_id, elderId])).rows.length;
  if (!ok || !bill) throw new HttpError(404, 'not_found');
  // Asking twice is still one request.
  const open = (await query("SELECT id FROM pay_requests WHERE elder_id = $1 AND helper_id = $2 AND saved_bill_id = $3 AND state = 'open' AND created_at > now() - make_interval(secs => $4)", [elderId, helper_id, saved_bill_id, REQUEST_TTL_MS / 1000])).rows[0];
  if (open) return { id: String(open.id) };
  const r = (await query('INSERT INTO pay_requests (elder_id, helper_id, saved_bill_id) VALUES ($1,$2,$3) RETURNING id', [elderId, helper_id, saved_bill_id])).rows[0];
  await notify(helper_id, 'pay_request', 'Bill payment request', 'Your family member asked you to pay a bill.', { requestId: String(r.id) });
  return { id: String(r.id) };
}

export async function listPayRequests(helperId) {
  const { rows } = await query(`SELECT r.id, r.state, r.created_at, b.name AS biller, p.name AS elder_name, o.state AS order_state,
      (SELECT f.amount_paise FROM bill_fetches f WHERE f.saved_bill_id = r.saved_bill_id ORDER BY f.id DESC LIMIT 1) AS amount_paise FROM pay_requests r
    JOIN saved_bills s ON s.id = r.saved_bill_id JOIN billers b ON b.id = s.biller_id JOIN profiles p ON p.user_id = r.elder_id
    LEFT JOIN orders o ON o.id = r.order_id
    WHERE r.helper_id = $1 ORDER BY r.id DESC LIMIT 50`, [helperId]);
  return rows.map(({ order_state, ...r }) => ({ ...r, id: String(r.id), status: statusOf({ ...r, order_state }), amount_paise: r.amount_paise == null ? null : Number(r.amount_paise) }));
}

// The elder's own requests, with what happened to each. Only the elder who asked sees these.
export async function listAskedRequests(elderId) {
  const { rows } = await query(`SELECT r.id, r.state, r.created_at, b.name AS biller, p.name AS helper_name, o.state AS order_state, o.amount_paise
    FROM pay_requests r JOIN saved_bills s ON s.id = r.saved_bill_id JOIN billers b ON b.id = s.biller_id
    LEFT JOIN profiles p ON p.user_id = r.helper_id LEFT JOIN orders o ON o.id = r.order_id
    WHERE r.elder_id = $1 ORDER BY r.id DESC LIMIT 50`, [elderId]);
  return rows.map(({ order_state, ...r }) => ({ ...r, id: String(r.id), status: statusOf({ ...r, order_state }), amount_paise: r.amount_paise == null ? null : Number(r.amount_paise) }));
}

// Only an open, unexpired request can be closed: the helper declines it, or the elder takes it back.
async function closeRequest(who, column, requestId, state, action) {
  return tx(async c => {
    const r = (await c.query(`SELECT * FROM pay_requests WHERE id = $1 AND ${column} = $2 AND state = 'open' FOR UPDATE`, [requestId, who])).rows[0];
    if (!r || lapsed(r)) throw new HttpError(404, 'not_found');
    await c.query('UPDATE pay_requests SET state = $1 WHERE id = $2', [state, requestId]);
    await audit(c, who, action, 'pay_request:' + requestId, {});
    return r;
  });
}
export async function declinePayRequest(helperId, requestId) {
  const r = await closeRequest(helperId, 'helper_id', requestId, 'declined', 'pay_request.declined');
  await notify(r.elder_id, 'pay_request_declined', 'Request declined', 'Your family member cannot pay this bill. You can ask someone else or pay it yourself.', { requestId: String(r.id) }).catch(() => {});
  return { ok: true };
}
export async function cancelPayRequest(elderId, requestId) {
  await closeRequest(elderId, 'elder_id', requestId, 'cancelled', 'pay_request.cancelled');
  return { ok: true };
}

// The helper's own tap is their consent to pay with their own UPI app: for the amount they saw, and only once.
export async function acceptPayRequest(helperId, requestId, idempotencyKey, seenPaise) {
  const req = (await query("SELECT * FROM pay_requests WHERE id = $1 AND helper_id = $2 AND state = 'open'", [requestId, helperId])).rows[0];
  if (!req || lapsed(req)) throw new HttpError(404, 'not_found');
  const bill = await fetchSavedBill(req.elder_id, req.saved_bill_id);
  if (seenPaise != null && Number(seenPaise) !== bill.amountPaise) throw new HttpError(409, 'amount_changed', 'The bill amount changed. Please check it again.');
  return tx(async c => {
    // One at a time for each bill, so two helpers (or a double tap) cannot both pay it.
    await c.query('SELECT id FROM saved_bills WHERE id = $1 FOR UPDATE', [req.saved_bill_id]);
    if (!(await c.query("SELECT 1 FROM pay_requests WHERE id = $1 AND state = 'open'", [requestId])).rows.length) throw new HttpError(404, 'not_found');
    const o = await helperOrder(c, helperId, req.elder_id, req.saved_bill_id, bill, req.created_at, 'req-' + requestId + '-' + String(idempotencyKey || '').slice(0, 40));
    await c.query("UPDATE pay_requests SET state = 'accepted', order_id = $1 WHERE id = $2", [o.id, requestId]);
    await audit(c, helperId, 'pay_request.accepted', 'order:' + o.id, { amountPaise: bill.amountPaise });
    return { orderId: String(o.id), amountPaise: bill.amountPaise, biller: bill.biller };
  });
}

// The helper's order for the elder's bill, paid from the helper's own UPI app. Refuses a bill that is already
// paid (since `since`) or being paid. Runs inside the caller's transaction, with the saved bill locked.
async function helperOrder(c, helperId, elderId, savedBillId, bill, since, key) {
  const dup = (await c.query('SELECT id FROM orders WHERE user_id = $1 AND idempotency_key = $2', [elderId, key])).rows[0];
  if (dup) return dup;
  const paid = (await c.query(`SELECT 1 FROM orders WHERE saved_bill_id = $1 AND (state IN ('APPROVED','UPI_PENDING','UPI_PAID','BILL_PENDING') OR (state = 'BILL_CONFIRMED' AND created_at > $2))`, [savedBillId, since])).rows.length;
  if (paid) throw new HttpError(409, 'already_paid', 'This bill is already paid or being paid.');
  const o = (await c.query("INSERT INTO orders (user_id, kind, saved_bill_id, amount_paise, state, idempotency_key, paid_by_user_id) VALUES ($1,'bill',$2,$3,'CREATED',$4,$5) RETURNING id",
    [elderId, savedBillId, bill.amountPaise, key, helperId])).rows[0];
  await c.query("INSERT INTO payment_events (order_id, from_state, to_state, source) VALUES ($1, NULL, 'CREATED', 'app')", [o.id]);
  await transition(c, o.id, 'APPROVED', 'app');
  return o;
}

// "Pay for family" without being asked: a helper or approver the elder confirmed pays one of the elder's bills
// from their own UPI app, for the amount they saw. The elder is told once the bill is paid (orders.afterUpiPaid).
export async function payForElder(helperId, { elder_id, saved_bill_id, idempotency_key, amount_paise }) {
  const ok = (await query("SELECT 1 FROM family_links WHERE elder_id = $1 AND member_id = $2 AND role IN ('helper','approver') AND consent_at IS NOT NULL AND revoked_at IS NULL", [elder_id, helperId])).rows.length;
  const own = ok && (await query('SELECT 1 FROM saved_bills WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL', [saved_bill_id, elder_id])).rows.length;
  if (!own) throw new HttpError(404, 'not_found');
  const key = String(idempotency_key || '');
  if (key.length < 8 || key.length > 60) throw new HttpError(400, 'bad_idempotency_key');
  const bill = await fetchSavedBill(helperId, saved_bill_id);
  if (Number(amount_paise) !== bill.amountPaise) throw new HttpError(409, 'amount_changed', 'The bill amount changed. Please check it again.');
  return tx(async c => {
    await c.query('SELECT id FROM saved_bills WHERE id = $1 FOR UPDATE', [saved_bill_id]);
    // Paid this month already counts as paid: a bill confirmed in the last 20 days is not paid again.
    const o = await helperOrder(c, helperId, elder_id, saved_bill_id, bill, new Date(Date.now() - 20 * 24 * 3600000), 'for-' + key);
    await audit(c, helperId, 'family.paid_for', 'order:' + o.id, { amountPaise: bill.amountPaise });
    return { orderId: String(o.id), amountPaise: bill.amountPaise, biller: bill.biller };
  });
}

// The elder's bills, for a helper or approver they confirmed. Consumer numbers stay masked.
export async function elderBills(helperId, elderId) {
  const ok = (await query("SELECT 1 FROM family_links WHERE elder_id = $1 AND member_id = $2 AND role IN ('helper','approver') AND consent_at IS NOT NULL AND revoked_at IS NULL", [elderId, helperId])).rows.length;
  if (!ok) throw new HttpError(404, 'not_found');
  return listBills(elderId);
}
