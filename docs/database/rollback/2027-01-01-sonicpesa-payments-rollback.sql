-- SosoNet SonicPesa schema rollback (PREPARED ONLY; NOT EXECUTED).
-- Scope: payment-only objects created by docs/database/migrations/2027-01-01-sonicpesa-payments.sql.
-- Safety: aborts if ANY payment table contains rows. Does not drop pgcrypto or touch
-- existing SosoNet auth, catalog, Reels, user, session, or library tables.
-- Run only after disabling payment checkout/webhook traffic and reviewing dependencies.

DO $$
DECLARE
  v_table TEXT;
  v_rows BIGINT;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'payment_products',
    'payment_transactions',
    'user_subscriptions',
    'user_movie_purchases',
    'payment_user_identities',
    'sonicpesa_webhook_events'
  ] LOOP
    IF to_regclass(format('public.%I', v_table)) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I', v_table) INTO v_rows;
      IF v_rows > 0 THEN
        RAISE EXCEPTION
          'ROLLBACK_ABORTED: public.% has % rows. Export/reconcile payment records; do not drop customer data.',
          v_table, v_rows;
      END IF;
    END IF;
  END LOOP;
END
$$;

-- No CASCADE: PostgreSQL will refuse to drop an object with unexpected dependents.
DROP FUNCTION IF EXISTS public.sosonet_grant_paid_entitlement(TEXT, TEXT, BIGINT, TEXT, TEXT);

DROP TABLE IF EXISTS
  public.sonicpesa_webhook_events,
  public.payment_user_identities,
  public.user_movie_purchases,
  public.user_subscriptions,
  public.payment_transactions,
  public.payment_products;

-- Intentionally retain pgcrypto: it may be used by unrelated project objects.
