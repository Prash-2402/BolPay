// Cashfree Payment Gateway (docs checked 2026-12-11: /pg/orders, /pg/orders/sessions, webhooks).
// Order Pay (UPI "link" channel) needs the S2S flag enabled on the Cashfree account (ask Cashfree support).
import { createHmac, timingSafeEqual } from 'node:crypto';
import { HttpError } from '../../http/errors.js';

export const name = 'cashfree';
const API_VERSION = '2026-01-01';

function base() { return process.env.CASHFREE_ENV === 'production' ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg'; }
function keys() {
  const id = process.env.CASHFREE_PG_APP_ID, secret = process.env.CASHFREE_PG_SECRET;
  if (!id || !secret) throw new HttpError(503, 'key_not_set', 'Cashfree keys are not set.');
  return { id, secret };
}

async function call(method, path, body, extraHeaders = {}, idem) {
  const { id, secret } = keys();
  const headers = { 'content-type': 'application/json', accept: 'application/json', 'x-client-id': id, 'x-client-secret': secret, 'x-api-version': API_VERSION, ...extraHeaders };
  if (idem) headers['x-idempotency-key'] = idem;
  const res = await fetch(base() + path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new HttpError(502, 'provider_error', 'The payment partner did not respond correctly.'); e.provider = out?.code || res.status; throw e; }
  return out;
}

export const providerOrderId = order => 'bp_' + order.id;

// Creates the Cashfree order and returns the UPI intent link from Cashfree (never built by BolPay).
export async function createUpi(order, customer) {
  const oid = providerOrderId(order);
  const created = await call('POST', '/orders', {
    order_id: oid, order_amount: Number(order.amount_paise) / 100, order_currency: 'INR',
    customer_details: { customer_id: 'user_' + customer.id, customer_phone: customer.phone },
    order_meta: process.env.PUBLIC_BASE_URL ? { notify_url: process.env.PUBLIC_BASE_URL.replace(/\/$/, '') + '/api/webhooks/cashfree/pg' } : undefined
  }, {}, oid);
  const pay = await call('POST', '/orders/sessions', { payment_session_id: created.payment_session_id, payment_method: { upi: { channel: 'link' } } },
    { 'x-client-device': 'mobile', 'x-client-os': 'android', 'x-client-browser': 'others', 'x-client-rendering-type': 'native' });
  const link = pay?.data?.payload?.default;
  if (typeof link !== 'string' || !link.startsWith('upi://')) throw new HttpError(502, 'provider_error', 'No UPI link from the payment partner.');
  return { providerOrderId: oid, intentLink: link, practice: false };
}

// 'paid' | 'pending' | 'expired' | 'failed'
export async function orderStatus(providerOrderId) {
  const o = await call('GET', '/orders/' + encodeURIComponent(providerOrderId));
  return { status: { PAID: 'paid', ACTIVE: 'pending', EXPIRED: 'expired', TERMINATED: 'failed' }[o.order_status] || 'pending', amount: o.order_amount, currency: o.order_currency };
}

// HMAC-SHA256 (base64) with the client secret. Cashfree's samples sign timestamp + rawBody; one page shows
// timestamp + '.' + rawBody, so both are accepted (both need the secret). Verify against a real sandbox webhook.
export function verifyWebhook(rawBody, signature, timestamp, now = Date.now()) {
  const secret = process.env.CASHFREE_PG_WEBHOOK_SECRET || process.env.CASHFREE_PG_SECRET;
  if (!secret || !signature || !timestamp) return false;
  const ts = Number(timestamp);
  const ms = ts < 1e12 ? ts * 1000 : ts;
  if (!Number.isFinite(ms) || Math.abs(now - ms) > 5 * 60 * 1000) return false;
  const given = Buffer.from(String(signature));
  return [timestamp + rawBody, timestamp + '.' + rawBody].some(str => {
    const mac = Buffer.from(createHmac('sha256', secret).update(str).digest('base64'));
    return mac.length === given.length && timingSafeEqual(mac, given);
  });
}
