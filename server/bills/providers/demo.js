// Demo bill provider: mock billers from shared/billers.js, no keys needed.
import { BILLERS, getBill } from '../../../shared/billers.js';
import { randomBytes } from 'node:crypto';

export const name = 'demo';

export function listBillers() {
  return Object.entries(BILLERS).map(([id, b]) => ({ providerBillerId: id, name: b.name, category: id, verified: true }));
}

export async function fetchBill(providerBillerId) {
  const bill = getBill(providerBillerId);
  if (bill.amount == null) return null; // mobile is a recharge, not a bill
  return {
    amountPaise: bill.amount * 100, lastMonthPaise: bill.lastMonthAmount * 100,
    dueDate: bill.due.toISOString().slice(0, 10), customerName: 'Demo Customer', providerRef: 'DF' + randomBytes(5).toString('hex')
  };
}

export async function payBill() { return { ok: true, billerRef: 'DB' + randomBytes(6).toString('hex').toUpperCase() }; }
