-- Snapshot subscription terms at checkout so admin edits cannot alter an in-flight purchase.
-- Keep a paid movie transaction unique as well as a pending one, closing the race
-- between the final ownership check and the atomic entitlement grant.
DROP INDEX IF EXISTS idx_sosonet_one_pending_movie_per_user;
CREATE UNIQUE INDEX IF NOT EXISTS idx_sosonet_one_movie_charge_per_user
  ON payment_transactions(user_id, product_key)
  WHERE product_type = 'movie' AND state IN ('pending', 'paid');
ALTER TABLE payment_transactions
  ADD COLUMN IF NOT EXISTS duration_days INTEGER,
  ADD COLUMN IF NOT EXISTS benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS access_permissions JSONB NOT NULL DEFAULT '{}'::jsonb;

UPDATE payment_transactions tx
SET duration_days = p.duration_days,
    benefits = p.benefits,
    access_permissions = p.access_permissions
FROM payment_products p
WHERE tx.product_id = p.id
  AND tx.duration_days IS NULL;

ALTER TABLE user_subscriptions
  ADD COLUMN IF NOT EXISTS benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS access_permissions JSONB NOT NULL DEFAULT '{}'::jsonb;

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

  IF NOT FOUND THEN RAISE EXCEPTION 'PAYMENT_PRODUCT_NOT_FOUND'; END IF;
  IF p_amount_tzs <> tx.amount_tzs THEN RAISE EXCEPTION 'PAYMENT_AMOUNT_MISMATCH'; END IF;
  IF p_currency <> 'TZS' OR tx.currency <> p_currency THEN RAISE EXCEPTION 'PAYMENT_CURRENCY_MISMATCH'; END IF;
  IF p_phone_e164 <> tx.phone_e164 THEN RAISE EXCEPTION 'PAYMENT_PHONE_MISMATCH'; END IF;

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
    IF tx.duration_days IS NULL OR tx.duration_days <= 0 THEN
      RAISE EXCEPTION 'SUBSCRIPTION_DURATION_NOT_SNAPSHOTTED';
    END IF;
    INSERT INTO user_subscriptions(
      user_id, product_id, payment_transaction_id, starts_at, ends_at, benefits, access_permissions
    ) VALUES (
      tx.user_id, prod.id, tx.id, NOW(), NOW() + make_interval(days => tx.duration_days),
      tx.benefits, tx.access_permissions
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
