-- Server-issued payment challenges (evaluation finding E1). A yes counts only with an unused, unexpired challenge
-- that the server made for this user, this phone, this payee or bill and this exact amount.
CREATE TABLE IF NOT EXISTS pay_challenges (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  device_id BIGINT NOT NULL REFERENCES devices(id),
  kind TEXT NOT NULL,
  target TEXT NOT NULL,
  amount_paise BIGINT NOT NULL,
  nonce_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  order_id BIGINT REFERENCES orders(id)
);
CREATE INDEX IF NOT EXISTS pay_challenges_user ON pay_challenges(user_id, created_at);
-- startUpi claims an order in a short transaction, then calls the payment partner with no lock held (finding E5).
ALTER TABLE orders ADD COLUMN IF NOT EXISTS upi_claimed_at TIMESTAMPTZ;
-- Numbers in the language's own digits: empty now means "the usual for the language" (HANDOVER 7.9). Many Tamil and
-- Malayalam readers know only 0-9, so those two default to 0-9. A choice made in Settings (true or false) is kept.
ALTER TABLE profiles ALTER COLUMN regional_numbers DROP NOT NULL;
ALTER TABLE profiles ALTER COLUMN regional_numbers DROP DEFAULT;
UPDATE profiles SET regional_numbers = NULL WHERE regional_numbers = true;
