-- Stable payment ownership without migrating existing JSON-based auth.
-- Only hashes of verified email/phone values are stored; raw PII is not stored here.
CREATE TABLE IF NOT EXISTS payment_user_identities (
  identity_hash TEXT PRIMARY KEY CHECK (identity_hash ~ '^[a-f0-9]{64}$'),
  payment_user_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_payment_user_identities_owner
  ON payment_user_identities(payment_user_id);

ALTER TABLE payment_user_identities ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE payment_user_identities FROM anon, authenticated;
GRANT SELECT, INSERT ON TABLE payment_user_identities TO service_role;
