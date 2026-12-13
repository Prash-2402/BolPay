// Server safety rules against a real Postgres (DATABASE_URL_TEST). The test database is wiped first.
import test from 'node:test';
import assert from 'node:assert/strict';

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
    orders: await import('../server/payments/orders.js'),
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
  assert.deepEqual(await m.orders.payReady(b.userId, dev(b)), { ok: true });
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
  await withCashfree(() => ({}), async () => assert.equal(m.orders.paymentProvider('family').name, 'demo')); // test mode: practice, not the shop's account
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
