-- Scan and pay: a UPI code someone scanned. It can be paid for 10 minutes and only once.
CREATE TABLE scans (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  link TEXT NOT NULL,
  vpa_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  amount_paise BIGINT CHECK (amount_paise > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Get paid: this person's own UPI ID and the codes they show. The person who is paid says whether the money came.
CREATE TABLE receive_profiles (
  user_id BIGINT PRIMARY KEY REFERENCES users(id),
  name TEXT NOT NULL,
  vpa TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE receive_requests (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  ref TEXT NOT NULL UNIQUE,
  vpa_hash TEXT NOT NULL,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  state TEXT NOT NULL DEFAULT 'waiting' CHECK (state IN ('waiting','sent','received','not_received')),
  order_id BIGINT UNIQUE REFERENCES orders(id),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE orders DROP CONSTRAINT orders_kind_check;
ALTER TABLE orders ADD CONSTRAINT orders_kind_check CHECK (kind IN ('bill','recharge','family','scan'));
ALTER TABLE orders ADD COLUMN scan_id BIGINT UNIQUE REFERENCES scans(id);
