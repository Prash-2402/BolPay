// Reads a UPI payment QR code. Nothing here opens or pays anything, and nothing a code says is trusted: anyone can
// print any name. Codes that are unusual in any way are refused rather than repaired.
export const SCAN_MAX_PAISE = 200000; // ₹2,000 (Default)
export const VPA = /^[a-z0-9.\-_]{2,100}@[a-z][a-z0-9.\-]{1,63}$/i;
// Enough to recognise an ID, not enough to copy it: ra***@okbank
export const maskVpa = v => v.slice(0, 2) + '***' + v.slice(v.indexOf('@'));
const bad = reason => ({ ok: false, reason });
// Invisible and direction-changing characters can make a name read differently from how it is written.
export const cleanName = s => String(s ?? '').normalize('NFC').replace(/\p{Cf}/gu, '').replace(/[\p{C}\p{Z}]+/gu, ' ').trim().slice(0, 50);

// "10", "10.5" and "10.00" only; null when it is not a plain amount.
export function paiseOf(text) {
  const m = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(String(text));
  return m ? Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0')) : null;
}

// reason: not_upi (some other code), bad_code (a UPI code that should not be paid), above_limit.
export function readUpiQr(text) {
  const raw = String(text ?? '').trim();
  if (!/^upi:/i.test(raw)) return bad('not_upi');
  // Many printed codes have plain spaces in the name; any other space or line break is refused.
  const m = /^upi:\/\/pay\/?\?([^\s#]+)$/i.exec(raw.replace(/ /g, '%20'));
  if (!m || raw.length > 1000) return bad('bad_code');
  const fields = {};
  for (const piece of m[1].split('&')) {
    if (!piece) continue;
    const [k, ...v] = piece.split('=');
    const key = k.toLowerCase();
    if (Object.hasOwn(fields, key)) return bad('bad_code'); // two names or two amounts: which one would be paid?
    try { fields[key] = decodeURIComponent(v.join('=').replace(/\+/g, ' ')); } catch { return bad('bad_code'); }
  }
  const vpa = (fields.pa ?? '').trim();
  if (!VPA.test(vpa) || (fields.cu && fields.cu.toUpperCase() !== 'INR')) return bad('bad_code');
  const given = fields.am ? paiseOf(fields.am.trim()) : 0;
  if (given === null) return bad('bad_code');
  if (given > SCAN_MAX_PAISE) return bad('above_limit');
  return { ok: true, vpa, name: cleanName(fields.pn) || vpa, note: cleanName(fields.tn), amountPaise: given || null, signed: Boolean(fields.sign),
    merchant: Boolean(fields.mc && !/^0*$/.test(fields.mc)), query: m[1] };
}

// The link for the UPI app. A code that already has an amount is passed on exactly as it was. A signed code cannot be
// changed, so its amount is typed in the UPI app.
export function payLink(code, amountPaise) {
  if (code.amountPaise || code.signed) return 'upi://pay?' + code.query;
  const kept = code.query.split('&').filter(p => p && !/^(am|cu)=/i.test(p + (p.includes('=') ? '' : '=')));
  return 'upi://pay?' + [...kept, 'am=' + (amountPaise / 100).toFixed(2), 'cu=INR'].join('&');
}

// Text for a QR code that asks for an exact amount. Any UPI app can scan it.
export function qrText({ vpa, name, amountPaise, note }) {
  return 'upi://pay?' + Object.entries({ pa: vpa, pn: name, am: (amountPaise / 100).toFixed(2), cu: 'INR', tn: note })
    .map(([k, v]) => k + '=' + encodeURIComponent(v).replace(/%40/g, '@')).join('&');
}
