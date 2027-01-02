-- Payment concurrency and immutable checkout snapshot safeguards.
-- Apply after the initial SonicPesa payment migration and its security migration.

-- Prevent simultaneous duplicate movie/subscription checkouts from charging twice.
CREATE UNIQUE INDEX IF NOT EXISTS idx_sosonet_one_pending_movie_per_user
  ON payment_transactions(user_id, product_key)
  WHERE product_type = 'movie' AND state = 'pending';

CREATE UNIQUE INDEX IF NOT EXISTS idx_sosonet_one_pending_subscription_per_product
  ON payment_transactions(user_id, product_id)
  WHERE product_type = 'subscription' AND state = 'pending';

-- The amount and product mapping are snapshotted on payment_transactions at checkout.
-- Admin price changes/deactivation after a customer has started paying must not
-- invalidate a correctly paid in-flight transaction.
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
  IF p_amount_tzs <> tx.amount_tzs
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
