-- SosoNet SonicPesa payments: canonical first-install migration.
-- Apply only to an isolated development database after review.
-- Existing authentication, users, sessions, catalog and Reels schemas are untouched.
-- Payment ownership maps the existing stable application user ID to a payment UUID;
-- verified contact details are eligibility checks, never account ownership keys.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE payment_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_type TEXT NOT NULL CHECK (product_type IN ('subscription', 'movie')),
  product_key TEXT NOT NULL CHECK (char_length(product_key) BETWEEN 1 AND 160),
  display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 160),
  price_tzs BIGINT NOT NULL CHECK (price_tzs > 0),
  duration_days INTEGER,
  benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
  access_permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT payment_products_type_key_unique UNIQUE (product_type, product_key),
  CONSTRAINT payment_products_duration_by_type CHECK (
    (product_type = 'subscription' AND duration_days IS NOT NULL AND duration_days > 0)
    OR (product_type = 'movie' AND duration_days IS NULL)
  )
);

-- No FK to public.users: payment ownership and the immutable payment ledger
-- remain independent of account-row deletion. auth_user_id is the stable SosoNet
-- application user ID; payment_user_id is an internal immutable owner UUID.
-- Email/phone changes or account deletion cannot reassign historical payments.
CREATE TABLE payment_user_identities (
  auth_user_id TEXT PRIMARY KEY CHECK (char_length(auth_user_id) BETWEEN 1 AND 160),
  payment_user_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT NOT NULL UNIQUE CHECK (char_length(reference) BETWEEN 1 AND 100),
  user_id UUID NOT NULL,
  product_id UUID NOT NULL REFERENCES payment_products(id) ON DELETE RESTRICT,
  product_type TEXT NOT NULL CHECK (product_type IN ('subscription', 'movie')),
  product_key TEXT NOT NULL CHECK (char_length(product_key) BETWEEN 1 AND 160),
  amount_tzs BIGINT NOT NULL CHECK (amount_tzs > 0),
  currency TEXT NOT NULL DEFAULT 'TZS' CHECK (currency = 'TZS'),
  phone_e164 TEXT NOT NULL CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  duration_days INTEGER,
  benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
  access_permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  provider TEXT NOT NULL DEFAULT 'sonicpesa' CHECK (provider = 'sonicpesa'),
  provider_payment_id TEXT,
  provider_status TEXT NOT NULL DEFAULT 'created'
    CHECK (provider_status IN ('created', 'sent', 'pending', 'succeeded', 'failed', 'expired')),
  state TEXT NOT NULL DEFAULT 'pending'
    CHECK (state IN ('pending', 'paid', 'failed', 'expired')),
  failure_detail TEXT,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT payment_transactions_snapshot_duration CHECK (
    (product_type = 'subscription' AND duration_days IS NOT NULL AND duration_days > 0)
    OR (product_type = 'movie' AND duration_days IS NULL)
  )
);

CREATE TABLE user_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  product_id UUID NOT NULL REFERENCES payment_products(id) ON DELETE RESTRICT,
  payment_transaction_id UUID NOT NULL UNIQUE REFERENCES payment_transactions(id) ON DELETE RESTRICT,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
  access_permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT user_subscriptions_valid_period CHECK (ends_at > starts_at)
);

CREATE TABLE user_movie_purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  movie_key TEXT NOT NULL CHECK (char_length(movie_key) BETWEEN 1 AND 160),
  product_id UUID NOT NULL REFERENCES payment_products(id) ON DELETE RESTRICT,
  payment_transaction_id UUID NOT NULL UNIQUE REFERENCES payment_transactions(id) ON DELETE RESTRICT,
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT user_movie_purchases_owner_movie_unique UNIQUE (user_id, movie_key)
);

CREATE TABLE sonicpesa_webhook_events (
  event_id TEXT PRIMARY KEY CHECK (char_length(event_id) BETWEEN 1 AND 200),
  event_type TEXT NOT NULL,
  payment_reference TEXT NOT NULL,
  payload_sha256 TEXT NOT NULL CHECK (payload_sha256 ~ '^[a-f0-9]{64}$'),
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ
);

-- Prevent concurrent duplicate charges and enforce one successful movie charge.
CREATE UNIQUE INDEX payment_transactions_one_movie_charge
  ON payment_transactions (user_id, product_key)
  WHERE product_type = 'movie' AND state IN ('pending', 'paid');
CREATE UNIQUE INDEX payment_transactions_one_pending_subscription
  ON payment_transactions (user_id, product_id)
  WHERE product_type = 'subscription' AND state = 'pending';
CREATE UNIQUE INDEX payment_transactions_provider_payment_id_unique
  ON payment_transactions (provider_payment_id)
  WHERE provider_payment_id IS NOT NULL;
CREATE INDEX payment_transactions_user_created
  ON payment_transactions (user_id, created_at DESC);
CREATE INDEX payment_transactions_state_created
  ON payment_transactions (state, created_at DESC);
CREATE INDEX user_subscriptions_user_status_end
  ON user_subscriptions (user_id, status, ends_at DESC);
CREATE INDEX user_movie_purchases_user_purchased
  ON user_movie_purchases (user_id, purchased_at DESC);
CREATE INDEX sonicpesa_events_reference_received
  ON sonicpesa_webhook_events (payment_reference, received_at DESC);

-- SECURITY INVOKER: caller must be the trusted server-side service_role.
-- Payment state transition and entitlement insert share one PostgreSQL transaction.
CREATE FUNCTION sosonet_grant_paid_entitlement(
  p_reference TEXT,
  p_provider_payment_id TEXT,
  p_amount_tzs BIGINT,
  p_currency TEXT,
  p_phone_e164 TEXT
) RETURNS TEXT
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  tx payment_transactions%ROWTYPE;
  granted_at TIMESTAMPTZ := now();
BEGIN
  SELECT * INTO tx
  FROM payment_transactions
  WHERE reference = p_reference
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'PAYMENT_REFERENCE_NOT_FOUND'; END IF;
  IF p_amount_tzs IS DISTINCT FROM tx.amount_tzs THEN RAISE EXCEPTION 'PAYMENT_AMOUNT_MISMATCH'; END IF;
  IF p_currency IS DISTINCT FROM 'TZS' OR tx.currency IS DISTINCT FROM p_currency
    THEN RAISE EXCEPTION 'PAYMENT_CURRENCY_MISMATCH'; END IF;
  IF p_phone_e164 IS DISTINCT FROM tx.phone_e164 THEN RAISE EXCEPTION 'PAYMENT_PHONE_MISMATCH'; END IF;
  IF p_provider_payment_id IS NOT NULL AND char_length(p_provider_payment_id) > 200
    THEN RAISE EXCEPTION 'PAYMENT_PROVIDER_ID_INVALID'; END IF;

  IF tx.state = 'paid' THEN
    IF p_provider_payment_id IS NOT NULL
      AND tx.provider_payment_id IS DISTINCT FROM p_provider_payment_id
      THEN RAISE EXCEPTION 'PAYMENT_PROVIDER_ID_CONFLICT'; END IF;
    RETURN 'already_paid';
  END IF;
  IF tx.state <> 'pending' THEN RAISE EXCEPTION 'PAYMENT_NOT_PENDING'; END IF;
  IF tx.product_type = 'subscription' AND (tx.duration_days IS NULL OR tx.duration_days <= 0)
    THEN RAISE EXCEPTION 'SUBSCRIPTION_DURATION_INVALID'; END IF;

  UPDATE payment_transactions
  SET provider_payment_id = COALESCE(p_provider_payment_id, provider_payment_id),
      provider_status = 'succeeded',
      state = 'paid',
      paid_at = granted_at,
      updated_at = granted_at
  WHERE id = tx.id;

  IF tx.product_type = 'subscription' THEN
    INSERT INTO user_subscriptions (
      user_id, product_id, payment_transaction_id, starts_at, ends_at,
      benefits, access_permissions
    ) VALUES (
      tx.user_id, tx.product_id, tx.id, granted_at,
      granted_at + make_interval(days => tx.duration_days),
      tx.benefits, tx.access_permissions
    )
    ON CONFLICT (payment_transaction_id) DO NOTHING;
  ELSE
    INSERT INTO user_movie_purchases (
      user_id, movie_key, product_id, payment_transaction_id, purchased_at
    ) VALUES (
      tx.user_id, tx.product_key, tx.product_id, tx.id, granted_at
    )
    ON CONFLICT (user_id, movie_key) DO NOTHING;
  END IF;

  RETURN 'granted';
END;
$$;

-- All six tables are server-only. No anon/authenticated Data API privileges.
ALTER TABLE payment_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_user_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_movie_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE sonicpesa_webhook_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE payment_products, payment_user_identities, payment_transactions,
  user_subscriptions, user_movie_purchases, sonicpesa_webhook_events
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE payment_products, payment_user_identities,
  payment_transactions, user_subscriptions, user_movie_purchases, sonicpesa_webhook_events
  TO service_role;

REVOKE ALL ON FUNCTION sosonet_grant_paid_entitlement(TEXT, TEXT, BIGINT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION sosonet_grant_paid_entitlement(TEXT, TEXT, BIGINT, TEXT, TEXT)
  TO service_role;

COMMENT ON TABLE payment_user_identities IS
  'Maps stable SosoNet application user IDs to immutable payment owner UUIDs; no email or phone identity is used as an ownership key.';
COMMENT ON FUNCTION sosonet_grant_paid_entitlement(TEXT, TEXT, BIGINT, TEXT, TEXT) IS
  'Atomically marks a verified SonicPesa transaction paid and grants exactly one subscription or movie entitlement using immutable checkout snapshots.';
