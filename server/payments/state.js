// Order state machine (IMPLEMENTATION.md 10.2). Every change goes through transition().
import { HttpError } from '../http/errors.js';

export const NEXT = {
  CREATED: ['AWAITING_SECOND_APPROVAL', 'APPROVED', 'CANCELLED', 'EXPIRED'],
  AWAITING_SECOND_APPROVAL: ['APPROVED', 'CANCELLED', 'EXPIRED'],
  APPROVED: ['UPI_PENDING', 'CANCELLED', 'EXPIRED'],
  UPI_PENDING: ['CANCELLED', 'UPI_PAID', 'UPI_FAILED', 'EXPIRED', 'SENT_UNVERIFIED'],
  UPI_PAID: ['BILL_PENDING', 'REFUND_PENDING', 'SENT_UNVERIFIED'],
  BILL_PENDING: ['BILL_CONFIRMED', 'BILL_FAILED'],
  BILL_FAILED: ['REFUND_PENDING'],
  REFUND_PENDING: ['REFUNDED'],
  SENT_UNVERIFIED: ['RECEIVED_CONFIRMED', 'DISPUTED'],
  BILL_CONFIRMED: [], CANCELLED: [], EXPIRED: [], UPI_FAILED: [], REFUNDED: [], RECEIVED_CONFIRMED: [], DISPUTED: []
};

// Plain message key the app speaks for each state (shared/strings.js keys).
export const MESSAGE = {
  UPI_PENDING: 'state.upiPending', UPI_PAID: 'state.billPending', BILL_PENDING: 'state.billPending',
  UPI_FAILED: 'state.upiFailed', BILL_FAILED: 'state.billFailed', REFUND_PENDING: 'state.billFailed',
  BILL_CONFIRMED: 'state.billConfirmed', SENT_UNVERIFIED: 'state.sentUnverified', RECEIVED_CONFIRMED: 'state.received'
};

// After scanning a code the other person is a shop or a friend, not family.
export const SCAN_MESSAGE = { SENT_UNVERIFIED: 'state.scanSent', RECEIVED_CONFIRMED: 'state.scanReceived', DISPUTED: 'state.scanDisputed' };

export const canMove = (from, to) => (NEXT[from] || []).includes(to);

// Runs inside the caller's transaction (client). Duplicate provider events are ignored.
export async function transition(client, orderId, to, source, eventId = null, payload = null) {
  const order = (await client.query('SELECT id, state FROM orders WHERE id = $1 FOR UPDATE', [orderId])).rows[0];
  if (!order) throw new HttpError(404, 'not_found');
  if (eventId) {
    const seen = await client.query('SELECT 1 FROM payment_events WHERE provider_event_id = $1', [eventId]);
    if (seen.rows.length) return { state: order.state, duplicate: true };
  }
  if (!canMove(order.state, to)) throw new HttpError(409, 'bad_transition', order.state + ' -> ' + to);
  await client.query('INSERT INTO payment_events (order_id, from_state, to_state, source, provider_event_id, payload) VALUES ($1,$2,$3,$4,$5,$6)', [orderId, order.state, to, source, eventId, payload]);
  await client.query('UPDATE orders SET state = $1 WHERE id = $2', [to, orderId]);
  return { state: to, duplicate: false };
}
