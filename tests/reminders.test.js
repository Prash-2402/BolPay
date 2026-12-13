import test from 'node:test';
import assert from 'node:assert/strict';
import { dueDate, reminderStatus, sendToday, reminderDay, indiaToday } from '../shared/reminders.js';

const monthly = (extra = {}) => ({ day_of_month: 5, lead_days: 2, ...extra });

test('monthly reminders recur, across the year end too', () => {
  assert.equal(dueDate(monthly(), '2026-12-01'), '2026-12-05');
  assert.equal(dueDate(monthly({ done_for: '2026-12-05' }), '2026-12-06'), '2027-01-05');
  assert.equal(dueDate(monthly(), '2026-12-20'), '2027-01-05'); // more than a week past: the next one
  assert.equal(reminderStatus(monthly(), '2026-12-08'), 'overdue');
  assert.equal(reminderStatus(monthly({ done_for: '2026-12-05' }), '2026-12-04'), 'upcoming'); // done moves on
});
test('sent once per due date, from the lead days, never when paused or done', () => {
  assert.equal(sendToday(monthly(), '2026-12-02'), false);
  assert.equal(sendToday(monthly(), '2026-12-03'), true);
  assert.equal(sendToday(monthly({ last_sent_for: '2026-12-05' }), '2026-12-04'), false);
  assert.equal(sendToday(monthly({ paused_at: '2026-12-01' }), '2026-12-03'), false);
  assert.equal(sendToday({ once_date: '2026-12-10', lead_days: 0, done_for: '2026-12-10' }, '2026-12-10'), false);
  assert.equal(sendToday({ once_date: '2026-12-10', lead_days: 0 }, '2026-12-10'), true);
});
test('a day is read from what was said, or nothing when unclear', () => {
  assert.equal(reminderDay('Remind me to pay my electricity bill on the fifth of every month'), 5);
  assert.equal(reminderDay('har mahine 12 tarikh ko'), 12);
  assert.equal(reminderDay('हर महीने १५ तारीख'), 15);
  assert.equal(reminderDay('on the 3rd'), 3);
  assert.equal(reminderDay('twenty first'), 21);
  assert.equal(reminderDay('every month'), null);
  assert.equal(reminderDay('the 5th or 6th'), null);
  assert.equal(reminderDay('the 30th'), null); // not every month has it
});
test('India date', () => assert.equal(indiaToday(new Date('2026-12-13T20:00:00Z')), '2026-12-14'));
