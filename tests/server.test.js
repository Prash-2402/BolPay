// Server safety rules against a real Postgres (DATABASE_URL_TEST). The test database is wiped first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createHmac } from 'node:crypto';

const url = process.env.DATABASE_URL_TEST;
const skip = url ? false : 'DATABASE_URL_TEST not set';
let m = {};

async function rejects(p, code) {
  await assert.rejects(p, e => { assert.equal(e.code, code); return true; });
}

test.before(async () => {
  if (!url) return;
  process.env.DATABASE_URL = url;
  process.env.PAYMENT_PROVIDER = 'demo'; process.env.BILL_PROVIDER = 'demo';
  const pool = await import('../server/db/pool.js');
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await (await import('../server/db/migrate.js')).migrate(() => {});
  m = {
    pool,
    sessions: await import('../server/auth/sessions.js'),
    bills: await import('../server/bills/saved-bills.js'),
    orders: await withChallenges(await import('../server/payments/orders.js')),
    challenge: await import('../server/payments/challenge.js'),
    webhooks: await import('../server/payments/webhooks.js'),
    merchants: await import('../server/payments/merchants.js'),
    risk: await import('../server/payments/risk.js'),
    userReminders: await import('../server/reminders/user-reminders.js'),
    state: await import('../server/payments/state.js'),
    safety: await import('../server/safety/safety.js'),
    family: await import('../server/family/family.js'),
    circle: await import('../server/circle/circle.js'),
    tokens: await import('../server/auth/tokens.js'),
    media: await import('../server/media/store.js'),
    profiles: await import('../server/users/profiles.js'),
    notify: await import('../server/notify/notify.js')
  };
});
test.after(async () => { if (m.pool) await m.pool.closePool(); });

// Every order needs a server-issued challenge (E1). Tests that are about other rules get one automatically, exactly
// as the app does; consent.challenge: false (or a string) is passed through untouched to test the challenge itself.
async function withChallenges(orders) {
  const { issueChallenge } = await import('../server/payments/challenge.js');
  return { ...orders, rawCreateOrder: orders.createOrder, createOrder: async (userId, deviceId, body) => {
    if (!body?.consent || 'challenge' in body.consent) {
      const consent = body?.consent && body.consent.challenge === false ? { ...body.consent, challenge: undefined } : body?.consent;
      return orders.createOrder(userId, deviceId, { ...body, consent });
    }
    const amount_paise = Number(body.amount_paise);
    const { challenge } = Number.isSafeInteger(amount_paise) && amount_paise > 0 ? await issueChallenge(userId, deviceId, { ...body, amount_paise }).catch(() => ({ challenge: 'x'.repeat(30) })) : { challenge: 'x'.repeat(30) };
    return orders.createOrder(userId, deviceId, { ...body, consent: { ...body.consent, challenge } });
  } };
}

let n = 0;
async function user(phone) {
  const s = await m.sessions.signIn(phone, 'test');
  await m.bills.seedDemoBills(s.userId);
  const dev = (await m.pool.query('SELECT id FROM devices WHERE user_id = $1 ORDER BY id LIMIT 1', [s.userId])).rows[0].id;
  return { id: s.userId, dev: String(dev) };
}
async function billOf(u, category) {
  const b = (await m.bills.listBills(u.id)).find(x => x.category === category);
  return m.bills.fetchSavedBill(u.id, b.id);
}
const order = (f, extra = {}) => ({ kind: 'bill', saved_bill_id: f.savedBillId, amount_paise: f.amountPaise, idempotency_key: 'key-' + (++n) + '-xxxx',
  consent: { utterance: 'haan', lang: 'hi', amount_paise: f.amountPaise, scam_answer: 'no', ...(extra.consent || {}) }, ...extra.body });

test('access tokens: valid, tampered and expired', { skip }, () => {
  const t = m.tokens.signAccess(1, 2);
  assert.deepEqual(m.tokens.verifyAccess(t), { userId: '1', deviceId: '2' });
  assert.equal(m.tokens.verifyAccess(t.slice(0, -2) + 'xx'), null);
  assert.equal(m.tokens.verifyAccess(m.tokens.signAccess(1, 2, Date.now() - 16 * 60000)), null);
});

test('refresh tokens rotate and old ones stop working', { skip }, async () => {
  const s = await m.sessions.signIn('9000000001', 'test');
  const next = await m.sessions.refreshSession(s.refresh);
  await rejects(m.sessions.refreshSession(s.refresh), 'signed_out');
  assert.ok(next.access);
});

test('settings: language, voice speed and text size are saved, other values refused', { skip }, async () => {
  const s = await m.sessions.signIn('9000000040', 'test');
  await m.profiles.updateProfile(s.userId, { lang: 'ta', voiceSpeed: 'slow', textSize: 3 });
  const { profile } = await m.profiles.getMe(s.userId);
  assert.deepEqual([profile.lang, profile.voiceSpeed, profile.textSize], ['ta', 'slow', 3]);
  await rejects(m.profiles.updateProfile(s.userId, { lang: 'fr' }), 'bad_lang');
  await rejects(m.profiles.updateProfile(s.userId, { voiceSpeed: 'fast' }), 'bad_speed');
  await rejects(m.profiles.updateProfile(s.userId, { textSize: 4 }), 'bad_size');
});

test('rule 1: no clear yes, no order', { skip }, async () => {
  const u = await user('9000000002'); const f = await billOf(u, 'electricity');
  await rejects(m.orders.createOrder(u.id, u.dev, order(f, { consent: { utterance: 'kal karenge' } })), 'no_consent');
  await rejects(m.orders.createOrder(u.id, u.dev, order(f, { consent: { utterance: 'haan nahi' } })), 'no_consent');
});

test('rule 2: amount must equal the latest server fetch and the read-back', { skip }, async () => {
  const u = await user('9000000003'); const f = await billOf(u, 'electricity');
  await rejects(m.orders.createOrder(u.id, u.dev, order({ ...f, amountPaise: f.amountPaise - 100 })), 'amount_changed');
  await rejects(m.orders.createOrder(u.id, u.dev, order(f, { consent: { amount_paise: 100 } })), 'amount_mismatch');
});

test('rule 17: scam question before the first payment', { skip }, async () => {
  const u = await user('9000000004'); const f = await billOf(u, 'electricity');
  await rejects(m.orders.createOrder(u.id, u.dev, order(f, { consent: { scam_answer: undefined } })), 'scam_question');
  await rejects(m.orders.createOrder(u.id, u.dev, order(f, { consent: { scam_answer: 'yes' } })), 'scam_question');
});

test('idempotency: the same key never makes a second order', { skip }, async () => {
  const u = await user('9000000005'); const f = await billOf(u, 'electricity');
  const body = order(f);
  const a = await m.orders.createOrder(u.id, u.dev, body);
  const b = await m.orders.createOrder(u.id, u.dev, body);
  assert.equal(a.id, b.id); assert.equal(b.duplicate, true);
});

test('rule 20: receipt only after BILL_CONFIRMED; failed UPI has no receipt', { skip }, async () => {
  const u = await user('9000000006'); const f = await billOf(u, 'electricity');
  const o = await m.orders.createOrder(u.id, u.dev, order(f));
  await m.orders.startUpi(u.id, o.id);
  const before = await m.orders.getOrder(u.id, o.id);
  assert.equal(before.state, 'UPI_PENDING'); assert.equal(before.receipt, null);
  const done = await m.orders.demoComplete(u.id, o.id, 'success');
  assert.equal(done.state, 'BILL_CONFIRMED'); assert.ok(done.receipt.reference);
  const f2 = await billOf(u, 'water');
  const o2 = await m.orders.createOrder(u.id, u.dev, order(f2));
  await m.orders.startUpi(u.id, o2.id);
  const failed = await m.orders.demoComplete(u.id, o2.id, 'fail');
  assert.equal(failed.state, 'UPI_FAILED'); assert.equal(failed.receipt, null);
});

test('state machine refuses illegal moves and ignores duplicate provider events', { skip }, async () => {
  assert.equal(m.state.canMove('CREATED', 'BILL_CONFIRMED'), false);
  assert.equal(m.state.canMove('UPI_FAILED', 'UPI_PAID'), false);
  const u = await user('9000000007'); const f = await billOf(u, 'electricity');
  const o = await m.orders.createOrder(u.id, u.dev, order(f));
  await m.orders.startUpi(u.id, o.id);
  const first = await m.pool.tx(c => m.state.transition(c, o.id, 'UPI_PAID', 'webhook', 'evt-1'));
  const again = await m.pool.tx(c => m.state.transition(c, o.id, 'UPI_PAID', 'webhook', 'evt-1'));
  assert.equal(first.duplicate, false); assert.equal(again.duplicate, true);
  await rejects(m.pool.tx(c => m.state.transition(c, o.id, 'CANCELLED', 'app')), 'bad_transition');
});

test('UPI link only from APPROVED', { skip }, async () => {
  const u = await user('9000000008'); const f = await billOf(u, 'electricity');
  const o = await m.orders.createOrder(u.id, u.dev, order(f));
  await m.orders.startUpi(u.id, o.id);
  // Coming back to a practice payment shows the same practice screen: no second link, no second provider order.
  const again = await m.orders.startUpi(u.id, o.id);
  assert.deepEqual([again.practice, again.intentLink], [true, null]);
  assert.equal((await m.pool.query('SELECT provider_order_id FROM orders WHERE id = $1', [o.id])).rows[0].provider_order_id, 'demo_' + o.id);
  await m.orders.cancelOrder(u.id, o.id);
  await rejects(m.orders.startUpi(u.id, o.id), 'not_approved');
});

test('rule 16: stop all payments blocks new orders and UPI; unlock waits', { skip }, async () => {
  const u = await user('9000000009'); const f = await billOf(u, 'electricity');
  const o = await m.orders.createOrder(u.id, u.dev, order(f));
  await m.safety.stopAll(u.id);
  await rejects(m.orders.createOrder(u.id, u.dev, order(await billOf(u, 'water'))), 'payments_stopped');
  await rejects(m.orders.startUpi(u.id, o.id), 'payments_stopped');
  await rejects(m.safety.unlock(u.id), 'unlock_wait');
});

test('limits: per payment and daily', { skip }, async () => {
  const u = await user('9000000010'); const f = await billOf(u, 'electricity');
  await m.safety.setLimits(u.id, { perPaymentLimitPaise: f.amountPaise - 1 });
  await rejects(m.orders.createOrder(u.id, u.dev, order(f)), 'limit_reached');
  await m.safety.setLimits(u.id, { dailyLimitPaise: f.amountPaise + 100 });
  await m.orders.createOrder(u.id, u.dev, order(f));
  await rejects(m.orders.createOrder(u.id, u.dev, order(await billOf(u, 'water'))), 'limit_reached');
});

test('rule 18: a new phone can pay at once, and family is told', { skip }, async () => {
  const u = await user('9000000011');
  const fam = await linked(u, '9000000110', 'viewer'); await m.family.confirmLink(u.id, fam.linkId);
  const s2 = await m.sessions.signIn('9000000011', 'second phone');
  const dev2 = String((await m.pool.query('SELECT max(id) AS id FROM devices WHERE user_id = $1', [u.id])).rows[0].id);
  assert.equal((await m.orders.createOrder(u.id, dev2, order(await billOf(u, 'electricity')))).state, 'APPROVED');
  assert.ok((await m.notify.listNotifications(fam.mem.id)).some(x => x.kind === 'new_phone'));
  assert.ok(s2.access);
});

async function linked(elder, phone, role) {
  const mem = await user(phone);
  const inv = await m.family.createInvite(elder.id, { role });
  const { linkId } = await m.family.acceptInvite(mem.id, inv.qr_token);
  return { mem, linkId };
}

test('family link needs the elder to confirm; elder can remove', { skip }, async () => {
  const elder = await user('9000000012');
  const { mem, linkId } = await linked(elder, '9000000013', 'helper');
  assert.equal(await m.bills.canManage(mem.id, elder.id), false);
  await m.family.confirmLink(elder.id, linkId);
  assert.equal(await m.bills.canManage(mem.id, elder.id), true);
  await rejects(m.family.confirmLink(mem.id, linkId), 'not_found');
  await m.family.removeLink(elder.id, linkId);
  assert.equal(await m.bills.canManage(mem.id, elder.id), false);
});

test('rule 15: approver adds a second yes; a helper cannot approve', { skip }, async () => {
  const elder = await user('9000000014');
  const ap = await linked(elder, '9000000015', 'approver'); await m.family.confirmLink(elder.id, ap.linkId);
  const he = await linked(elder, '9000000016', 'helper'); await m.family.confirmLink(elder.id, he.linkId);
  await m.safety.setLimits(elder.id, { approverLimitPaise: 100 });
  const o = await m.orders.createOrder(elder.id, elder.dev, order(await billOf(elder, 'electricity')));
  assert.equal(o.state, 'AWAITING_SECOND_APPROVAL');
  await rejects(m.family.decideApproval(he.mem.id, o.id, 'yes'), 'not_allowed');
  assert.equal((await m.family.decideApproval(ap.mem.id, o.id, 'yes')).state, 'APPROVED');
});

test('rule 14: a new family payee waits only when a wait is set', { skip }, async () => {
  process.env.PAYEE_WAIT_MINUTES = '1440';
  const elder = await user('9000000017');
  const { linkId } = await linked(elder, '9000000018', 'viewer');
  await rejects(m.family.addPayee(elder.id, { family_link_id: linkId, vpa: 'beta@okbank', name: 'Beta' }), 'not_confirmed');
  await m.family.confirmLink(elder.id, linkId);
  const p = await m.family.addPayee(elder.id, { family_link_id: linkId, vpa: 'beta@okbank', name: 'Beta' });
  const send = () => m.orders.createOrder(elder.id, elder.dev, { kind: 'family', payee_id: p.id, amount_paise: 50000, idempotency_key: 'fam-key-1',
    consent: { utterance: 'haan', lang: 'hi', amount_paise: 50000, scam_answer: 'no' } });
  await rejects(send(), 'cooling_off');
  assert.ok(new Date((await m.family.listPayees(elder.id))[0].usableAfter) > new Date());
  // Switched off: also for people saved while it was on. The spoken yes is still needed.
  process.env.PAYEE_WAIT_MINUTES = '';
  assert.ok(new Date((await m.family.listPayees(elder.id))[0].usableAfter) < new Date());
  assert.ok((await send()).id);
  assert.ok((await m.family.listPayees(elder.id))[0].vpa.endsWith('bank'));
});

test('rule 13: no money, links or numbers in circles', { skip }, async () => {
  for (const s of ['pay me 500', 'visit www.x.com', 'call 9876543210', 'beta@okbank', 'UPI bhejo', 'send money', 'tell me OTP']) assert.ok(m.circle.blockedText(s), s);
  assert.equal(m.circle.blockedText('Good morning, see you at the park'), false);
});

// A tiny .m4a: only the boxes the server reads.
function m4a(seconds) {
  const b = Buffer.alloc(60);
  b.write('ftyp', 4, 'latin1'); b.write('mvhd', 24, 'latin1'); b.writeUInt32BE(1000, 40); b.writeUInt32BE(seconds * 1000, 44);
  return b.toString('base64');
}

test('voice notes: 60 seconds, real audio, and only for people in the circle', { skip }, async () => {
  const a = await user('9000000050'), b = await user('9000000051'), outsider = await user('9000000052');
  const { id } = await m.circle.createCircle(a.id, { name: 'Morning walk', kind: 'friends' });
  const invite = await m.circle.createCircleInvite(a.id, id);
  assert.equal((await m.circle.joinCircle(b.id, { token: invite.qr_token })).preview.name, 'Morning walk');
  assert.equal((await m.circle.listCircles(b.id)).length, 0); // looking is not joining
  await m.circle.joinCircle(b.id, { code: invite.code, confirm: true });
  await rejects(m.circle.createCircleInvite(b.id, id), 'not_allowed');
  await rejects(m.media.saveMedia(a.id, { mime: 'audio/mp4', data: m4a(75) }), 'too_long');
  await rejects(m.media.saveMedia(a.id, { mime: 'audio/mp4', data: Buffer.from('not audio at all').toString('base64') }), 'bad_audio');
  // The website sends WAV: 16 kHz, one channel, 16 bits.
  const wav = seconds => { const x = Buffer.alloc(44 + seconds * 32000); x.write('RIFF', 0, 'latin1'); x.write('WAVE', 8, 'latin1'); x.writeUInt32LE(32000, 28); return x.toString('base64'); };
  assert.ok((await m.media.saveMedia(a.id, { mime: 'audio/wav', data: wav(5) })).media_key);
  await rejects(m.media.saveMedia(a.id, { mime: 'audio/wav', data: Buffer.from('x'.repeat(100)).toString('base64') }), 'bad_audio');
  const { media_key } = await m.media.saveMedia(a.id, { mime: 'audio/mp4', data: m4a(60) });
  await rejects(m.media.readMedia(b.id, media_key), 'not_found'); // not posted yet
  await rejects(m.circle.addPost(b.id, id, { kind: 'voice', media_key }), 'bad_media'); // someone else's recording
  await rejects(m.circle.addPost(a.id, id, { kind: 'photo', media_key }), 'bad_media');
  await m.circle.addPost(a.id, id, { kind: 'voice', media_key });
  assert.equal((await m.media.readMedia(b.id, media_key)).mime, 'audio/mp4');
  await rejects(m.media.readMedia(outsider.id, media_key), 'not_found');
  await rejects(m.circle.addPost(outsider.id, id, { kind: 'text', text: 'hello' }), 'not_found');
});

test('rule 13: a circle name cannot carry a number, link or UPI ID, and posts are checked on the server', { skip }, async () => {
  const u = await user('9000000053');
  for (const name of ['Call 9876543210', 'win@okbank', 'www.prize.com']) await rejects(m.circle.createCircle(u.id, { name, kind: 'friends' }), 'bad_name');
  const { id } = await m.circle.createCircle(u.id, { name: 'Bhajan group', kind: 'friends' });
  await rejects(m.circle.addPost(u.id, id, { kind: 'text', text: 'UPI bhejo' }), 'not_allowed_text');
  await rejects(m.circle.createCircle(u.id, { name: 'Centre', kind: 'centre' }), 'not_organiser');
});

test('audit log is a hash chain', { skip }, async () => {
  const rows = (await m.pool.query('SELECT prev_hash, hash FROM audit_log ORDER BY id')).rows;
  assert.ok(rows.length > 3);
  for (let i = 1; i < rows.length; i++) assert.equal(rows[i].prev_hash, rows[i - 1].hash);
});

test('recharge: amount must be the plan price', { skip }, async () => {
  const u = await user('9000000019');
  const base = { kind: 'recharge', plan_id: 'jio-19900', recharge_operator: 'jio', recharge_number: '9876543210', idempotency_key: 'rc-key-1', consent: { utterance: 'haan', lang: 'hi', scam_answer: 'no' } };
  await rejects(m.orders.createOrder(u.id, u.dev, { ...base, amount_paise: 29900, consent: { ...base.consent, amount_paise: 29900 } }), 'amount_changed');
  const right = { amount_paise: 19900, consent: { ...base.consent, amount_paise: 19900 } };
  await rejects(m.orders.createOrder(u.id, u.dev, { ...base, ...right, recharge_number: '12345' }), 'bad_phone');
  await rejects(m.orders.createOrder(u.id, u.dev, { ...base, ...right, recharge_operator: 'other' }), 'bad_operator');
  await rejects(m.orders.createOrder(u.id, u.dev, { ...base, ...right, recharge_operator: 'airtel' }), 'not_found'); // another company's plan
  const o = await m.orders.createOrder(u.id, u.dev, { ...base, amount_paise: 19900, consent: { ...base.consent, amount_paise: 19900 } });
  await m.orders.startUpi(u.id, o.id);
  assert.equal((await m.orders.demoComplete(u.id, o.id, 'success')).state, 'BILL_CONFIRMED');
});

test('family send: never "paid" until the family member confirms', { skip }, async () => {
  const elder = await user('9000000020');
  const { mem, linkId } = await linked(elder, '9000000021', 'viewer');
  await m.family.confirmLink(elder.id, linkId);
  const p = await m.family.addPayee(elder.id, { family_link_id: linkId, vpa: 'son@okbank', name: 'Son' });
  await m.pool.query("UPDATE payees SET usable_after = now() - interval '1 minute' WHERE id = $1", [p.id]);
  const o = await m.orders.createOrder(elder.id, elder.dev, { kind: 'family', payee_id: p.id, amount_paise: 50000, idempotency_key: 'fam-key-2',
    consent: { utterance: 'haan', lang: 'hi', amount_paise: 50000, scam_answer: 'no' } });
  await m.orders.startUpi(elder.id, o.id);
  assert.equal((await m.orders.demoComplete(elder.id, o.id, 'success')).state, 'SENT_UNVERIFIED');
  await rejects(m.orders.confirmReceived(elder.id, o.id, true), 'not_found');
  assert.equal((await m.orders.confirmReceived(mem.id, o.id, true)).state, 'RECEIVED_CONFIRMED');
});

test('family send: the member sees it, and "it did not come" is never shown as paid', { skip }, async () => {
  const elder = await user('9000000041');
  const { mem, linkId } = await linked(elder, '9000000042', 'viewer');
  await m.family.confirmLink(elder.id, linkId);
  const p = await m.family.addPayee(elder.id, { family_link_id: linkId, vpa: 'son@okbank', name: 'Son' });
  await m.pool.query("UPDATE payees SET usable_after = now() - interval '1 minute' WHERE id = $1", [p.id]);
  const send = key => m.orders.createOrder(elder.id, elder.dev, { kind: 'family', payee_id: p.id, amount_paise: 50000, idempotency_key: key,
    consent: { utterance: 'haan', lang: 'hi', amount_paise: 50000, scam_answer: 'no' } });
  const o = await send('fam-key-3');
  await m.orders.startUpi(elder.id, o.id); await m.orders.demoComplete(elder.id, o.id, 'success');
  assert.deepEqual((await m.orders.listTransfers(mem.id)).map(t => [t.id, t.amountPaise]), [[o.id, 50000]]);
  assert.deepEqual(await m.orders.listTransfers(elder.id), []);
  await rejects(m.orders.confirmReceived(mem.id, o.id, undefined), 'bad_answer');
  assert.equal((await m.orders.confirmReceived(mem.id, o.id, false)).state, 'DISPUTED');
  assert.deepEqual(await m.orders.listTransfers(mem.id), []);
  assert.equal((await m.orders.history(elder.id)).paidPaise, 0);
  // Removed from the family: no longer offered, and refused by the server too.
  await m.family.removeLink(elder.id, linkId);
  assert.deepEqual(await m.family.listPayees(elder.id), []);
  await rejects(send('fam-key-4'), 'not_found');
});

test('ask a helper to pay: not a viewer, one request, the amount they saw, never paid twice', { skip }, async () => {
  const elder = await user('9000000043');
  const he = await linked(elder, '9000000044', 'helper'); await m.family.confirmLink(elder.id, he.linkId);
  const he2 = await linked(elder, '9000000045', 'approver'); await m.family.confirmLink(elder.id, he2.linkId);
  const vi = await linked(elder, '9000000046', 'viewer'); await m.family.confirmLink(elder.id, vi.linkId);
  const f = await billOf(elder, 'water');
  const ask = helper => m.family.createPayRequest(elder.id, { saved_bill_id: f.savedBillId, helper_id: helper });
  await rejects(ask(vi.mem.id), 'not_found');
  const r = await ask(he.mem.id);
  assert.equal((await ask(he.mem.id)).id, r.id);
  const r2 = await ask(he2.mem.id);
  assert.equal((await m.family.listPayRequests(he.mem.id))[0].amount_paise, f.amountPaise);
  await rejects(m.family.acceptPayRequest(he.mem.id, r.id, 'k1', f.amountPaise - 100), 'amount_changed');
  const [a, b] = await Promise.allSettled([m.family.acceptPayRequest(he.mem.id, r.id, 'k1', f.amountPaise), m.family.acceptPayRequest(he.mem.id, r.id, 'k2', f.amountPaise)]);
  assert.deepEqual([a.status, b.status].sort(), ['fulfilled', 'rejected']);
  await rejects(m.family.acceptPayRequest(he2.mem.id, r2.id, 'k3', f.amountPaise), 'already_paid');
  // The helper's money is not counted as the elder's own spending.
  const { orderId } = (a.status === 'fulfilled' ? a : b).value;
  await m.orders.startUpi(he.mem.id, orderId); await m.orders.demoComplete(he.mem.id, orderId, 'success');
  const h = await m.orders.history(elder.id);
  assert.equal(h.items[0].paidByFamily, true); assert.equal(h.items[0].state, 'BILL_CONFIRMED'); assert.equal(h.paidPaise, 0);
});

test('pay requests: decline, take back, 7-day expiry, and status on both sides', { skip }, async () => {
  const elder = await user('9000000047'); const stranger = await user('9000000049');
  const he = await linked(elder, '9000000048', 'helper'); await m.family.confirmLink(elder.id, he.linkId);
  const f = await billOf(elder, 'water');
  const ask = () => m.family.createPayRequest(elder.id, { saved_bill_id: f.savedBillId, helper_id: he.mem.id });
  const status = async (id, who = 'elder') => (who === 'elder' ? await m.family.listAskedRequests(elder.id) : await m.family.listPayRequests(he.mem.id)).find(r => r.id === id).status;
  // Declined: the elder sees it, it cannot be paid or declined again, and others cannot touch it.
  const r1 = await ask();
  await rejects(m.family.declinePayRequest(stranger.id, r1.id), 'not_found');
  await rejects(m.family.declinePayRequest(elder.id, r1.id), 'not_found');
  await m.family.declinePayRequest(he.mem.id, r1.id);
  assert.equal(await status(r1.id), 'declined'); assert.equal(await status(r1.id, 'helper'), 'declined');
  await rejects(m.family.declinePayRequest(he.mem.id, r1.id), 'not_found');
  await rejects(m.family.acceptPayRequest(he.mem.id, r1.id, 'k', f.amountPaise), 'not_found');
  // Taken back by the elder only.
  const r2 = await ask(); assert.notEqual(r2.id, r1.id);
  await rejects(m.family.cancelPayRequest(he.mem.id, r2.id), 'not_found');
  await m.family.cancelPayRequest(elder.id, r2.id);
  assert.equal(await status(r2.id, 'helper'), 'cancelled');
  // Nobody answered in 7 days: closed, cannot be paid, and asking again makes a new request.
  const r3 = await ask();
  await m.pool.query("UPDATE pay_requests SET created_at = now() - interval '8 days' WHERE id = $1", [r3.id]);
  assert.equal(await status(r3.id), 'expired');
  await rejects(m.family.acceptPayRequest(he.mem.id, r3.id, 'k', f.amountPaise), 'not_found');
  await rejects(m.family.declinePayRequest(he.mem.id, r3.id), 'not_found');
  const r4 = await ask(); assert.notEqual(r4.id, r3.id);
  // Paid: both sides see it.
  const { orderId } = await m.family.acceptPayRequest(he.mem.id, r4.id, 'k4', f.amountPaise);
  assert.equal(await status(r4.id), 'accepted');
  await m.orders.startUpi(he.mem.id, orderId); await m.orders.demoComplete(he.mem.id, orderId, 'success');
  assert.equal(await status(r4.id), 'paid'); assert.equal(await status(r4.id, 'helper'), 'paid');
  // A stranger sees none of the elder's requests.
  assert.deepEqual(await m.family.listAskedRequests(stranger.id), []);
});

test('saved shops: save once, masked, changed QR warned, every payment rule applies, only the owner', { skip }, async () => {
  const u = await user('9000000050'); const other = await user('9000000051');
  const qr = 'upi://pay?pa=ramstores@okaxis&pn=Ram%20Stores';
  await rejects(m.merchants.addMerchant(u.id, { qr: 'https://x.example/pay', nickname: 'Grocery' }), 'bad_qr');
  await rejects(m.merchants.addMerchant(u.id, { qr, nickname: ' ' }), 'bad_nickname');
  const s = await m.merchants.addMerchant(u.id, { qr, nickname: 'Grocery shop' });
  assert.equal(s.vpa, 'ra••••••@okaxis'); assert.equal(s.payeeName, 'Ram Stores');
  assert.equal((await m.merchants.addMerchant(u.id, { qr, nickname: 'Again' })).id, s.id); // same QR, saved once
  // A different UPI ID under the same name needs the person to confirm.
  const swapped = 'upi://pay?pa=someoneelse@ybl&pn=Ram%20Stores';
  await rejects(m.merchants.addMerchant(u.id, { qr: swapped, nickname: 'grocery shop' }), 'upi_changed');
  // Another person cannot see, rename, remove or pay this shop.
  assert.deepEqual(await m.merchants.listMerchants(other.id), []);
  await rejects(m.merchants.renameMerchant(other.id, s.id, { nickname: 'Mine' }), 'not_found');
  await rejects(m.merchants.removeMerchant(other.id, s.id), 'not_found');
  const pay = (who, extra = {}) => m.orders.createOrder(who.id, who.dev, { kind: 'merchant', merchant_id: s.id, amount_paise: 15000, idempotency_key: 'shop-' + (++n) + '-xxxx',
    consent: { utterance: 'haan', lang: 'hi', amount_paise: 15000, scam_answer: 'no', ...extra } });
  await rejects(pay(other), 'not_found');
  await rejects(pay(u, { utterance: 'ruko' }), 'no_consent');
  await rejects(pay(u, { scam_answer: undefined }), 'scam_question'); // first payment to this shop
  // The UPI link goes straight to the shop with the amount; BolPay holds no money.
  const o = await pay(u);
  const { intentLink, direct } = await m.orders.startUpi(u.id, o.id);
  assert.equal(direct, true); assert.match(intentLink, /^upi:\/\/pay\?pa=ramstores%40okaxis&pn=Ram\+Stores&am=150\.00&cu=INR/);
  await rejects(m.orders.merchantResult(other.id, o.id, true), 'not_found');
  await m.orders.merchantResult(u.id, o.id, true);
  await rejects(m.orders.merchantResult(u.id, o.id, true), 'not_found'); // answered once
  const h = await m.orders.history(u.id);
  assert.equal(h.items[0].biller, 'Grocery shop'); assert.equal(h.items[0].state, 'RECEIVED_CONFIRMED');
  // Stop all payments blocks shops too.
  await m.safety.stopAll(u.id);
  await rejects(pay(u), 'payments_stopped');
  // Removed shops cannot be paid.
  await m.merchants.removeMerchant(u.id, s.id);
  assert.deepEqual(await m.merchants.listMerchants(u.id), []);
});

test('pay for family without being asked: helpers only, amount seen, never twice, elder told after', { skip }, async () => {
  const elder = await user('9000000052');
  const he = await linked(elder, '9000000053', 'helper'); await m.family.confirmLink(elder.id, he.linkId);
  const vi = await linked(elder, '9000000054', 'viewer'); await m.family.confirmLink(elder.id, vi.linkId);
  const unconfirmed = await linked(elder, '9000000055', 'helper');
  const f = await billOf(elder, 'electricity');
  const pay = (who, key, amount = f.amountPaise) => m.family.payForElder(who, { elder_id: elder.id, saved_bill_id: f.savedBillId, idempotency_key: key, amount_paise: amount });
  // Only a confirmed helper or approver sees the bills or pays.
  await rejects(m.family.elderBills(vi.mem.id, elder.id), 'not_found');
  await rejects(m.family.elderBills(unconfirmed.mem.id, elder.id), 'not_found');
  await rejects(pay(vi.mem.id, 'key-viewer-1'), 'not_found');
  await rejects(pay(unconfirmed.mem.id, 'key-unconf-1'), 'not_found');
  assert.ok((await m.family.elderBills(he.mem.id, elder.id)).some(b => b.id === String(f.savedBillId)));
  await rejects(pay(he.mem.id, 'key-amount-1', f.amountPaise + 100), 'amount_changed');
  // A double tap is one order; a second payment while it is open is refused.
  const [a, b] = await Promise.all([pay(he.mem.id, 'key-double-1'), pay(he.mem.id, 'key-double-1')]).catch(e => [e, e]);
  if (a instanceof Error) assert.equal(a.code ?? a.error, 'already_paid'); else assert.equal(a.orderId, b.orderId);
  const { orderId } = a instanceof Error ? b : a;
  await rejects(pay(he.mem.id, 'key-again-1'), 'already_paid');
  // Paid from the helper's phone: the elder is told after, and it is not the elder's own spending.
  await m.orders.startUpi(he.mem.id, orderId); await m.orders.demoComplete(he.mem.id, orderId, 'success');
  const notes = (await m.pool.query("SELECT kind FROM notifications WHERE user_id = $1 AND kind = 'paid_for_you'", [elder.id])).rows;
  assert.equal(notes.length, 1);
  // It waits on the elder's Home until they open it; nobody else can mark it read.
  const waitingFor = async () => (await m.notify.listNotifications(elder.id)).filter(x => x.kind === 'paid_for_you' && x.waiting).length;
  const note = (await m.notify.listNotifications(elder.id)).find(x => x.kind === 'paid_for_you');
  assert.equal(await waitingFor(), 1);
  await m.notify.markRead(he.mem.id, note.id); assert.equal(await waitingFor(), 1);
  await m.notify.markRead(elder.id, note.id); assert.equal(await waitingFor(), 0);
  const h = await m.orders.history(elder.id);
  assert.equal(h.items[0].paidByFamily, true); assert.equal(h.paidPaise, 0);
  await rejects(pay(he.mem.id, 'key-after-1'), 'already_paid'); // paid this month already
});

test('risk warnings: plain rules on the person\'s own records, no false alarm on a normal repeat shop', { skip }, async () => {
  const u = await user('9000000056'); const other = await user('9000000057');
  const shop = await m.merchants.addMerchant(u.id, { qr: 'upi://pay?pa=dairy12@ybl&pn=Dairy', nickname: 'Dairy' });
  const rules = async (who, amount, extra = {}) => (await m.risk.assessRisk(who.id, { kind: 'merchant', merchant_id: shop.id, amount_paise: amount, ...extra })).warnings.map(w => w.rule);
  assert.deepEqual(await rules(u, 5000), ['new_recipient']);
  assert.deepEqual(await rules(u, 600000), ['new_recipient', 'large_amount']);
  // Pay the shop three times: a normal amount to a known shop now has no warning at all.
  const payShop = async amount => {
    const o = await m.orders.createOrder(u.id, u.dev, { kind: 'merchant', merchant_id: shop.id, amount_paise: amount, idempotency_key: 'risk-' + (++n) + '-xxxx', consent: { utterance: 'haan', lang: 'hi', amount_paise: amount, scam_answer: 'no' } });
    await m.orders.startUpi(u.id, o.id); await m.orders.merchantResult(u.id, o.id, true);
  };
  await m.pool.query("UPDATE orders SET created_at = now() - interval '2 days' WHERE user_id = $1", [u.id]);
  for (const a of [4000, 5000, 6000]) { await payShop(a); await m.pool.query("UPDATE orders SET created_at = now() - interval '2 days' WHERE user_id = $1", [u.id]); }
  assert.deepEqual(await rules(u, 4500), []);
  await payShop(4500);
  assert.deepEqual(await rules(u, 4500), ['repeat_payment']);   // same amount, same shop, today
  assert.deepEqual(await rules(u, 30000), ['unusual_amount']);  // more than 3x the usual
  // Another person's records are never used: for them this shop is unknown and has no history.
  assert.deepEqual(await rules(other, 4500), ['new_recipient']);
  await rejects(m.risk.recordRiskChoice(u.id, { rules: ['made_up'], choice: 'continue' }), 'bad_choice');
  assert.deepEqual(await m.risk.recordRiskChoice(u.id, { rules: ['repeat_payment'], choice: 'cancel' }), { ok: true });
});

test('bill reminders: owner only, checked input, sent once per due date, pause and done', { skip }, async () => {
  const u = await user('9000000058'); const other = await user('9000000059');
  const R = m.userReminders;
  await rejects(R.createReminder(u.id, { title: 'Electricity', day_of_month: 31 }), 'bad_date');
  await rejects(R.createReminder(u.id, { title: 'Electricity', day_of_month: 5, once_date: '2099-01-01' }), 'bad_date');
  await rejects(R.createReminder(u.id, { title: 'x', day_of_month: 5 }), 'bad_title');
  const r = await R.createReminder(u.id, { title: 'Electricity bill', category: 'electricity', day_of_month: 5, lead_days: 2 });
  assert.equal(r.userEntered, true);
  // Another person cannot see or change it.
  assert.deepEqual(await R.listReminders(other.id), []);
  await rejects(R.updateReminder(other.id, r.id, { title: 'Mine' }), 'not_found');
  await rejects(R.setReminderState(other.id, r.id, 'delete'), 'not_found');
  // Sent once for a due date, and only to its owner; the notice has no amount or number in it.
  const sendOn = day => m.pool.getPool().connect().then(async c => { try { return await R.sendUserReminders(c, day); } finally { c.release(); } });
  const notes = async () => (await m.pool.query("SELECT body FROM notifications WHERE user_id = $1 AND kind = 'user_reminder'", [u.id])).rows;
  await sendOn('2027-01-02'); assert.equal((await notes()).length, 0);   // too early
  await sendOn('2027-01-03'); await sendOn('2027-01-03'); await sendOn('2027-01-04');
  assert.equal((await notes()).length, 1);
  assert.doesNotMatch((await notes())[0].body, /\d/);
  // Paused: nothing is sent. Done: listed as done, and "done" never says paid.
  await R.setReminderState(u.id, r.id, 'pause');
  assert.equal((await R.listReminders(u.id))[0].status, 'paused');
  await R.setReminderState(u.id, r.id, 'resume');
  await R.setReminderState(u.id, r.id, 'done');
  assert.ok(['done', 'upcoming'].includes((await R.listReminders(u.id))[0].status));
  // Changing the day starts fresh.
  const moved = await R.updateReminder(u.id, r.id, { day_of_month: 10 });
  assert.equal(moved.dayOfMonth, 10); assert.notEqual(moved.status, 'done');
  await R.setReminderState(u.id, r.id, 'delete');
  assert.deepEqual(await R.listReminders(u.id), []);
});

test('complaints: only where money may have moved, one open per order', { skip }, async () => {
  const u = await user('9000000022'); const f = await billOf(u, 'electricity');
  const o = await m.orders.createOrder(u.id, u.dev, order(f));
  await rejects(m.orders.raiseComplaint(u.id, o.id, 'x'), 'nothing_to_complain');
  await m.orders.startUpi(u.id, o.id);
  const a = await m.orders.raiseComplaint(u.id, o.id, 'stuck');
  const b = await m.orders.raiseComplaint(u.id, o.id, 'still stuck');
  assert.equal(a.id, b.id);
});

test('cashfree webhook: signature, age and tampering', { skip }, async () => {
  const { verifyWebhook } = await import('../server/payments/providers/cashfree.js');
  const { createHmac } = await import('node:crypto');
  process.env.CASHFREE_PG_SECRET = 'test-secret';
  const body = '{"type":"PAYMENT_SUCCESS_WEBHOOK"}', ts = String(Math.floor(Date.now() / 1000));
  const sig = createHmac('sha256', 'test-secret').update(ts + body).digest('base64');
  assert.equal(verifyWebhook(body, sig, ts), true);
  assert.equal(verifyWebhook(body + ' ', sig, ts), false);
  assert.equal(verifyWebhook(body, sig, String(Number(ts) - 600)), false);
  assert.equal(verifyWebhook(body, (sig[0] === 'x' ? 'y' : 'x') + sig.slice(1), ts), false);
  delete process.env.CASHFREE_PG_SECRET;
});

test('webhook replay of the same payment event is ignored', { skip }, async () => {
  const u = await user('9000000023'); const f = await billOf(u, 'electricity');
  const o = await m.orders.createOrder(u.id, u.dev, order(f));
  await m.orders.startUpi(u.id, o.id);
  await m.orders.afterUpiPaid(o.id, 'webhook', 'cf_1_SUCCESS');
  await assert.rejects(m.orders.afterUpiPaid(o.id, 'webhook', 'cf_1_SUCCESS').then(() => { throw Object.assign(new Error('x'), { code: 'ok_ignored' }); }), e => ['ok_ignored', 'bad_transition'].includes(e.code));
  const events = (await m.pool.query("SELECT count(*)::int AS n FROM payment_events WHERE order_id = $1 AND to_state = 'BILL_CONFIRMED'", [o.id])).rows[0].n;
  assert.equal(events, 1);
});

test('rule 18: the same phone signing in again keeps its place; a guessed key does not get it', { skip }, async () => {
  const a = await m.sessions.signIn('9000000030', 'phone'); await m.bills.seedDemoBills(a.userId);
  const dev = t => m.tokens.verifyAccess(t.access).deviceId;
  await m.sessions.signOut(dev(a));
  const b = await m.sessions.signIn('9000000030', 'phone', a.deviceKey);
  assert.equal(dev(b), dev(a));
  assert.deepEqual(await m.orders.payReady(b.userId, dev(b)), { ok: true, realUpi: true });
  const thief = await m.sessions.signIn('9000000030', 'phone', 'a-guessed-key');
  assert.notEqual(dev(thief), dev(a));
});

test('a device key from one account does nothing on another', { skip }, async () => {
  const a = await m.sessions.signIn('9000000031', 'phone');
  const b = await m.sessions.signIn('9000000032', 'phone', a.deviceKey);
  assert.notEqual(m.tokens.verifyAccess(a.access).deviceId, m.tokens.verifyAccess(b.access).deviceId);
});

test('pay ready says why payments are blocked', { skip }, async () => {
  const u = await user('9000000033');
  await m.safety.stopAll(u.id);
  await rejects(m.orders.payReady(u.id, u.dev), 'payments_stopped');
});

test('rule 6: an unusual bill needs two clear yeses on the server too', { skip }, async () => {
  const u = await user('9000000070'); let f = await billOf(u, 'gas'); f = await billOf(u, 'gas');
  assert.equal(f.unusual, true);
  await rejects(m.orders.createOrder(u.id, u.dev, order(f)), 'second_yes_needed');
  await rejects(m.orders.createOrder(u.id, u.dev, order(f, { consent: { first_yes: { utterance: 'nahi', lang: 'hi' } } })), 'second_yes_needed');
  assert.equal((await m.orders.createOrder(u.id, u.dev, order(f, { consent: { first_yes: { utterance: 'haan', lang: 'hi' } } }))).state, 'APPROVED');
});

test('circles: leaving hands over the organiser role, and blocking hides messages until unblocked', { skip }, async () => {
  const a = await user('9000000071'), b = await user('9000000072'), stranger = await user('9000000073');
  const { id } = await m.circle.createCircle(a.id, { name: 'Tea friends', kind: 'friends' });
  const join = async u => m.circle.joinCircle(u.id, { code: invite.code, confirm: true });
  const invite = await m.circle.createCircleInvite(a.id, id);
  await join(b);
  await m.circle.addPost(a.id, id, { kind: 'text', text: 'good morning' });
  await rejects(m.circle.block(b.id, stranger.id), 'not_found');
  await rejects(m.circle.block(b.id, b.id), 'not_found');
  await m.circle.block(b.id, a.id);
  assert.equal((await m.circle.listPosts(b.id, id)).length, 0);
  assert.deepEqual((await m.circle.listBlocked(b.id)).map(x => x.id), [String(a.id)]);
  await m.circle.unblock(b.id, a.id);
  assert.equal((await m.circle.listPosts(b.id, id)).length, 1);
  await rejects(m.circle.leaveCircle(stranger.id, id), 'not_found');
  await m.circle.leaveCircle(a.id, id);
  await rejects(m.circle.listPosts(a.id, id), 'not_found');
  assert.equal((await m.circle.listCircles(b.id))[0].role, 'organiser');
  await join(a); // coming back does not bring the old role back
  assert.equal((await m.circle.listCircles(a.id))[0].role, 'member');
});

test('notices wait on Home only until they are dealt with', { skip }, async () => {
  const elder = await user('9000000074');
  const he = await linked(elder, '9000000075', 'approver'); await m.family.confirmLink(elder.id, he.linkId);
  const waiting = async () => (await m.notify.listNotifications(he.mem.id)).filter(x => x.waiting).map(x => x.kind).sort();
  const f = await billOf(elder, 'water');
  const r = await m.family.createPayRequest(elder.id, { saved_bill_id: f.savedBillId, helper_id: he.mem.id });
  await m.safety.setLimits(elder.id, { approverLimitPaise: 100 });
  const o = await m.orders.createOrder(elder.id, elder.dev, order(await billOf(elder, 'electricity')));
  assert.deepEqual(await waiting(), ['approval', 'pay_request']);
  await m.family.decideApproval(he.mem.id, o.id, 'no');
  assert.deepEqual(await waiting(), ['pay_request']);
  await m.family.acceptPayRequest(he.mem.id, r.id, 'kw', f.amountPaise);
  assert.deepEqual(await waiting(), []);
});

// Cashfree, with a fake reply in place of its servers.
async function withCashfree(reply, run, env = {}) {
  const real = globalThis.fetch, calls = [];
  Object.assign(process.env, { PAYMENT_PROVIDER: 'cashfree', CASHFREE_PG_APP_ID: 'id', CASHFREE_PG_SECRET: 'test-secret', ...env });
  globalThis.fetch = async (url, o) => { calls.push({ url, ...o, body: o.body && JSON.parse(o.body) }); return new Response(JSON.stringify(reply(url, o)), { status: 200 }); };
  try { return await run(calls); } finally {
    globalThis.fetch = real; process.env.PAYMENT_PROVIDER = 'demo';
    for (const k of ['CASHFREE_PG_APP_ID', 'CASHFREE_PG_SECRET', ...Object.keys(env)]) delete process.env[k];
  }
}

test('cashfree checkout: paid only when Cashfree says so, for the exact amount', { skip }, async () => {
  const u = await user('9000000080'); let status = { order_status: 'ACTIVE' };
  await withCashfree((url, o) => o.method === 'POST' ? { payment_session_id: 'session_abcdefgh' } : status, async calls => {
    const f = await billOf(u, 'electricity');
    const o = await m.orders.createOrder(u.id, u.dev, order(f));
    const up = await m.orders.startUpi(u.id, o.id);
    assert.match(up.checkoutPath, /^\/checkout\.html#mode=sandbox&order=\d+&session=session_abcdefgh$/);
    assert.equal(up.practice, false); assert.equal(up.intentLink, null);
    assert.ok(calls[0].url.startsWith('https://sandbox.cashfree.com/pg'));
    assert.equal(calls[0].body.order_amount * 100, f.amountPaise);
    await rejects(m.orders.demoComplete(u.id, o.id, 'success'), 'not_found'); // the app cannot say it is paid
    assert.equal((await m.orders.getOrder(u.id, o.id)).state, 'UPI_PENDING');
    const asks = calls.length;
    await m.orders.getOrder(u.id, o.id);
    assert.equal(calls.length, asks); // not asked again within 3 seconds
    status = { order_status: 'PAID', order_amount: 1, order_currency: 'INR' };
    await m.orders.pollPending();
    assert.equal((await m.orders.getOrder(u.id, o.id)).state, 'UPI_PENDING');
    status = { order_status: 'PAID', order_amount: f.amountPaise / 100, order_currency: 'INR' };
    await m.orders.pollPending();
    const done = await m.orders.getOrder(u.id, o.id);
    assert.equal(done.state, 'BILL_CONFIRMED'); assert.ok(done.receipt);
  });
});

test('cashfree live mode never collects real money for sample bills, recharges or family', { skip }, async () => {
  const u = await user('9000000081');
  await withCashfree(() => ({ payment_session_id: 'session_abcdefgh' }), async calls => {
    const o = await m.orders.createOrder(u.id, u.dev, order(await billOf(u, 'electricity')));
    await rejects(m.orders.startUpi(u.id, o.id), 'not_ready');
    for (const kind of ['recharge', 'family']) assert.throws(() => m.orders.paymentProvider(kind), { code: 'not_ready' });
    assert.equal(calls.length, 0);
  }, { CASHFREE_ENV: 'production' });
  await withCashfree(() => ({}), async () => assert.equal(m.orders.paymentProvider('family').name, 'cashfree')); // test mode: test money, not the shop's account
});

const scanOrder = (s, paise, extra = {}) => ({ kind: 'scan', scan_id: s.scanId, amount_paise: paise, idempotency_key: 'scan-' + (++n) + '-xxxx', consent: { utterance: 'haan', lang: 'hi', amount_paise: paise, scam_answer: 'no', ...extra } });

test('scan and pay: the code decides the amount, once, and every usual check applies', { skip }, async () => {
  const { createScan, returned } = await import('../server/scan/scan.js');
  const u = await user('9000000090'), other = await user('9000000091');
  await rejects(createScan(u.id, 'https://x.com'), 'not_upi');
  const s = await createScan(u.id, 'upi://pay?pa=ravi.stores@okbank&pn=Ravi%20Stores&am=10');
  assert.equal(s.amountPaise, 1000); assert.equal(s.firstTime, true); assert.ok(!s.vpa.includes('ravi'));
  assert.ok(!(await m.pool.query('SELECT link FROM scans')).rows.some(r => r.link.includes('okbank'))); // encrypted
  const pay = (body, who = u) => m.orders.createOrder(who.id, who.dev, body);
  await rejects(pay(scanOrder(s, 1000), other), 'not_found');
  await rejects(pay(scanOrder(s, 900)), 'amount_changed');
  await rejects(pay(scanOrder(s, 1000, { utterance: 'nahi' })), 'no_consent');
  await rejects(pay(scanOrder(s, 1000, { scam_answer: undefined })), 'scam_question');
  const o = await pay(scanOrder(s, 1000));
  await rejects(pay(scanOrder(s, 1000)), 'scan_again');
  const up = await m.orders.startUpi(u.id, o.id);
  assert.equal(up.intentLink, 'upi://pay?pa=ravi.stores@okbank&pn=Ravi%20Stores&am=10'); assert.equal(up.practice, false);
  await rejects(m.orders.demoComplete(u.id, o.id, 'success'), 'not_found');
  assert.equal((await returned(u.id, o.id, 'unsure')).state, 'UPI_PENDING');
  await rejects(returned(other.id, o.id, 'sent'), 'not_found');
  assert.equal((await returned(u.id, o.id, 'sent')).state, 'SENT_UNVERIFIED');
  const done = await m.orders.getOrder(u.id, o.id);
  assert.equal(done.biller, 'Ravi Stores'); assert.equal(done.message, 'state.scanSent'); assert.equal(done.receipt, null);
  assert.equal((await m.orders.history(u.id)).paidPaise, 0); // sent is not paid
  const again = await createScan(u.id, 'upi://pay?pa=ravi.stores@okbank');
  assert.equal(again.firstTime, false);
  await m.safety.stopAll(u.id);
  await rejects(pay(scanOrder(again, 1000)), 'payments_stopped');
});

test('get paid: only the receiver can say it came, and that closes the payer order too', { skip }, async () => {
  const { createScan, returned } = await import('../server/scan/scan.js');
  const rec = await import('../server/receive/receive.js');
  const shop = await user('9000000092'), payer = await user('9000000093');
  await rejects(rec.createRequest(shop.id, { amount_paise: 1000 }), 'no_vpa');
  await rejects(rec.saveReceiver(shop.id, { name: 'Ravi', vpa: 'not an id' }), 'bad_vpa');
  assert.ok(!(await rec.saveReceiver(shop.id, { name: 'Ravi Stores', vpa: 'Ravi@okbank' })).vpa.includes('ravi'));
  await rejects(rec.createRequest(shop.id, { amount_paise: 99 }), 'bad_amount');
  const run = async (say = true) => {
    const q = await rec.createRequest(shop.id, { amount_paise: 1000 });
    const s = await createScan(payer.id, q.qrText);
    const o = await m.orders.createOrder(payer.id, payer.dev, scanOrder(s, 1000));
    await m.orders.startUpi(payer.id, o.id);
    if (say) { await returned(payer.id, o.id, 'sent'); assert.equal((await rec.getRequest(shop.id, q.id)).state, 'sent'); }
    return { q, o };
  };
  const state = async x => (await m.orders.getOrder(payer.id, x.o.id)).state;
  const a = await run();
  await rejects(rec.answerRequest(payer.id, a.q.id, true), 'not_found');
  assert.equal((await rec.answerRequest(shop.id, a.q.id, true)).state, 'received');
  assert.equal(await state(a), 'RECEIVED_CONFIRMED');
  await rejects(rec.answerRequest(shop.id, a.q.id, false), 'already_answered');
  const b = await run();
  await rec.answerRequest(shop.id, b.q.id, false);
  assert.equal(await state(b), 'DISPUTED');
  const c = await run(false); // the shop sees the money before the payer comes back
  await rec.answerRequest(shop.id, c.q.id, true);
  assert.equal(await state(c), 'RECEIVED_CONFIRMED');
  assert.equal((await returned(payer.id, c.o.id, 'sent')).state, 'RECEIVED_CONFIRMED');
  const d = await run(false);
  await rec.answerRequest(shop.id, d.q.id, false);
  assert.equal((await returned(payer.id, d.o.id, 'sent')).state, 'DISPUTED');
  const plain = await rec.createRequest(shop.id, { amount_paise: 500 }); // paid with another UPI app
  assert.equal((await rec.answerRequest(shop.id, plain.id, true)).state, 'received');
});

test('cashfree: a failed attempt ends the payment, and one paid meanwhile still counts as paid', { skip }, async () => {
  const u = await user('9000000100');
  const run = async (tries, closed, act) => {
    let patched = 0;
    const reply = amount => (url, o) => o.method === 'POST' ? { payment_session_id: 'session_abcdefgh' } : o.method === 'PATCH' ? (patched++, {}) : url.endsWith('/payments') ? tries : { order_status: patched ? closed : 'ACTIVE', order_amount: amount, order_currency: 'INR' };
    const f = await billOf(u, 'electricity');
    return withCashfree(reply(f.amountPaise / 100), async () => {
      const o = await m.orders.createOrder(u.id, u.dev, order(f));
      await m.orders.startUpi(u.id, o.id);
      const r = await act(o);
      return { state: (await m.orders.getOrder(u.id, o.id)).state, patched, r };
    });
  };
  const wait = async () => { await m.orders.pollPending(); };
  assert.deepEqual(await run([{ payment_status: 'FAILED' }], 'TERMINATED', wait), { state: 'UPI_FAILED', patched: 1, r: undefined });
  assert.equal((await run([{ payment_status: 'FAILED' }, { payment_status: 'PENDING' }], 'TERMINATED', wait)).state, 'UPI_PENDING');
  assert.equal((await run([{ payment_status: 'FAILED' }], 'PAID', wait)).state, 'BILL_CONFIRMED');
  assert.equal((await run([], 'TERMINATED', o => m.orders.cancelOrder(u.id, o.id))).state, 'CANCELLED');
  assert.equal((await run([], 'PAID', o => m.orders.cancelOrder(u.id, o.id))).state, 'BILL_CONFIRMED'); // paid a moment before cancelling
});

test('circles: only new messages are sent, unread is counted, and a question hides its answer', { skip }, async () => {
  const a = await user('9000000101'), b = await user('9000000102'), out = await user('9000000103');
  const { id } = await m.circle.createCircle(a.id, { name: 'Walkers', kind: 'friends' });
  const invite = await m.circle.createCircleInvite(a.id, id); await m.circle.joinCircle(b.id, { code: invite.code, confirm: true });
  const p1 = await m.circle.addPost(a.id, id, { kind: 'text', text: 'hello' }), p2 = await m.circle.addPost(a.id, id, { kind: 'text', text: 'park today' });
  const unread = async () => (await m.circle.listCircles(b.id))[0].unread;
  assert.equal(await unread(), 2); assert.equal((await m.circle.listCircles(a.id))[0].unread, 0);
  assert.deepEqual((await m.circle.listPosts(b.id, id, null, p1.id)).map(p => p.id), [p2.id]);
  assert.equal(await unread(), 0); assert.equal((await m.circle.listPosts(b.id, id, null, p2.id)).length, 0);
  assert.equal((await m.circle.listMembers(b.id, id)).length, 2); await rejects(m.circle.listMembers(out.id, id), 'not_found');
  const q = await m.circle.addQuestion(a.id, id, { question: 'Which fruit is yellow?', answers: ['Banana', 'Apple'] });
  const seen = (await m.circle.listPosts(b.id, id)).find(p => p.id === q.id);
  assert.deepEqual([...seen.options].sort(), ['Apple', 'Banana']); assert.ok(!JSON.stringify(seen).includes('answer'));
  assert.deepEqual(await m.circle.answerQuestion(b.id, q.id, 'Apple'), { right: false, answer: 'Banana' });
  await rejects(m.circle.answerQuestion(out.id, q.id, 'Apple'), 'not_found');
  await rejects(m.circle.addQuestion(a.id, id, { question: 'Send money to a@okbank?', answers: ['Yes', 'No'] }), 'not_allowed_text');
  await rejects(m.circle.addQuestion(a.id, id, { question: 'One?', answers: ['Yes'] }), 'bad_question');
  await m.circle.checkin(a.id, id); assert.equal((await m.circle.listCircles(a.id))[0].fine_today, true);
});

// ---- Evaluation fixes (IMPROVEMENT_PLAN.md) ----

test('E1: a yes counts only with the server challenge for this phone, payee and amount, once', { skip }, async () => {
  const u = await user('9000000200'), other = await user('9000000201');
  const f = await billOf(u, 'electricity');
  const body = (consent = {}) => order(f, { consent });
  const fresh = (b = order(f), who = u) => m.challenge.issueChallenge(who.id, who.dev, b).then(r => r.challenge);
  await rejects(m.orders.createOrder(u.id, u.dev, body({ challenge: false })), 'no_challenge');
  await rejects(m.orders.createOrder(u.id, u.dev, body({ challenge: 'y'.repeat(32) })), 'challenge_mismatch');
  // Issued for another amount, another bill, another person or another phone: refused the same way.
  await rejects(m.orders.createOrder(u.id, u.dev, body({ challenge: await fresh({ ...order(f), amount_paise: f.amountPaise + 100 }) })), 'challenge_mismatch');
  const water = await billOf(u, 'water');
  await rejects(m.orders.createOrder(u.id, u.dev, body({ challenge: await fresh(order(water)) })), 'challenge_mismatch');
  await rejects(m.orders.createOrder(u.id, u.dev, body({ challenge: await fresh(order(f), other) })), 'challenge_mismatch');
  const second = await m.sessions.signIn('9000000200', 'second phone');
  await rejects(m.orders.createOrder(u.id, m.tokens.verifyAccess(second.access).deviceId, body({ challenge: await fresh() })), 'challenge_mismatch');
  // A refusal (scam question) keeps the challenge usable; a made order uses it up.
  const ch = await fresh();
  await rejects(m.orders.createOrder(u.id, u.dev, body({ challenge: ch, scam_answer: undefined })), 'scam_question');
  const o = await m.orders.createOrder(u.id, u.dev, body({ challenge: ch }));
  assert.equal(o.state, 'APPROVED');
  await rejects(m.orders.createOrder(u.id, u.dev, { ...body({ challenge: ch }), idempotency_key: 'another-key-1' }), 'challenge_used');
  // Expired.
  const old = await fresh(order(water));
  await m.pool.query("UPDATE pay_challenges SET expires_at = now() - interval '1 second' WHERE used_at IS NULL AND user_id = $1", [u.id]);
  await rejects(m.orders.createOrder(u.id, u.dev, order(water, { consent: { challenge: old } })), 'challenge_expired');
  // The event keeps the challenge and what the phone said about its lock, never the words themselves.
  const ev = (await m.pool.query("SELECT payload FROM payment_events WHERE order_id = $1 AND to_state = 'CREATED'", [o.id])).rows[0].payload;
  assert.ok(ev.challengeId); assert.equal(ev.identity, 'unknown'); assert.ok(!JSON.stringify(ev).includes('haan'));
  await rejects(m.challenge.issueChallenge(u.id, u.dev, { kind: 'bill', amount_paise: 100 }), 'bad_target');
});

test('E2: NEW_DEVICE_WAIT_MINUTES stops a new phone from paying, on the server, until the wait is over', { skip }, async () => {
  const u = await user('9000000202'); const f = await billOf(u, 'electricity');
  const o = await m.orders.createOrder(u.id, u.dev, order(f)); // made before the wait was switched on
  process.env.NEW_DEVICE_WAIT_MINUTES = '1440';
  try {
    await rejects(m.orders.payReady(u.id, u.dev), 'new_phone_wait');
    await rejects(m.orders.createOrder(u.id, u.dev, order(await billOf(u, 'water'))), 'new_phone_wait');
    await rejects(m.orders.startUpi(u.id, o.id, undefined, u.dev), 'new_phone_wait');
    await m.pool.query("UPDATE devices SET created_at = now() - interval '25 hours' WHERE id = $1", [u.dev]);
    assert.equal((await m.orders.payReady(u.id, u.dev)).ok, true);
    assert.equal((await m.orders.startUpi(u.id, o.id, undefined, u.dev)).practice, true);
  } finally { delete process.env.NEW_DEVICE_WAIT_MINUTES; }
  assert.equal((await m.orders.payReady(u.id, u.dev)).ok, true); // off by default (the owner's choice)
});

test('E4: codes on screen are refused whenever real money or real bills could move', { skip }, async () => {
  const otp = await import('../server/auth/otp.js');
  process.env.OTP_PROVIDER = 'screen';
  try {
    assert.ok((await otp.startOtp('9000000203', '10.0.0.1')).code);
    for (const [k, v] of [['CASHFREE_ENV', 'production'], ['BILL_PROVIDER', 'bbps'], ['RECHARGE_PROVIDER', 'cashfree']]) {
      process.env[k] = v;
      try { await rejects(otp.startOtp('9000000204', '10.0.0.1'), 'key_not_set'); } finally { if (k === 'BILL_PROVIDER') process.env[k] = 'demo'; else delete process.env[k]; }
    }
  } finally { delete process.env.OTP_PROVIDER; }
});

test('H6: REAL_UPI=off makes scanned codes and saved shops practice, labelled practice', { skip }, async () => {
  const { createScan } = await import('../server/scan/scan.js');
  const u = await user('9000000205');
  process.env.REAL_UPI = 'off';
  try {
    assert.equal((await m.orders.payReady(u.id, u.dev)).realUpi, false);
    const s = await createScan(u.id, 'upi://pay?pa=ravi.stores@okbank&pn=Ravi%20Stores&am=10');
    const o = await m.orders.createOrder(u.id, u.dev, scanOrder(s, 1000));
    const up = await m.orders.startUpi(u.id, o.id);
    assert.equal(up.practice, true); assert.equal(up.intentLink, null);
    const done = await m.orders.demoComplete(u.id, o.id, 'success');
    assert.equal(done.state, 'SENT_UNVERIFIED'); assert.equal(done.test, 'practice');
    const shop = await m.merchants.addMerchant(u.id, { qr: 'upi://pay?pa=milk.shop@okbank&pn=Milk%20Shop', nickname: 'milk' });
    const mo = await m.orders.createOrder(u.id, u.dev, { kind: 'merchant', merchant_id: shop.id, amount_paise: 2000, idempotency_key: 'shop-prac-1', consent: { utterance: 'haan', lang: 'hi', amount_paise: 2000, scam_answer: 'no' } });
    assert.equal((await m.orders.startUpi(u.id, mo.id)).practice, true);
    const paid = await m.orders.demoComplete(u.id, mo.id, 'success');
    assert.equal(paid.state, 'RECEIVED_CONFIRMED'); assert.equal(paid.test, 'practice');
  } finally { delete process.env.REAL_UPI; }
  assert.equal((await m.orders.payReady(u.id, u.dev)).realUpi, true);
});

test('E11: a payment left half-way is listed for Home until it is settled', { skip }, async () => {
  const u = await user('9000000206'); const f = await billOf(u, 'electricity');
  const o = await m.orders.createOrder(u.id, u.dev, order(f));
  assert.deepEqual(await m.orders.openOrders(u.id), []);
  await m.orders.startUpi(u.id, o.id);
  assert.deepEqual((await m.orders.openOrders(u.id)).map(x => [x.id, x.state]), [[o.id, 'UPI_PENDING']]);
  assert.equal((await m.orders.startUpi(u.id, o.id)).practice, true); // the practice screen comes back after leaving it
  assert.equal((await m.pool.query("SELECT count(*)::int AS n FROM payment_events WHERE order_id = $1 AND to_state = 'UPI_PENDING'", [o.id])).rows[0].n, 1);
  await m.orders.demoComplete(u.id, o.id, 'success');
  assert.deepEqual(await m.orders.openOrders(u.id), []);
});

// The whole journey with Cashfree's test API played by a fake: no keys, no network. A real sandbox run is still needed.
function fakeReq(raw, headers) { const r = Readable.from([Buffer.from(raw)]); r.headers = headers; return r; }
function fakeRes() { const r = { status: 0, body: null, writeHead(s) { r.status = s; }, end(b) { r.body = b && JSON.parse(b); } }; return r; }
function signed(body) {
  const raw = JSON.stringify(body), ts = String(Math.floor(Date.now() / 1000));
  return fakeReq(raw, { 'x-webhook-timestamp': ts, 'x-webhook-signature': createHmac('sha256', 'test-secret').update(ts + raw).digest('base64') });
}
const paidEvent = (providerOrderId, rupees, id = 1) => ({ type: 'PAYMENT_SUCCESS_WEBHOOK', data: { order: { order_id: providerOrderId, order_amount: rupees, order_currency: 'INR' }, payment: { cf_payment_id: id, payment_status: 'SUCCESS' } } });

test('E8: full lifecycle with a fake Cashfree: yes, order, checkout, signed webhook, biller paid, receipt', { skip }, async () => {
  const u = await user('9000000207');
  await withCashfree((url, o) => o.method === 'POST' ? { payment_session_id: 'session_life_1' } : { order_status: 'ACTIVE' }, async calls => {
    const f = await billOf(u, 'electricity');
    const o = await m.orders.createOrder(u.id, u.dev, order(f));
    assert.equal(o.state, 'APPROVED');
    const up = await m.orders.startUpi(u.id, o.id, 'https://bolpay.example', u.dev);
    assert.match(up.checkoutPath, /session=session_life_1/);
    assert.equal(calls[0].body.order_meta.notify_url, 'https://bolpay.example/api/webhooks/cashfree/pg');
    const pid = (await m.pool.query('SELECT provider_order_id, upi_claimed_at FROM orders WHERE id = $1', [o.id])).rows[0];
    assert.match(pid.provider_order_id, /^bp_/); assert.equal(pid.upi_claimed_at, null);
    // Tampered signature, then a wrong amount: both ignored.
    const bad = signed(paidEvent(pid.provider_order_id, f.amountPaise / 100)); bad.headers['x-webhook-signature'] = 'AAAA';
    let res = fakeRes(); await m.webhooks.cashfreePg(bad, res); assert.equal(res.status, 401);
    res = fakeRes(); await m.webhooks.cashfreePg(signed(paidEvent(pid.provider_order_id, 1)), res); assert.equal(res.status, 200);
    assert.equal((await m.pool.query('SELECT state FROM orders WHERE id = $1', [o.id])).rows[0].state, 'UPI_PENDING');
    // The real one, twice (Cashfree retries): paid once, receipt once.
    for (let i = 0; i < 2; i++) { res = fakeRes(); await m.webhooks.cashfreePg(signed(paidEvent(pid.provider_order_id, f.amountPaise / 100, 77)), res); assert.equal(res.status, 200); }
    const done = await m.orders.getOrder(u.id, o.id);
    assert.equal(done.state, 'BILL_CONFIRMED'); assert.ok(done.receipt.reference); assert.equal(done.test, 'sandbox');
    assert.deepEqual(done.timeline.map(e => e.to_state), ['CREATED', 'APPROVED', 'UPI_PENDING', 'UPI_PAID', 'BILL_PENDING', 'BILL_CONFIRMED']);
    assert.equal((await m.pool.query('SELECT count(*)::int AS n FROM receipts WHERE order_id = $1', [o.id])).rows[0].n, 1);
  });
});

test('E5: the payment partner is called with no lock held; a failed call can be retried, a cancel wins', { skip }, async () => {
  const u = await user('9000000208');
  const real = globalThis.fetch;
  Object.assign(process.env, { PAYMENT_PROVIDER: 'cashfree', CASHFREE_PG_APP_ID: 'id', CASHFREE_PG_SECRET: 'test-secret' });
  let mode = 'fail', release;
  globalThis.fetch = async (url, o) => {
    if (mode === 'fail') return new Response('{}', { status: 500 });
    if (mode === 'slow') await new Promise(r => { release = r; });
    return new Response(JSON.stringify(o.method === 'POST' ? { payment_session_id: 'session_slow_1' } : { order_status: 'TERMINATED' }), { status: 200 });
  };
  try {
    const f = await billOf(u, 'electricity');
    const o = await m.orders.createOrder(u.id, u.dev, order(f));
    await rejects(m.orders.startUpi(u.id, o.id), 'provider_error');
    assert.equal((await m.pool.query('SELECT state, upi_claimed_at FROM orders WHERE id = $1', [o.id])).rows[0].upi_claimed_at, null); // can try again
    mode = 'slow';
    const starting = m.orders.startUpi(u.id, o.id);
    while (!release) await new Promise(r => setTimeout(r, 5));
    // While the partner is answering, the row is not locked: another request is answered at once, not blocked.
    await rejects(m.orders.startUpi(u.id, o.id), 'not_approved');
    assert.equal((await m.orders.cancelOrder(u.id, o.id)).state, 'CANCELLED');
    release();
    await rejects(starting, 'not_approved');
    assert.equal((await m.pool.query('SELECT state FROM orders WHERE id = $1', [o.id])).rows[0].state, 'CANCELLED');
  } finally {
    globalThis.fetch = real; process.env.PAYMENT_PROVIDER = 'demo';
    delete process.env.CASHFREE_PG_APP_ID; delete process.env.CASHFREE_PG_SECRET;
  }
});

test('a scanned bill is a real bill in the app: listed, reminded, paid once, and only its owner sees it', { skip }, async () => {
  const u = await user('9000000071'), other = await user('9000000072');
  const due = new Date(Date.now() + 8 * 86400000).toISOString().slice(0, 10);
  const photo = { kind: 'electricity', company: 'BESCOM', consumer_no: 'W3EH48213', amount_paise: 157800, due_date: due };
  for (const [bad, code] of [[{ amount_paise: 0 }, 'bad_amount'], [{ amount_paise: 1.5 }, 'bad_amount'], [{ due_date: '2026-02-30' }, 'bad_date'], [{ company: ' ' }, 'bad_company']]) await rejects(m.bills.addScannedBill(u.id, { ...photo, ...bad }), code);
  const { id } = await m.bills.addScannedBill(u.id, photo);
  assert.equal((await m.bills.addScannedBill(u.id, photo)).id, id); // the same bill again is not a second bill
  await m.userReminders.createReminder(u.id, { title: 'BESCOM', category: 'electricity', once_date: due }, id);
  const mine = async () => (await m.bills.listBills(u.id)).find(b => b.id === id);
  assert.deepEqual([(await mine()).biller, (await mine()).amountPaise, (await mine()).scanned], ['BESCOM', 157800, true]);
  assert.ok(!(await m.bills.listBills(other.id)).some(b => b.id === id));
  await rejects(m.bills.fetchSavedBill(other.id, id), 'not_found');
  const f = await m.bills.fetchSavedBill(u.id, id);
  assert.deepEqual([f.amountPaise, f.dueDate, f.unusual], [157800, due, false]);
  const body = { kind: 'bill', saved_bill_id: id, amount_paise: 157800 };
  const { issueChallenge } = await import('../server/payments/challenge.js');
  const { challenge } = await issueChallenge(u.id, u.dev, body);
  const o = await m.orders.createOrder(u.id, u.dev, { ...body, idempotency_key: 'scanned-bill-1', consent: { utterance: 'yes', lang: 'en', amount_paise: 157800, scam_answer: 'no', challenge } });
  await m.orders.startUpi(u.id, o.id); await m.orders.demoComplete(u.id, o.id, 'success');
  assert.equal((await mine()).lastState, 'BILL_CONFIRMED');
  const r = (await m.userReminders.listReminders(u.id)).find(x => x.savedBillId === id);
  assert.deepEqual([r.paid, r.status], [true, 'done']);
  await rejects(m.bills.addScannedBill(u.id, photo), 'already_paid');
  process.env.BILL_PROVIDER = 'other'; await rejects(m.bills.addScannedBill(u.id, photo), 'not_ready'); process.env.BILL_PROVIDER = 'demo'; // never with real bills
});

test('something locked with an old key never hides the other bills, and is never paid', { skip }, async () => {
  const u = await user('9000000073');
  const old = ['AAAAAAAAAAAAAAAA', 'AAAAAAAAAAAAAAAAAAAAAA==', 'AAAA'].join('.'), before = (await m.bills.listBills(u.id)).length;
  await m.pool.query('UPDATE saved_bills SET consumer_ref = $1 WHERE id = (SELECT min(id) FROM saved_bills WHERE user_id = $2)', [old, u.id]);
  assert.equal((await m.bills.listBills(u.id)).length, before);
  const s = await m.merchants.addMerchant(u.id, { qr: 'upi://pay?pa=oldshop@ybl&pn=Old', nickname: 'Old shop' });
  await m.pool.query('UPDATE saved_merchants SET vpa = $1 WHERE id = $2', [old, s.id]);
  assert.deepEqual(await m.merchants.listMerchants(u.id), []);
  await assert.rejects(m.merchants.merchantForPay(m.pool, u.id, s.id));
  assert.equal((await m.merchants.addMerchant(u.id, { qr: 'upi://pay?pa=oldshop@ybl&pn=Old', nickname: 'Old shop', confirm_change: true })).vpa, 'ol•••••@ybl'); // scanned again, it works
});
