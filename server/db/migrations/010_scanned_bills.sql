-- A bill read from a photo or PDF is kept like any other bill, and its reminder knows which bill it is for.
ALTER TABLE user_reminders ADD COLUMN IF NOT EXISTS saved_bill_id BIGINT REFERENCES saved_bills(id);
