// Recharge plans. Demo plans until a partner plan API is connected (Verify the partner's plan API).
import { HttpError } from '../http/errors.js';

const DEMO_PLANS = [
  { id: 'demo-99', pricePaise: 9900, days: 14, data: '1 GB total' },
  { id: 'demo-199', pricePaise: 19900, days: 28, data: '1.5 GB a day' },
  { id: 'demo-299', pricePaise: 29900, days: 28, data: '2 GB a day' },
  { id: 'demo-499', pricePaise: 49900, days: 56, data: '1.5 GB a day' }
];

export function listPlans() {
  if ((process.env.BILL_PROVIDER || 'demo') !== 'demo') throw new HttpError(503, 'key_not_set', 'Recharge plans are not set up.');
  return DEMO_PLANS;
}
export function planById(id) { return listPlans().find(p => p.id === id) || null; }
