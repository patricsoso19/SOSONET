-- Runs only against the disposable PostgreSQL service created by GitHub Actions.
-- Never point this script at sosonet-production.

SET ROLE service_role;

DO $payment_test$
DECLARE
  v_user UUID := gen_random_uuid();
  v_second_user UUID := gen_random_uuid();
  v_subscription_product UUID;
  v_movie_product UUID;
  v_movie_two_product UUID;
  v_subscription_tx UUID;
  v_movie_tx UUID;
  v_mismatch_tx UUID;
  v_collision_tx UUID;
  v_result TEXT;
  v_count INTEGER;
  v_duration_seconds NUMERIC;
  v_snapshot_benefits JSONB;
  v_snapshot_permissions JSONB;
  v_state TEXT;
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.users'::regclass) THEN
    RAISE EXCEPTION 'RLS_NOT_ENABLED_USERS';
  END IF;
  IF has_table_privilege('anon', 'public.users', 'SELECT')
    OR has_table_privilege('authenticated', 'public.users', 'SELECT') THEN
    RAISE EXCEPTION 'UNTRUSTED_ROLE_HAS_USER_READ_ACCESS';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.users', 'SELECT')
    OR NOT has_table_privilege('service_role', 'public.users', 'INSERT') THEN
    RAISE EXCEPTION 'SERVICE_ROLE_USER_PRIVILEGES_MISSING';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.payment_products'::regclass) THEN
    RAISE EXCEPTION 'RLS_NOT_ENABLED_PAYMENT_PRODUCTS';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.payment_transactions'::regclass) THEN
    RAISE EXCEPTION 'RLS_NOT_ENABLED_PAYMENT_TRANSACTIONS';
  END IF;
  IF has_table_privilege('anon', 'public.payment_transactions', 'SELECT')
    OR has_table_privilege('authenticated', 'public.payment_transactions', 'SELECT') THEN
    RAISE EXCEPTION 'UNTRUSTED_ROLE_HAS_PAYMENT_READ_ACCESS';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.payment_transactions', 'SELECT')
    OR NOT has_table_privilege('service_role', 'public.payment_transactions', 'INSERT') THEN
    RAISE EXCEPTION 'SERVICE_ROLE_PAYMENT_PRIVILEGES_MISSING';
  END IF;
  IF has_function_privilege('anon', 'public.sosonet_grant_paid_entitlement(text,text,bigint,text,text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.sosonet_grant_paid_entitlement(text,text,bigint,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'UNTRUSTED_ROLE_CAN_GRANT_ENTITLEMENT';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.sosonet_grant_paid_entitlement(text,text,bigint,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'SERVICE_ROLE_CANNOT_GRANT_ENTITLEMENT';
  END IF;
  IF (SELECT prosecdef FROM pg_proc WHERE oid = 'public.sosonet_grant_paid_entitlement(text,text,bigint,text,text)'::regprocedure) THEN
    RAISE EXCEPTION 'ENTITLEMENT_FUNCTION_MUST_NOT_BE_SECURITY_DEFINER';
  END IF;

  INSERT INTO public.payment_products (
    product_type, product_key, display_name, price_tzs, duration_days,
    benefits, access_permissions, active
  ) VALUES (
    'subscription', 'ci-monthly', 'CI Monthly', 12000, 30,
    '["snapshot-benefit"]'::jsonb, '{"snapshot_access":true}'::jsonb, true
  ) RETURNING id INTO v_subscription_product;

  INSERT INTO public.payment_transactions (
    reference, user_id, product_id, product_type, product_key,
    amount_tzs, currency, phone_e164, duration_days, benefits,
    access_permissions, provider_status, state
  ) VALUES (
    'CI-SUB-001', v_user, v_subscription_product, 'subscription', 'ci-monthly',
    12000, 'TZS', '+255712345678', 30, '["snapshot-benefit"]'::jsonb,
    '{"snapshot_access":true}'::jsonb, 'pending', 'pending'
  ) RETURNING id INTO v_subscription_tx;

  -- Mutating the live product after checkout must not change the immutable transaction snapshot.
  UPDATE public.payment_products
  SET duration_days = 90,
      benefits = '["changed-product-benefit"]'::jsonb,
      access_permissions = '{"changed_product_access":true}'::jsonb
  WHERE id = v_subscription_product;

  v_result := public.sosonet_grant_paid_entitlement(
    'CI-SUB-001', 'provider-payment-sub-001', 12000, 'TZS', '+255712345678'
  );
  IF v_result <> 'granted' THEN RAISE EXCEPTION 'SUBSCRIPTION_NOT_GRANTED: %', v_result; END IF;

  SELECT count(*) INTO v_count
  FROM public.user_subscriptions
  WHERE payment_transaction_id = v_subscription_tx;
  IF v_count <> 1 THEN RAISE EXCEPTION 'SUBSCRIPTION_ENTITLEMENT_COUNT_INVALID: %', v_count; END IF;

  SELECT EXTRACT(EPOCH FROM (ends_at - starts_at)), benefits, access_permissions
  INTO v_duration_seconds, v_snapshot_benefits, v_snapshot_permissions
  FROM public.user_subscriptions
  WHERE payment_transaction_id = v_subscription_tx;

  IF round(v_duration_seconds) <> 30 * 24 * 60 * 60 THEN
    RAISE EXCEPTION 'SUBSCRIPTION_DID_NOT_USE_CHECKOUT_DURATION_SNAPSHOT';
  END IF;
  IF v_snapshot_benefits IS DISTINCT FROM '["snapshot-benefit"]'::jsonb
    OR v_snapshot_permissions IS DISTINCT FROM '{"snapshot_access":true}'::jsonb THEN
    RAISE EXCEPTION 'SUBSCRIPTION_DID_NOT_USE_CHECKOUT_ACCESS_SNAPSHOT';
  END IF;

  v_result := public.sosonet_grant_paid_entitlement(
    'CI-SUB-001', 'provider-payment-sub-001', 12000, 'TZS', '+255712345678'
  );
  IF v_result <> 'already_paid' THEN RAISE EXCEPTION 'SUBSCRIPTION_REPLAY_NOT_IDEMPOTENT: %', v_result; END IF;
  SELECT count(*) INTO v_count
  FROM public.user_subscriptions
  WHERE payment_transaction_id = v_subscription_tx;
  IF v_count <> 1 THEN RAISE EXCEPTION 'SUBSCRIPTION_REPLAY_CREATED_DUPLICATE_ENTITLEMENT'; END IF;

  INSERT INTO public.payment_products (
    product_type, product_key, display_name, price_tzs, duration_days,
    benefits, access_permissions, active
  ) VALUES (
    'movie', 'ci-movie-001', 'CI Movie', 2500, NULL,
    '[]'::jsonb, '{"movie_key":"ci-movie-001"}'::jsonb, true
  ) RETURNING id INTO v_movie_product;

  INSERT INTO public.payment_transactions (
    reference, user_id, product_id, product_type, product_key,
    amount_tzs, currency, phone_e164, duration_days, benefits,
    access_permissions, provider_status, state
  ) VALUES (
    'CI-MOVIE-001', v_user, v_movie_product, 'movie', 'ci-movie-001',
    2500, 'TZS', '+255712345678', NULL, '[]'::jsonb,
    '{"movie_key":"ci-movie-001"}'::jsonb, 'pending', 'pending'
  ) RETURNING id INTO v_movie_tx;

  v_result := public.sosonet_grant_paid_entitlement(
    'CI-MOVIE-001', 'provider-payment-movie-001', 2500, 'TZS', '+255712345678'
  );
  IF v_result <> 'granted' THEN RAISE EXCEPTION 'MOVIE_PURCHASE_NOT_GRANTED: %', v_result; END IF;

  SELECT count(*) INTO v_count
  FROM public.user_movie_purchases
  WHERE payment_transaction_id = v_movie_tx AND user_id = v_user AND movie_key = 'ci-movie-001';
  IF v_count <> 1 THEN RAISE EXCEPTION 'MOVIE_ENTITLEMENT_COUNT_INVALID: %', v_count; END IF;

  v_result := public.sosonet_grant_paid_entitlement(
    'CI-MOVIE-001', 'provider-payment-movie-001', 2500, 'TZS', '+255712345678'
  );
  IF v_result <> 'already_paid' THEN RAISE EXCEPTION 'MOVIE_REPLAY_NOT_IDEMPOTENT: %', v_result; END IF;
  SELECT count(*) INTO v_count
  FROM public.user_movie_purchases
  WHERE payment_transaction_id = v_movie_tx;
  IF v_count <> 1 THEN RAISE EXCEPTION 'MOVIE_REPLAY_CREATED_DUPLICATE_ENTITLEMENT'; END IF;

  -- A second pending charge for the same owner and movie is rejected by the partial unique index.
  BEGIN
    INSERT INTO public.payment_transactions (
      reference, user_id, product_id, product_type, product_key,
      amount_tzs, currency, phone_e164, duration_days, provider_status, state
    ) VALUES (
      'CI-MOVIE-DUPLICATE', v_user, v_movie_product, 'movie', 'ci-movie-001',
      2500, 'TZS', '+255712345678', NULL, 'pending', 'pending'
    );
    RAISE EXCEPTION 'DUPLICATE_PENDING_MOVIE_CHARGE_WAS_ACCEPTED';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  INSERT INTO public.payment_products (
    product_type, product_key, display_name, price_tzs, duration_days, active
  ) VALUES (
    'movie', 'ci-movie-002', 'CI Movie 2', 2500, NULL, true
  ) RETURNING id INTO v_movie_two_product;

  INSERT INTO public.payment_transactions (
    reference, user_id, product_id, product_type, product_key,
    amount_tzs, currency, phone_e164, duration_days, provider_status, state
  ) VALUES (
    'CI-MISMATCH-001', v_second_user, v_movie_two_product, 'movie', 'ci-movie-002',
    2500, 'TZS', '+255754111222', NULL, 'pending', 'pending'
  ) RETURNING id INTO v_mismatch_tx;

  BEGIN
    PERFORM public.sosonet_grant_paid_entitlement(
      'CI-MISMATCH-001', 'provider-payment-mismatch', 2501, 'TZS', '+255754111222'
    );
    RAISE EXCEPTION 'AMOUNT_MISMATCH_WAS_ACCEPTED';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'PAYMENT_AMOUNT_MISMATCH' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.sosonet_grant_paid_entitlement(
      'CI-MISMATCH-001', 'provider-payment-mismatch', 2500, 'USD', '+255754111222'
    );
    RAISE EXCEPTION 'CURRENCY_MISMATCH_WAS_ACCEPTED';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'PAYMENT_CURRENCY_MISMATCH' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.sosonet_grant_paid_entitlement(
      'CI-MISMATCH-001', 'provider-payment-mismatch', 2500, 'TZS', '+255700000000'
    );
    RAISE EXCEPTION 'PHONE_MISMATCH_WAS_ACCEPTED';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'PAYMENT_PHONE_MISMATCH' THEN RAISE; END IF;
  END;

  SELECT state INTO v_state FROM public.payment_transactions WHERE id = v_mismatch_tx;
  IF v_state <> 'pending' THEN RAISE EXCEPTION 'MISMATCH_CHANGED_PAYMENT_STATE: %', v_state; END IF;
  SELECT count(*) INTO v_count FROM public.user_movie_purchases WHERE payment_transaction_id = v_mismatch_tx;
  IF v_count <> 0 THEN RAISE EXCEPTION 'MISMATCH_GRANTED_MOVIE_ACCESS'; END IF;

  -- Provider payment IDs are globally unique across transactions.
  INSERT INTO public.payment_transactions (
    reference, user_id, product_id, product_type, product_key,
    amount_tzs, currency, phone_e164, duration_days, provider_status, state
  ) VALUES (
    'CI-COLLISION-001', v_second_user, v_movie_two_product, 'movie', 'ci-movie-003',
    2500, 'TZS', '+255754111222', NULL, 'pending', 'pending'
  ) RETURNING id INTO v_collision_tx;

  BEGIN
    PERFORM public.sosonet_grant_paid_entitlement(
      'CI-COLLISION-001', 'provider-payment-sub-001', 2500, 'TZS', '+255754111222'
    );
    RAISE EXCEPTION 'DUPLICATE_PROVIDER_PAYMENT_ID_WAS_ACCEPTED';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  SELECT state INTO v_state FROM public.payment_transactions WHERE id = v_collision_tx;
  IF v_state <> 'pending' THEN RAISE EXCEPTION 'PROVIDER_ID_COLLISION_CHANGED_STATE: %', v_state; END IF;
END;
$payment_test$;

RESET ROLE;
