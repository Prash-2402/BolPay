// Saved bills; amounts not fetched yet are fetched once, then the list is read again.
import { api } from './client';

export async function loadBills(show: (bills: any[]) => void) {
  const { bills } = await api('/api/bills');
  show(bills);
  const missing = bills.filter((b: any) => b.category !== 'mobile' && b.amountPaise == null);
  if (!missing.length) return;
  await Promise.all(missing.map((b: any) => api('/api/bills/' + b.id + '/fetch', { method: 'POST' }).catch(() => null)));
  show((await api('/api/bills')).bills);
}
