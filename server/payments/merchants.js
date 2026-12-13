// Saved shops (feature plan 2026-12, feature 4). A person scans a shop's UPI QR once, gives it a name they will
// say ("grocery shop"), and later pays it by tap or voice. The nickname is only a label: the screen and the voice
// always show the shop's own name and masked UPI ID before any payment, and the UPI app shows the bank's name.
import { createHash } from 'node:crypto';
import { query, tx } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import { seal, open, tryOpen } from '../crypto.js';
import { audit } from '../audit/audit.js';
import { parseUpiQr, maskVpa } from '../../shared/shop-qr.js';

const MAX_SAVED = 20;
const hashVpa = vpa => createHash('sha256').update('vpa|' + vpa).digest('hex');
const cleanNickname = v => String(v || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);
const shown = r => ({ id: String(r.id), nickname: r.nickname, payeeName: r.payee_name, vpa: maskVpa(open(r.vpa)), createdAt: r.created_at });

export async function listMerchants(userId) {
  const { rows } = await query('SELECT * FROM saved_merchants WHERE user_id = $1 AND deleted_at IS NULL ORDER BY nickname', [userId]);
  return rows.filter(r => tryOpen(r.vpa)).map(shown); // one that can no longer be read must be scanned again
}

// Saves a scanned QR. If a shop with this nickname is already saved with a different UPI ID, the person must
// confirm the change: a swapped QR sticker is a known trick.
export async function addMerchant(userId, { qr, nickname, confirm_change }) {
  const p = parseUpiQr(qr);
  if (!p.ok) throw new HttpError(400, 'bad_qr', 'This QR code cannot be used for paying a shop.');
  const nick = cleanNickname(nickname);
  if (nick.length < 2) throw new HttpError(400, 'bad_nickname', 'Please give the shop a name.');
  const hash = hashVpa(p.vpa);
  const existing = (await query('SELECT * FROM saved_merchants WHERE user_id = $1 AND deleted_at IS NULL', [userId])).rows;
  const same = existing.filter(r => tryOpen(r.vpa)).find(r => r.vpa_hash === hash);
  if (same) return { ...shown(same), duplicate: true };
  const clash = existing.find(r => r.nickname.toLowerCase() === nick.toLowerCase());
  if (clash && !confirm_change) throw new HttpError(409, 'upi_changed', 'This shop is already saved with a different UPI ID. Ask the shopkeeper before you save the new one.');
  if (existing.length - (clash ? 1 : 0) >= MAX_SAVED) throw new HttpError(400, 'too_many', 'You can save up to 20 shops.');
  return tx(async c => {
    if (clash) await c.query('UPDATE saved_merchants SET deleted_at = now() WHERE id = $1', [clash.id]);
    const r = (await c.query('INSERT INTO saved_merchants (user_id, nickname, payee_name, vpa, vpa_hash) VALUES ($1,$2,$3,$4,$5) RETURNING *', [userId, nick, p.name, seal(p.vpa), hash])).rows[0];
    await audit(c, userId, clash ? 'merchant.replaced' : 'merchant.saved', 'merchant:' + r.id, {});
    return shown(r);
  });
}

export async function renameMerchant(userId, id, { nickname }) {
  const nick = cleanNickname(nickname);
  if (nick.length < 2) throw new HttpError(400, 'bad_nickname', 'Please give the shop a name.');
  const r = (await query('UPDATE saved_merchants SET nickname = $1 WHERE id = $2 AND user_id = $3 AND deleted_at IS NULL RETURNING *', [nick, id, userId])).rows[0];
  if (!r) throw new HttpError(404, 'not_found');
  return shown(r);
}

export async function removeMerchant(userId, id) {
  return tx(async c => {
    const r = (await c.query('UPDATE saved_merchants SET deleted_at = now() WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL RETURNING id', [id, userId])).rows[0];
    if (!r) throw new HttpError(404, 'not_found');
    await audit(c, userId, 'merchant.removed', 'merchant:' + id, {});
    return { ok: true };
  });
}

// For starting a payment: the full UPI ID, only on the server.
export async function merchantForPay(c, userId, id) {
  const r = (await c.query('SELECT * FROM saved_merchants WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL', [id, userId])).rows[0];
  return r && { id: r.id, name: r.payee_name || r.nickname, vpa: open(r.vpa) };
}
