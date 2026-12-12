-- BolPay initial schema (IMPLEMENTATION.md section 9.2). Money is integer paise. Times are UTC.
CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY,
  phone TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
CREATE TABLE devices (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  name TEXT,
  push_token TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ
);
CREATE TABLE sessions (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  device_id BIGINT NOT NULL REFERENCES devices(id),
  refresh_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ
);
CREATE TABLE otp_requests (
  id BIGSERIAL PRIMARY KEY,
  phone TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  used_at TIMESTAMPTZ
);
CREATE INDEX otp_requests_phone ON otp_requests(phone);
CREATE TABLE profiles (
  user_id BIGINT PRIMARY KEY REFERENCES users(id),
  name TEXT,
  lang TEXT NOT NULL DEFAULT 'en',
  voice_id TEXT,
  voice_speed TEXT NOT NULL DEFAULT 'normal',
  text_size INT NOT NULL DEFAULT 1,
  simple_mode BOOLEAN NOT NULL DEFAULT false,
  mode TEXT NOT NULL DEFAULT 'elder' CHECK (mode IN ('elder','helper')),
  payments_stopped_at TIMESTAMPTZ,
  daily_limit_paise BIGINT,
  per_payment_limit_paise BIGINT,
  approver_limit_paise BIGINT
);
CREATE TABLE consents (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('voice_ai','family_sharing','circle')),
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ
);
CREATE TABLE family_links (
  id BIGSERIAL PRIMARY KEY,
  elder_id BIGINT NOT NULL REFERENCES users(id),
  member_id BIGINT NOT NULL REFERENCES users(id),
  role TEXT NOT NULL CHECK (role IN ('viewer','helper','approver')),
  relation TEXT,
  invited_by BIGINT REFERENCES users(id),
  consent_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ
);
CREATE TABLE family_invites (
  id BIGSERIAL PRIMARY KEY,
  elder_id BIGINT NOT NULL REFERENCES users(id),
  phone TEXT,
  role TEXT NOT NULL CHECK (role IN ('viewer','helper','approver')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ
);
CREATE TABLE billers (
  id BIGSERIAL PRIMARY KEY,
  provider TEXT NOT NULL,
  provider_biller_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  logo_url TEXT,
  verified BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (provider, provider_biller_id)
);
CREATE TABLE saved_bills (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  biller_id BIGINT NOT NULL REFERENCES billers(id),
  consumer_ref TEXT NOT NULL, -- AES-256-GCM encrypted with DATA_KEY
  nickname TEXT,
  created_by BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
CREATE TABLE bill_fetches (
  id BIGSERIAL PRIMARY KEY,
  saved_bill_id BIGINT NOT NULL REFERENCES saved_bills(id),
  amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
  due_date DATE,
  customer_name TEXT,
  provider_ref TEXT,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  raw JSONB
);
CREATE TABLE payees (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  family_link_id BIGINT REFERENCES family_links(id),
  name TEXT NOT NULL,
  vpa TEXT NOT NULL, -- AES-256-GCM encrypted with DATA_KEY
  added_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  usable_after TIMESTAMPTZ NOT NULL
);
CREATE TABLE orders (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('bill','recharge','family')),
  saved_bill_id BIGINT REFERENCES saved_bills(id),
  payee_id BIGINT REFERENCES payees(id),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  state TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  provider_order_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_by_user_id BIGINT REFERENCES users(id),
  UNIQUE (user_id, idempotency_key)
);
CREATE TABLE payment_events (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES orders(id),
  from_state TEXT,
  to_state TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('app','webhook','poll','reconcile','admin')),
  provider_event_id TEXT UNIQUE,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE approvals (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES orders(id),
  approver_id BIGINT NOT NULL REFERENCES users(id),
  decision TEXT NOT NULL CHECK (decision IN ('yes','no')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE pay_requests (
  id BIGSERIAL PRIMARY KEY,
  elder_id BIGINT NOT NULL REFERENCES users(id),
  helper_id BIGINT NOT NULL REFERENCES users(id),
  saved_bill_id BIGINT NOT NULL REFERENCES saved_bills(id),
  order_id BIGINT REFERENCES orders(id),
  state TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE receipts (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL UNIQUE REFERENCES orders(id),
  reference TEXT NOT NULL,
  biller_ref TEXT,
  pdf_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE reminders (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  saved_bill_id BIGINT REFERENCES saved_bills(id),
  kind TEXT NOT NULL,
  remind_at TIMESTAMPTZ NOT NULL,
  sent_at TIMESTAMPTZ,
  created_by BIGINT REFERENCES users(id)
);
CREATE TABLE notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL,
  title TEXT,
  body TEXT,
  data JSONB,
  sent_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ
);
CREATE TABLE circles (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('friends','centre')),
  owner_id BIGINT NOT NULL REFERENCES users(id),
  organisation TEXT,
  verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE circle_members (
  circle_id BIGINT NOT NULL REFERENCES circles(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member','organiser')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  left_at TIMESTAMPTZ,
  vouched_by BIGINT REFERENCES users(id),
  PRIMARY KEY (circle_id, user_id)
);
CREATE TABLE circle_invites (
  id BIGSERIAL PRIMARY KEY,
  circle_id BIGINT NOT NULL REFERENCES circles(id),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  max_uses INT NOT NULL DEFAULT 50,
  uses INT NOT NULL DEFAULT 0
);
CREATE TABLE posts (
  id BIGSERIAL PRIMARY KEY,
  circle_id BIGINT NOT NULL REFERENCES circles(id),
  author_id BIGINT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('voice','photo','text','checkin','event')),
  media_key TEXT,
  text TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  hidden_at TIMESTAMPTZ
);
CREATE TABLE reactions (
  post_id BIGINT NOT NULL REFERENCES posts(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  emoji TEXT NOT NULL,
  PRIMARY KEY (post_id, user_id)
);
CREATE TABLE reports (
  id BIGSERIAL PRIMARY KEY,
  post_id BIGINT NOT NULL REFERENCES posts(id),
  reporter_id BIGINT NOT NULL REFERENCES users(id),
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  handled_at TIMESTAMPTZ
);
CREATE TABLE blocks (
  blocker_id BIGINT NOT NULL REFERENCES users(id),
  blocked_id BIGINT NOT NULL REFERENCES users(id),
  PRIMARY KEY (blocker_id, blocked_id)
);
CREATE TABLE game_plays (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  game_id TEXT NOT NULL,
  day DATE NOT NULL,
  score INT NOT NULL DEFAULT 0
);
CREATE TABLE media (
  key TEXT PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES users(id),
  mime TEXT NOT NULL,
  bytes BYTEA,
  size INT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ
);
CREATE TABLE voice_cache (
  key TEXT PRIMARY KEY,
  voice_id TEXT NOT NULL,
  mime TEXT NOT NULL,
  bytes BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE complaints (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES orders(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  provider_ref TEXT,
  state TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE audit_log (
  id BIGSERIAL PRIMARY KEY,
  actor_id BIGINT,
  action TEXT NOT NULL,
  target TEXT,
  detail JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  prev_hash TEXT,
  hash TEXT NOT NULL
);
CREATE TABLE rate_limits (
  key TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  count INT NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window_start)
);
