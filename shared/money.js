// Money is integer paise everywhere. Convert only for display and speech.
export function toPaise(rupees) {
  const n = Number(rupees);
  if (!Number.isFinite(n) || n < 0) throw new Error('bad amount');
  return Math.round(n * 100);
}
export function toRupees(paise) { return paise / 100; }
export function formatRupees(paise, lang = 'en') {
  const locale = { hi: 'hi-IN', ta: 'ta-IN', bn: 'bn-IN', en: 'en-IN' }[lang] || 'en-IN';
  const whole = paise % 100 === 0;
  return '₹' + (paise / 100).toLocaleString(locale, { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
}
