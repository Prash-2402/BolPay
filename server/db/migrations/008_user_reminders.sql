-- Bill reminders the person sets themselves ("the 5th of every month"). User-entered, not checked with any biller.
-- Dates are India dates (Asia/Kolkata has no daylight saving). last_sent_for and done_for hold the due date a
-- reminder was last sent for or marked done for, so a reminder is never sent twice for the same due date.
CREATE TABLE IF NOT EXISTS user_reminders (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  category TEXT,
  day_of_month INT CHECK (day_of_month BETWEEN 1 AND 28),
  once_date DATE,
  lead_days INT NOT NULL DEFAULT 1 CHECK (lead_days BETWEEN 0 AND 7),
  paused_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  last_sent_for DATE,
  done_for DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((day_of_month IS NULL) <> (once_date IS NULL))
);
CREATE INDEX IF NOT EXISTS user_reminders_user ON user_reminders (user_id) WHERE deleted_at IS NULL;
