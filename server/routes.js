// App API (IMPLEMENTATION.md 9.3). Every handler gets ctx = { params, ip }.
import { createRouter } from './http/router.js';
import { readBody, send } from './http/json.js';
import { HttpError } from './http/errors.js';
import { requireAuth } from './http/auth-middleware.js';
import { hasDb } from './db/pool.js';
import { startOtp, verifyOtp } from './auth/otp.js';
import { signIn, refreshSession, signOut, signOutEverywhere } from './auth/sessions.js';
import { getMe, updateProfile, setPushToken } from './users/profiles.js';
import { seedDemoBills, listBillersFor, listBills, addBill, addScannedBill, fetchSavedBill } from './bills/saved-bills.js';
import { issueChallenge } from './payments/challenge.js';
import { payReady, openOrders, createOrder, getOrder, startUpi, cancelOrder, merchantResult, demoComplete, history, listTransfers, confirmReceived, raiseComplaint, listComplaints } from './payments/orders.js';
import { createScan, returned } from './scan/scan.js';
import { getReceiver, saveReceiver, createRequest, getRequest, answerRequest } from './receive/receive.js';
import { listPlans, OPERATORS } from './bills/recharge.js';
import { query as dbQuery } from './db/pool.js';
import { listMerchants, addMerchant, renameMerchant, removeMerchant } from './payments/merchants.js';
import { assessRisk, recordRiskChoice } from './payments/risk.js';
import { listReminders, createReminder, updateReminder, setReminderState } from './reminders/user-reminders.js';
import { todaysNews } from './news/news.js';
import { cashfreePg } from './payments/webhooks.js';
import { stopAll, getSafety, setLimits, unlock } from './safety/safety.js';
import { listFamily, createInvite, acceptInvite, confirmLink, setRole, removeLink, listPayees, addPayee, decideApproval, createPayRequest, listPayRequests, acceptPayRequest, listAskedRequests, declinePayRequest, cancelPayRequest, payForElder, elderBills } from './family/family.js';
import { listNotifications, markRead } from './notify/notify.js';
import { saveMedia, readMedia } from './media/store.js';
import { listCircles, createCircle, createCircleInvite, joinCircle, listPosts, addPost, react, report, listMembers, addQuestion, answerQuestion, block, unblock, listBlocked, leaveCircle, checkin } from './circle/circle.js';

// Render gives its own address in RENDER_EXTERNAL_URL.
const publicAddress = () => (process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');
// The address this phone used to reach us: the public one when set, otherwise the laptop's own.
function ownAddress(req) {
  if (publicAddress()) return publicAddress();
  const host = String(req.headers.host || '');
  return /^[\w.-]+(:\d{1,5})?$/.test(host) ? 'http://' + host : undefined;
}

export const router = createRouter();
const auth = fn => async (req, res, ctx) => fn(req, res, { ...ctx, who: requireAuth(req) });

router.post('/api/auth/otp/start', async (req, res, ctx) => send(res, 200, await startOtp((await readBody(req)).phone, ctx.ip)));
router.post('/api/auth/otp/verify', async (req, res) => {
  const b = await readBody(req);
  const phone = await verifyOtp(b.phone, b.code);
  const s = await signIn(phone, b.device, b.device_key);
  await seedDemoBills(s.userId);
  send(res, 200, { access: s.access, refresh: s.refresh, isNew: s.isNew, deviceKey: s.deviceKey, ...(await getMe(s.userId)) });
});
router.post('/api/auth/refresh', async (req, res) => send(res, 200, await refreshSession((await readBody(req)).refresh)));
router.post('/api/auth/logout', auth(async (req, res, { who }) => { await signOut(who.deviceId); send(res, 200, { ok: true }); }));
router.post('/api/auth/logout-all', auth(async (req, res, { who }) => { await signOutEverywhere(who.userId); send(res, 200, { ok: true }); }));

router.get('/api/me', auth(async (req, res, { who }) => send(res, 200, await getMe(who.userId))));
router.patch('/api/me/profile', auth(async (req, res, { who }) => send(res, 200, await updateProfile(who.userId, await readBody(req)))));
router.post('/api/me/push-token', auth(async (req, res, { who }) => { await setPushToken(who.deviceId, (await readBody(req)).token); send(res, 200, { ok: true }); }));

router.get('/api/billers', auth(async (req, res, { query }) => send(res, 200, { billers: await listBillersFor(query.get('category'), query.get('q')) })));
router.get('/api/bills', auth(async (req, res, { who }) => send(res, 200, { bills: await listBills(who.userId) })));
router.post('/api/bills', auth(async (req, res, { who }) => {
  const b = await readBody(req);
  send(res, 201, await addBill(who.userId, b.for_user_id || who.userId, { billerId: b.biller_id, consumerRef: b.consumer_ref, nickname: b.nickname }));
}));
router.post('/api/bills/scanned', auth(async (req, res, { who }) => {
  const b = await readBody(req), bill = await addScannedBill(who.userId, b);
  // Its reminder too, unless the last date is already here. A full reminder list never loses the bill.
  if (bill.isNew) await createReminder(who.userId, { title: String(b.company), category: b.kind, once_date: b.due_date, lead_days: 1 }, bill.id).catch(() => {});
  send(res, 201, { id: bill.id });
}));
router.post('/api/bills/:id/fetch', auth(async (req, res, { who, params }) => send(res, 200, await fetchSavedBill(who.userId, params.id))));

router.get('/api/news', auth(async (req, res) => send(res, 200, await todaysNews())));
router.get('/api/pay/ready', auth(async (req, res, { who }) => send(res, 200, await payReady(who.userId, who.deviceId))));
router.post('/api/pay/challenge', auth(async (req, res, { who }) => send(res, 201, await issueChallenge(who.userId, who.deviceId, await readBody(req)))));
router.get('/api/orders/open', auth(async (req, res, { who }) => send(res, 200, { orders: await openOrders(who.userId) })));
router.post('/api/orders', auth(async (req, res, { who }) => send(res, 201, await createOrder(who.userId, who.deviceId, await readBody(req)))));
router.get('/api/orders/:id', auth(async (req, res, { who, params }) => send(res, 200, await getOrder(who.userId, params.id))));
router.post('/api/orders/:id/upi', auth(async (req, res, { who, params }) => send(res, 200, await startUpi(who.userId, params.id, ownAddress(req), who.deviceId))));
router.get('/api/reminders', auth(async (req, res, { who }) => send(res, 200, { reminders: await listReminders(who.userId) })));
router.post('/api/reminders', auth(async (req, res, { who }) => send(res, 201, await createReminder(who.userId, await readBody(req)))));
router.post('/api/reminders/:id', auth(async (req, res, { who, params }) => send(res, 200, await updateReminder(who.userId, params.id, await readBody(req)))));
router.post('/api/reminders/:id/:action', auth(async (req, res, { who, params }) => send(res, 200, await setReminderState(who.userId, params.id, params.action))));
router.post('/api/risk/check', auth(async (req, res, { who }) => send(res, 200, await assessRisk(who.userId, await readBody(req)))));
router.post('/api/risk/choice', auth(async (req, res, { who }) => send(res, 200, await recordRiskChoice(who.userId, await readBody(req)))));
router.post('/api/orders/:id/shop-result', auth(async (req, res, { who, params }) => send(res, 200, await merchantResult(who.userId, params.id, (await readBody(req)).paid === true))));
router.get('/api/merchants', auth(async (req, res, { who }) => send(res, 200, { merchants: await listMerchants(who.userId) })));
router.post('/api/merchants', auth(async (req, res, { who }) => send(res, 201, await addMerchant(who.userId, await readBody(req)))));
router.post('/api/merchants/:id/rename', auth(async (req, res, { who, params }) => send(res, 200, await renameMerchant(who.userId, params.id, await readBody(req)))));
router.post('/api/merchants/:id/remove', auth(async (req, res, { who, params }) => send(res, 200, await removeMerchant(who.userId, params.id))));
router.post('/api/orders/:id/cancel', auth(async (req, res, { who, params }) => send(res, 200, await cancelOrder(who.userId, params.id))));
router.post('/api/demo/orders/:id/complete', auth(async (req, res, { who, params }) => {
  const { result } = await readBody(req);
  if (!['success', 'fail'].includes(result)) throw new HttpError(400, 'bad_result');
  send(res, 200, await demoComplete(who.userId, params.id, result));
}));
router.get('/api/history', auth(async (req, res, { who, query }) => send(res, 200, await history(who.userId, query.get('month')))));

router.get('/api/safety', auth(async (req, res, { who }) => send(res, 200, await getSafety(who.userId))));
router.post('/api/safety/stop', auth(async (req, res, { who }) => send(res, 200, await stopAll(who.userId))));
router.patch('/api/safety', auth(async (req, res, { who }) => send(res, 200, await setLimits(who.userId, await readBody(req)))));
router.post('/api/safety/unlock', auth(async (req, res, { who }) => {
  const b = await readBody(req);
  const me = await getMe(who.userId);
  await verifyOtp(me.user.phone, b.code);
  send(res, 200, await unlock(who.userId));
}));

router.get('/api/family', auth(async (req, res, { who }) => send(res, 200, { links: await listFamily(who.userId) })));
router.post('/api/family/invites', auth(async (req, res, { who }) => send(res, 201, await createInvite(who.userId, await readBody(req)))));
router.post('/api/family/invites/accept', auth(async (req, res, { who }) => send(res, 200, await acceptInvite(who.userId, (await readBody(req)).token))));
router.post('/api/family/links/:id/confirm', auth(async (req, res, { who, params }) => send(res, 200, { links: await confirmLink(who.userId, params.id) })));
router.patch('/api/family/links/:id', auth(async (req, res, { who, params }) => send(res, 200, { links: await setRole(who.userId, params.id, (await readBody(req)).role) })));
router.delete('/api/family/links/:id', auth(async (req, res, { who, params }) => send(res, 200, await removeLink(who.userId, params.id))));
router.get('/api/family/payees', auth(async (req, res, { who }) => send(res, 200, { payees: await listPayees(who.userId) })));
router.post('/api/family/payees', auth(async (req, res, { who }) => send(res, 201, await addPayee(who.userId, await readBody(req)))));
router.post('/api/approvals/:orderId', auth(async (req, res, { who, params }) => send(res, 200, await decideApproval(who.userId, params.orderId, (await readBody(req)).decision))));
router.get('/api/pay-requests', auth(async (req, res, { who }) => send(res, 200, { requests: await listPayRequests(who.userId) })));
router.get('/api/pay-requests/asked', auth(async (req, res, { who }) => send(res, 200, { requests: await listAskedRequests(who.userId) })));
router.post('/api/pay-requests/:id/decline', auth(async (req, res, { who, params }) => send(res, 200, await declinePayRequest(who.userId, params.id))));
router.post('/api/pay-requests/:id/cancel', auth(async (req, res, { who, params }) => send(res, 200, await cancelPayRequest(who.userId, params.id))));
router.get('/api/family/elders/:id/bills', auth(async (req, res, { who, params }) => send(res, 200, { bills: await elderBills(who.userId, params.id) })));
router.post('/api/family/pay-for', auth(async (req, res, { who }) => send(res, 201, await payForElder(who.userId, await readBody(req)))));
router.post('/api/pay-requests', auth(async (req, res, { who }) => send(res, 201, await createPayRequest(who.userId, await readBody(req)))));
router.post('/api/pay-requests/:id/accept', auth(async (req, res, { who, params }) => {
  const b = await readBody(req);
  send(res, 200, await acceptPayRequest(who.userId, params.id, b.idempotency_key, b.amount_paise));
}));
router.post('/api/notifications/:id/read', auth(async (req, res, { who, params }) => send(res, 200, await markRead(who.userId, params.id))));
router.get('/api/notifications', auth(async (req, res, { who }) => send(res, 200, { notifications: await listNotifications(who.userId) })));

router.get('/api/circles', auth(async (req, res, { who }) => send(res, 200, { circles: await listCircles(who.userId) })));
router.post('/api/circles', auth(async (req, res, { who }) => send(res, 201, await createCircle(who.userId, await readBody(req)))));
router.post('/api/circles/join', auth(async (req, res, { who }) => send(res, 200, await joinCircle(who.userId, await readBody(req)))));
router.post('/api/circles/:id/invites', auth(async (req, res, { who, params }) => send(res, 201, await createCircleInvite(who.userId, params.id))));
router.get('/api/circles/:id/posts', auth(async (req, res, { who, params, query }) => send(res, 200, { posts: await listPosts(who.userId, params.id, query.get('before'), query.get('after')) })));
router.post('/api/circles/:id/posts', auth(async (req, res, { who, params }) => send(res, 201, await addPost(who.userId, params.id, await readBody(req)))));
router.get('/api/circles/:id/members', auth(async (req, res, { who, params }) => send(res, 200, { members: await listMembers(who.userId, params.id) })));
router.post('/api/circles/:id/questions', auth(async (req, res, { who, params }) => send(res, 201, await addQuestion(who.userId, params.id, await readBody(req)))));
router.post('/api/posts/:id/answer', auth(async (req, res, { who, params }) => send(res, 200, await answerQuestion(who.userId, params.id, (await readBody(req)).answer))));
router.post('/api/posts/:id/react', auth(async (req, res, { who, params }) => send(res, 200, await react(who.userId, params.id, (await readBody(req)).emoji))));
router.post('/api/posts/:id/report', auth(async (req, res, { who, params }) => send(res, 200, await report(who.userId, params.id, (await readBody(req)).reason))));
router.post('/api/users/:id/block', auth(async (req, res, { who, params }) => send(res, 200, await block(who.userId, params.id))));
router.delete('/api/users/:id/block', auth(async (req, res, { who, params }) => send(res, 200, await unblock(who.userId, params.id))));
router.get('/api/blocks', auth(async (req, res, { who }) => send(res, 200, { blocked: await listBlocked(who.userId) })));
router.post('/api/circles/:id/leave', auth(async (req, res, { who, params }) => send(res, 200, await leaveCircle(who.userId, params.id))));
router.post('/api/checkins', auth(async (req, res, { who }) => send(res, 200, await checkin(who.userId, (await readBody(req)).circle_id))));

router.post('/api/media', auth(async (req, res, { who }) => send(res, 201, await saveMedia(who.userId, await readBody(req, 3 * 1024 * 1024)))));
router.get('/api/media/:key', auth(async (req, res, { who, params }) => {
  const m = await readMedia(who.userId, params.key);
  res.writeHead(200, { 'Content-Type': m.mime, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
  res.end(m.bytes);
}));

router.get('/api/recharge/operators', auth(async (req, res, { who }) => send(res, 200, { operators: OPERATORS,
  numbers: (await dbQuery("SELECT DISTINCT ON (recharge_number) recharge_number AS number, recharge_operator AS operator FROM orders WHERE user_id = $1 AND recharge_number IS NOT NULL ORDER BY recharge_number, id DESC LIMIT 10", [who.userId])).rows })));
router.get('/api/recharge/plans', auth(async (req, res, { query }) => send(res, 200, await listPlans(query.get('operator'), query.get('number')))));
router.get('/api/family/transfers', auth(async (req, res, { who }) => send(res, 200, { transfers: await listTransfers(who.userId) })));
router.post('/api/family/transfers/:orderId/received', auth(async (req, res, { who, params }) => send(res, 200, await confirmReceived(who.userId, params.orderId, (await readBody(req)).received))));
router.post('/api/complaints', auth(async (req, res, { who }) => { const b = await readBody(req); send(res, 201, await raiseComplaint(who.userId, b.order_id, b.reason)); }));
router.get('/api/complaints', auth(async (req, res, { who }) => send(res, 200, { complaints: await listComplaints(who.userId) })));

router.post('/api/scan', auth(async (req, res, { who }) => send(res, 200, await createScan(who.userId, (await readBody(req)).text))));
router.post('/api/orders/:id/returned', auth(async (req, res, { who, params }) => send(res, 200, await returned(who.userId, params.id, (await readBody(req)).answer))));
router.get('/api/receive/me', auth(async (req, res, { who }) => send(res, 200, await getReceiver(who.userId))));
router.post('/api/receive/me', auth(async (req, res, { who }) => send(res, 200, await saveReceiver(who.userId, await readBody(req)))));
router.post('/api/receive', auth(async (req, res, { who }) => send(res, 201, await createRequest(who.userId, await readBody(req)))));
router.get('/api/receive/:id', auth(async (req, res, { who, params }) => send(res, 200, await getRequest(who.userId, params.id))));
router.post('/api/receive/:id/answer', auth(async (req, res, { who, params }) => send(res, 200, await answerRequest(who.userId, params.id, (await readBody(req)).received))));

router.post('/api/webhooks/cashfree/pg', cashfreePg);

// Returns true when the request was handled here.
export async function handleApi(req, res, path, ip) {
  const m = router.match(req.method, path);
  if (!m) return false;
  try {
    if (!hasDb()) throw new HttpError(503, 'db_not_set', 'Accounts need a database.');
    const query = new URL(req.url, 'http://x').searchParams;
    await m.handler(req, res, { params: m.params, ip, query });
  } catch (error) {
    if (res.headersSent) return true;
    if (error instanceof HttpError) send(res, error.status, { error: error.code, message: error.message });
    else { console.error('api error:', error.code || error.name); send(res, 500, { error: 'server_error' }); }
  }
  return true;
}
