// Reads a shop's UPI QR code safely. Only the standard upi://pay form is accepted; anything else (web links,
// "collect" requests, other apps' codes) is refused, because a QR is an easy way to trick someone.
// Returns { ok: true, vpa, name, amountPaise? } or { ok: false, reason }.
export const VPA = /^[a-z0-9][a-z0-9.\-_]{1,63}@[a-z][a-z0-9]{1,63}$/;

export function normalVpa(value) { return String(value || '').trim().toLowerCase(); }

export function parseUpiQr(text) {
  const raw = String(text || '').trim();
  if (raw.length > 1000) return { ok: false, reason: 'too_long' };
  const m = /^upi:\/\/([a-z]+)\?(.*)$/i.exec(raw);
  if (!m) return { ok: false, reason: 'not_upi' };
  if (m[1].toLowerCase() !== 'pay') return { ok: false, reason: 'not_pay' };
  let params;
  try { params = new URLSearchParams(m[2]); } catch { return { ok: false, reason: 'malformed' }; }
  if (params.getAll('pa').length !== 1) return { ok: false, reason: 'no_payee' };
  const vpa = normalVpa(params.get('pa'));
  if (!VPA.test(vpa)) return { ok: false, reason: 'bad_payee' };
  const name = String(params.get('pn') || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 60);
  let amountPaise;
  if (params.has('am')) {
    const am = String(params.get('am')).trim();
    if (!/^\d{1,7}(\.\d{1,2})?$/.test(am)) return { ok: false, reason: 'bad_amount' };
    amountPaise = Math.round(Number(am) * 100);
    if (!amountPaise) amountPaise = undefined;
  }
  if (params.has('cu') && String(params.get('cu')).toUpperCase() !== 'INR') return { ok: false, reason: 'not_inr' };
  return { ok: true, vpa, name, ...(amountPaise ? { amountPaise } : {}) };
}

// Shown on screen: enough to recognise the shop, not the whole ID. "ramstores@okaxis" -> "ra•••••@okaxis".
export function maskVpa(vpa) {
  const [user, bank] = String(vpa).split('@');
  return (user.length <= 2 ? user : user.slice(0, 2) + '•'.repeat(Math.min(user.length - 2, 6))) + '@' + (bank || '');
}

// The link that opens the person's own UPI app, pointed straight at the shop. BolPay never holds the money.
export function upiPayLink({ vpa, name, amountPaise, note = 'BolPay' }) {
  const p = new URLSearchParams({ pa: vpa, pn: name || vpa, am: (amountPaise / 100).toFixed(2), cu: 'INR', tn: note });
  return 'upi://pay?' + p.toString();
}
