-- A secret kept in the phone's secure storage, so signing in again on the same phone is not a "new phone" (rule 18).
ALTER TABLE devices ADD COLUMN key_hash TEXT;
CREATE UNIQUE INDEX devices_key ON devices(user_id, key_hash) WHERE key_hash IS NOT NULL;
