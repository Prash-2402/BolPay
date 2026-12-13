// Cashfree Payment Gateway (docs checked 2026-12-13: /pg/orders, hosted checkout, /pg/orders/sessions, webhooks).
// Normally the person pays on Cashfree's own page (public/checkout.html opens it). CASHFREE_S2S=true asks for a direct
// UPI link instead; Cashfree must first enable that ("S2S") on the account.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { HttpError } from '../../http/errors.js';

export const name = 'cashfree';
const API_VERSION = '2026-01-01';

export const isLive = () => process.env.CASHFREE_ENV === 'production';
const EXPIRY_MS = 20 * 60000; // after this nobody can pay the order any more
function base() { return isLive() ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg'; }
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

// The random part keeps teammates who share one Cashfree account, each with their own database, from colliding.
const providerOrderId = order => 'bp_' + order.id + '_' + randomBytes(5).toString('hex');

// Creates the Cashfree order and returns Cashfree's page (or UPI link) for it; neither is built by BolPay.
// base: how the person's phone reaches this server, so Cashfree's page can come back to it.
export async function createUpi(order, customer, base) {
  const oid = providerOrderId(order);
  const created = await call('POST', '/orders', {
    order_id: oid, order_amount: Number(order.amount_paise) / 100, order_currency: 'INR',
    customer_details: { customer_id: 'user_' + customer.id, customer_phone: customer.phone },
    order_expiry_time: new Date(Date.now() + EXPIRY_MS).toISOString(),
    order_meta: {
      payment_methods: 'upi', // one way to pay: cards, loans and wallets would only confuse
      return_url: base ? base + '/checkout.html?done=1&order=' + order.id : undefined,
      notify_url: /^https:/.test(process.env.PUBLIC_BASE_URL || '') ? process.env.PUBLIC_BASE_URL.replace(/\/$/, '') + '/api/webhooks/cashfree/pg' : undefined
    }
  }, {}, oid);
  const session = created.payment_session_id;
  if (typeof session !== 'string' || !session) throw new HttpError(502, 'provider_error', 'The payment partner did not respond correctly.');
  // After #, so the session is never sent to our server or written in its logs.
  if (process.env.CASHFREE_S2S !== 'true') return { providerOrderId: oid, practice: false, intentLink: null,
    checkoutPath: '/checkout.html#' + new URLSearchParams({ mode: isLive() ? 'production' : 'sandbox', order: String(order.id), session }) };
  const pay = await call('POST', '/orders/sessions', { payment_session_id: session, payment_method: { upi: { channel: 'link' } } },
    { 'x-client-device': 'mobile', 'x-client-os': 'android', 'x-client-browser': 'others', 'x-client-rendering-type': 'native' });
  const link = pay?.data?.payload?.default;
  if (typeof link !== 'string' || !link.startsWith('upi://')) throw new HttpError(502, 'provider_error', 'No UPI link from the payment partner.');
  return { providerOrderId: oid, intentLink: link, practice: false };
}

const orderPath = id => '/orders/' + encodeURIComponent(id);
const read = o => ({ status: { PAID: 'paid', ACTIVE: 'pending', EXPIRED: 'expired', TERMINATED: 'failed' }[o.order_status] || 'pending', amount: o.order_amount, currency: o.order_currency });

// 'paid' | 'pending' | 'expired' | 'failed'. Cashfree keeps an order open after a failed attempt, so the attempts are
// read too. The order is closed before it counts as failed: nobody can pay it later by accident.
export async function orderStatus(providerOrderId) {
  const now = read(await call('GET', orderPath(providerOrderId)));
  if (now.status !== 'pending') return now;
  const tries = await call('GET', orderPath(providerOrderId) + '/payments');
  const over = Array.isArray(tries) && tries.length && tries.every(p => ['FAILED', 'CANCELLED', 'USER_DROPPED', 'VOID'].includes(p.payment_status));
  return over ? closeOrder(providerOrderId) : now;
}
// Stops an order from being paid. If it was paid a moment ago, that is what comes back.
export async function closeOrder(providerOrderId) {
  await call('PATCH', orderPath(providerOrderId), { order_status: 'TERMINATED' }).catch(() => {}); // already over, or paid
  return read(await call('GET', orderPath(providerOrderId)));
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
