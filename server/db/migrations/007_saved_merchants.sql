-- Saved shops: a neighbourhood shop's UPI QR, scanned once and paid again by tap or voice (feature plan 2026-12).
-- The UPI ID is stored sealed (DATA_KEY), like consumer numbers; vpa_hash lets the server spot a changed QR.
CREATE TABLE IF NOT EXISTS saved_merchants (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  nickname TEXT NOT NULL,
  payee_name TEXT NOT NULL DEFAULT '',
  vpa TEXT NOT NULL,
  vpa_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS saved_merchants_user ON saved_merchants (user_id) WHERE deleted_at IS NULL;

-- A shop payment is an order too, so stop-all, the new-phone hold, limits and the scam question all apply.
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_kind_check;
ALTER TABLE orders ADD CONSTRAINT orders_kind_check CHECK (kind IN ('bill','recharge','family','scan','merchant'));
ALTER TABLE orders ADD COLUMN IF NOT EXISTS merchant_id BIGINT REFERENCES saved_merchants(id);
