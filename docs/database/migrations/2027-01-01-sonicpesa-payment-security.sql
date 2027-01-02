-- Apply after 2027-01-01-sonicpesa-payments.sql.
-- The app accesses these tables only from server routes with the Supabase service-role key.
-- No anon/authenticated policies are intentionally created: browser access is denied.
ALTER TABLE payment_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_movie_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE sonicpesa_webhook_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE payment_products, payment_transactions, user_subscriptions,
  user_movie_purchases, sonicpesa_webhook_events FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE payment_products TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE payment_transactions TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE user_subscriptions TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE user_movie_purchases TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE sonicpesa_webhook_events TO service_role;

CREATE INDEX IF NOT EXISTS idx_payment_products_active_type
  ON payment_products(product_type, active, price_tzs);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_reference_state
  ON payment_transactions(reference, state);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_provider_id
  ON payment_transactions(provider_payment_id) WHERE provider_payment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_sonicpesa_events_reference
  ON sonicpesa_webhook_events(payment_reference, received_at DESC);

REVOKE ALL ON FUNCTION sosonet_grant_paid_entitlement(TEXT, TEXT, BIGINT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION sosonet_grant_paid_entitlement(TEXT, TEXT, BIGINT, TEXT, TEXT) TO service_role;
