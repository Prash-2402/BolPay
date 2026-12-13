// Bill reminder dates, shared by the server and the app. All dates are India dates as 'YYYY-MM-DD' strings.
// Monthly reminders use days 1 to 28 so every month has that day.
const pad = n => String(n).padStart(2, '0');
export const isoDay = (y, m, d) => y + '-' + pad(m) + '-' + pad(d);
export function indiaToday(now = new Date()) {
  const t = new Date(now.getTime() + 330 * 60000);
  return isoDay(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}
export function addDays(iso, days) {
  const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// The due date this reminder is about now: a one-time date, or this month's day (next month's once it is done).
export function dueDate(r, today) {
  if (r.once_date) return r.once_date;
  const [y, m] = today.split('-').map(Number);
  const thisMonth = isoDay(y, m, r.day_of_month);
  const next = m === 12 ? isoDay(y + 1, 1, r.day_of_month) : isoDay(y, m + 1, r.day_of_month);
  // Stays on this month's date until marked done or a week past it, so a missed bill shows as overdue.
  if (r.done_for === thisMonth || addDays(thisMonth, 7) < today) return next;
  return thisMonth;
}

// paused, done, overdue or upcoming. "done" means the person said so; it never claims a payment went through.
export function reminderStatus(r, today) {
  if (r.paused_at) return 'paused';
  const due = dueDate(r, today);
  if (r.done_for === due) return 'done';
  return due < today ? 'overdue' : 'upcoming';
}

// Whether the reminder should be sent today (and has not been sent for this due date).
export function sendToday(r, today) {
  if (r.paused_at) return false;
  const due = dueDate(r, today);
  return r.done_for !== due && r.last_sent_for !== due && addDays(due, -r.lead_days) <= today && today <= due;
}

// "Remind me to pay my electricity bill on the fifth of every month" -> { day: 5 } (the bill type comes from the
// usual bill words). Only a day is read; anything unclear returns null so the screen asks instead of guessing.
const ORDINALS = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
  eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18,
  nineteenth: 19, twentieth: 20, 'twenty-first': 21, 'twenty-second': 22, 'twenty-third': 23, 'twenty-fourth': 24,
  'twenty-fifth': 25, 'twenty-sixth': 26, 'twenty-seventh': 27, 'twenty-eighth': 28 };
const DIGITS = { '०': 0, '१': 1, '२': 2, '३': 3, '४': 4, '५': 5, '६': 6, '७': 7, '८': 8, '९': 9, '০': 0, '১': 1, '২': 2, '৩': 3, '৪': 4, '৫': 5, '৬': 6, '৭': 7, '৮': 8, '৯': 9, '௦': 0, '௧': 1, '௨': 2, '௩': 3, '௪': 4, '௫': 5, '௬': 6, '௭': 7, '௮': 8, '௯': 9 };
export function reminderDay(text) {
  const t = String(text || '').toLowerCase().replace(/[०-९০-৯௦-௯]/g, c => DIGITS[c]).replace(/twenty (first|second|third|fourth|fifth|sixth|seventh|eighth)/g, 'twenty-$1');
  const found = new Set();
  for (const [w, n] of Object.entries(ORDINALS)) if (new RegExp('(^|[^a-z-])' + w + '([^a-z-]|$)').test(t)) found.add(n);
  for (const m of t.matchAll(/(?:^|\D)(\d{1,2})(?:st|nd|rd|th)?(?!\d)/g)) found.add(Number(m[1]));
  const days = [...found].filter(n => n >= 1 && n <= 31);
  return days.length === 1 && days[0] <= 28 ? days[0] : null;
}
