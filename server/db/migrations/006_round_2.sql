-- Unread counts, questions made by members, the chosen voice, and recharge numbers.
ALTER TABLE circle_members ADD COLUMN seen_post_id BIGINT NOT NULL DEFAULT 0;
ALTER TABLE posts ADD COLUMN quiz JSONB;
ALTER TABLE posts DROP CONSTRAINT posts_kind_check;
ALTER TABLE posts ADD CONSTRAINT posts_kind_check CHECK (kind IN ('voice','photo','text','checkin','event','question'));
ALTER TABLE profiles ADD COLUMN regional_numbers BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE orders ADD COLUMN recharge_number TEXT;
ALTER TABLE orders ADD COLUMN recharge_operator TEXT;
