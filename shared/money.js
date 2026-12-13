// Money is integer paise everywhere. Convert only for display and speech.
export function toPaise(rupees) {
  const n = Number(rupees);
  if (!Number.isFinite(n) || n < 0) throw new Error('bad amount');
  return Math.round(n * 100);
}
export function toRupees(paise) { return paise / 100; }
// The current month in India as YYYY-MM; back = 1 for the month before.
export function indiaMonth(back = 0, now = Date.now()) {
  const d = new Date(now + 5.5 * 3600000);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1)).toISOString().slice(0, 7);
}
// Only what a partner or the family member confirmed counts as paid (rule 20), and not what a helper paid with their
// own money. category: one kind of bill.
export function paidPaise(items, category = null) {
  return items.filter(i => !i.paidByFamily && ['BILL_CONFIRMED', 'RECEIVED_CONFIRMED'].includes(i.state) && (!category || (i.kind === 'recharge' ? 'mobile' : i.category) === category))
    .reduce((sum, i) => sum + i.amountPaise, 0);
}
export function formatRupees(paise, lang = 'en') {
  const locale = { hi: 'hi-IN', ta: 'ta-IN', bn: 'bn-IN', kn: 'kn-IN', en: 'en-IN' }[lang] || 'en-IN';
  const whole = paise % 100 === 0;
  return '₹' + (paise / 100).toLocaleString(locale, { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
}
