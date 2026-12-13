// Recharge operators and plans. RECHARGE_PROVIDER=demo (default) gives sample plans; cashfree gives live ones once
// Cashfree has enabled prepaid recharge on the account (docs read 2026-12-13: /bbps/cou/v1/recharge).
import { HttpError } from '../http/errors.js';

export const OPERATORS = [{ id: 'jio', name: 'Jio' }, { id: 'airtel', name: 'Airtel' }, { id: 'vi', name: 'Vi' }, { id: 'bsnl', name: 'BSNL' }];
const SAMPLE = [[9900, 14, '1 GB total'], [19900, 28, '1.5 GB a day'], [29900, 28, '2 GB a day'], [49900, 56, '1.5 GB a day']];
const planId = (operator, paise) => operator + '-' + paise;
export const isLiveRecharge = () => process.env.RECHARGE_PROVIDER === 'cashfree';

export function cleanNumber(value) {
  const digits = String(value ?? '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
  if (!/^[6-9]\d{9}$/.test(digits)) throw new HttpError(400, 'bad_phone', 'Enter a 10-digit Indian mobile number.');
  return digits;
}
const operatorOf = id => { const o = OPERATORS.find(x => x.id === id); if (!o) throw new HttpError(400, 'bad_operator', 'Please choose the mobile company.'); return o; };

async function call(method, path, body) {
  const id = process.env.CASHFREE_RECHARGE_APP_ID || process.env.CASHFREE_PG_APP_ID, secret = process.env.CASHFREE_RECHARGE_SECRET || process.env.CASHFREE_PG_SECRET;
  if (!id || !secret) throw new HttpError(503, 'key_not_set', 'Cashfree keys are not set.');
  const base = process.env.CASHFREE_ENV === 'production' ? 'https://api.cashfree.com' : 'https://sandbox.cashfree.com';
  const res = await fetch(base + '/bbps/cou/v1/recharge' + path, { method, signal: AbortSignal.timeout(12000), body: body ? JSON.stringify(body) : undefined,
    headers: { 'content-type': 'application/json', 'x-client-id': id, 'x-client-secret': secret, 'x-api-version': '2026-01-01' } });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) { console.warn('recharge provider:', res.status, out.code ?? ''); throw new HttpError(502, 'provider_error', 'The payment partner did not respond correctly.'); }
  return out.data ?? {};
}

export async function listPlans(operator, number) {
  operatorOf(operator);
  if (!isLiveRecharge()) return { sample: true, plans: SAMPLE.map(([pricePaise, days, data]) => ({ id: planId(operator, pricePaise), pricePaise, days, data })) };
  const { plans = [] } = await call('GET', '/plans?' + new URLSearchParams({ operator: operator.toUpperCase(), mobile_number: cleanNumber(number) }));
  const seen = new Set();
  return { sample: false, plans: plans.filter(p => p.amount > 0 && !seen.has(p.amount) && seen.add(p.amount)).slice(0, 40).map(p => {
    const paise = Math.round(p.amount * 100);
    return { id: planId(operator, paise), pricePaise: paise, days: parseInt(p.validity, 10) || null, data: [p.data, p.voice].filter(Boolean).join(', ').slice(0, 120) };
  }) };
}
// The server looks the plan up again, so the price always comes from here and not from the phone.
export async function checkRecharge(id, operator, number) {
  const phone = cleanNumber(number), plan = (await listPlans(operator, phone)).plans.find(p => p.id === id);
  if (!plan) throw new HttpError(404, 'not_found');
  return { plan, operator: operatorOf(operator).id, number: phone };
}

// Sending the same reference again never recharges twice: it returns how the first one is doing.
export async function doRecharge(order) {
  if (!isLiveRecharge()) return { ok: true, billerRef: 'DEMO' + order.id };
  const r = await call('POST', '/request', { reference_id: String(order.provider_order_id), recharge_number: order.recharge_number, operator: order.recharge_operator.toUpperCase(), recharge_amount: Number(order.amount_paise) / 100, service_type: 'MOBILE' });
  return r.status === 'SUCCESS' ? { ok: true, billerRef: r.operator_ref ?? order.provider_order_id } : r.status === 'FAILED' ? { ok: false } : { ok: false, pending: true };
}
