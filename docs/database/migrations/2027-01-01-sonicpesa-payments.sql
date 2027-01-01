-- SosoNet payments: PostgreSQL/Supabase migration.
-- Apply only after provisioning a durable PostgreSQL database.
-- User IDs intentionally remain TEXT because the current auth store is JSON-backed;
-- do not migrate or rewrite authentication as part of this payment migration.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS payment_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_type TEXT NOT NULL CHECK (product_type IN ('subscription','movie')),
  product_key TEXT NOT NULL,
  display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 160),
  price_tzs BIGINT NOT NULL CHECK (price_tzs > 0),
  duration_days INTEGER CHECK (duration_days IS NULL OR duration_days > 0),
  benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
  access_permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(product_type, product_key),
  CHECK ((product_type = 'subscription' AND duration_days IS NOT NULL)
      OR (product_type = 'movie' AND duration_days IS NULL))
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT NOT NULL UNIQUE CHECK (char_length(reference) BETWEEN 1 AND 100),
  user_id TEXT NOT NULL,
  product_id UUID NOT NULL REFERENCES payment_products(id),
  product_type TEXT NOT NULL CHECK (product_type IN ('subscription','movie')),
  product_key TEXT NOT NULL,
  amount_tzs BIGINT NOT NULL CHECK (amount_tzs > 0),
  currency TEXT NOT NULL DEFAULT 'TZS' CHECK (currency = 'TZS'),
  phone_e164 TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'sonicpesa',
  provider_payment_id TEXT,
  provider_status TEXT NOT NULL DEFAULT 'created'
    CHECK (provider_status IN ('created','sent','pending','succeeded','failed','expired')),
  state TEXT NOT NULL DEFAULT 'pending'
    CHECK (state IN ('pending','paid','failed','expired')),
  failure_detail TEXT,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_user
  ON payment_transactions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_state
  ON payment_transactions(state, created_at DESC);

CREATE TABLE IF NOT EXISTS user_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  product_id UUID NOT NULL REFERENCES payment_products(id),
  payment_transaction_id UUID NOT NULL UNIQUE REFERENCES payment_transactions(id),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','expired','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS idx_user_subscriptions_user
  ON user_subscriptions(user_id, status, ends_at DESC);

CREATE TABLE IF NOT EXISTS user_movie_purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  movie_key TEXT NOT NULL,
  product_id UUID NOT NULL REFERENCES payment_products(id),
  payment_transaction_id UUID NOT NULL UNIQUE REFERENCES payment_transactions(id),
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, movie_key)
);
CREATE INDEX IF NOT EXISTS idx_user_movie_purchases_user
  ON user_movie_purchases(user_id, purchased_at DESC);

CREATE TABLE IF NOT EXISTS sonicpesa_webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  payment_reference TEXT NOT NULL,
  payload_sha256 TEXT NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

-- Atomic, idempotent entitlement grant. Call only after the backend has verified
-- the signed SonicPesa event AND independently confirmed the payment with show().
CREATE OR REPLACE FUNCTION sosonet_grant_paid_entitlement(
  p_reference TEXT,
  p_provider_payment_id TEXT,
  p_amount_tzs BIGINT,
  p_currency TEXT,
  p_phone_e164 TEXT
) RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  tx payment_transactions%ROWTYPE;
  prod payment_products%ROWTYPE;
BEGIN
  SELECT * INTO tx
    FROM payment_transactions
    WHERE reference = p_reference
    FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'PAYMENT_REFERENCE_NOT_FOUND'; END IF;

  SELECT * INTO prod
    FROM payment_products
    WHERE id = tx.product_id
    FOR SHARE;

  IF NOT FOUND OR NOT prod.active THEN RAISE EXCEPTION 'PRODUCT_NOT_ACTIVE'; END IF;
  IF p_amount_tzs <> tx.amount_tzs OR p_amount_tzs <> prod.price_tzs
    THEN RAISE EXCEPTION 'PAYMENT_AMOUNT_MISMATCH'; END IF;
  IF p_currency <> 'TZS' OR tx.currency <> p_currency
    THEN RAISE EXCEPTION 'PAYMENT_CURRENCY_MISMATCH'; END IF;
  IF p_phone_e164 <> tx.phone_e164
    THEN RAISE EXCEPTION 'PAYMENT_PHONE_MISMATCH'; END IF;

  IF tx.state = 'paid' THEN RETURN 'already_paid'; END IF;
  IF tx.state <> 'pending' THEN RAISE EXCEPTION 'PAYMENT_NOT_PENDING'; END IF;

  UPDATE payment_transactions
    SET provider_payment_id = COALESCE(p_provider_payment_id, provider_payment_id),
        provider_status = 'succeeded',
        state = 'paid',
        paid_at = NOW(),
        updated_at = NOW()
    WHERE id = tx.id;

  IF tx.product_type = 'subscription' THEN
    INSERT INTO user_subscriptions(
      user_id, product_id, payment_transaction_id, starts_at, ends_at
    ) VALUES (
      tx.user_id, prod.id, tx.id, NOW(), NOW() + make_interval(days => prod.duration_days)
    )
    ON CONFLICT (payment_transaction_id) DO NOTHING;
  ELSE
    INSERT INTO user_movie_purchases(
      user_id, movie_key, product_id, payment_transaction_id
    ) VALUES (
      tx.user_id, tx.product_key, prod.id, tx.id
    )
    ON CONFLICT (user_id, movie_key) DO NOTHING;
  END IF;

  RETURN 'granted';
END;
$$;
