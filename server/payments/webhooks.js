// Cashfree PG webhook: verify signature on the raw body, match order id, amount and currency, then move state.
import { query, tx } from '../db/pool.js';
import { readRaw, send } from '../http/json.js';
import { verifyWebhook } from './providers/cashfree.js';
import { afterUpiPaid } from './orders.js';
import { transition } from './state.js';
import { audit } from '../audit/audit.js';

export async function cashfreePg(req, res) {
  const raw = (await readRaw(req, 256 * 1024)).toString('utf8');
  if (!verifyWebhook(raw, req.headers['x-webhook-signature'], req.headers['x-webhook-timestamp'])) return send(res, 401, { error: 'bad_signature' });
  let body; try { body = JSON.parse(raw); } catch { return send(res, 400, { error: 'bad_json' }); }
  const oid = body?.data?.order?.order_id, amount = Number(body?.data?.order?.order_amount), currency = body?.data?.order?.order_currency || 'INR';
  const status = body?.data?.payment?.payment_status, eventId = 'cf_' + (body?.data?.payment?.cf_payment_id ?? '') + '_' + status;
  const order = (await query('SELECT id, user_id, amount_paise, currency, state FROM orders WHERE provider_order_id = $1', [oid])).rows[0];
  if (!order || Math.round(amount * 100) !== Number(order.amount_paise) || currency !== order.currency) {
    await tx(c => audit(c, null, 'webhook.mismatch', 'provider_order:' + String(oid).slice(0, 60), { amount, currency, type: body?.type }));
    return send(res, 200, { ok: true }); // acknowledged, no state change
  }
  try {
    if (body.type === 'PAYMENT_SUCCESS_WEBHOOK' && status === 'SUCCESS' && order.state === 'UPI_PENDING') await afterUpiPaid(order.id, 'webhook', eventId);
    else if (status === 'FAILED' && order.state === 'UPI_PENDING') await tx(c => transition(c, order.id, 'UPI_FAILED', 'webhook', eventId));
  } catch (e) { if (e.code !== 'bad_transition') throw e; }
  return send(res, 200, { ok: true });
}
