# SonicPesa database migration safety manifest

Status: REVIEW ONLY. Nothing in this directory has been applied to sosonet-production.
Target project: sosonet-production (`czoceteasfvjmhxtclzh`).
Reviewed branch: `feature/sonicpesa-payments-20270101`.

## Production compatibility findings

The connected database currently has 17 public tables. The payment migration does not ALTER or reference an existing public table; all payment tables use new names. Existing `public.users.id` is UUID and existing session/user references are UUID. The payment implementation deliberately uses a separate pseudonymous payment owner ID in `payment_user_identities`; it does not migrate users or sessions. This preserves existing auth tables but means payment ownership is not protected by a foreign key to `public.users`; application identity resolution must remain correct and verified.

All 17 current public tables have RLS enabled. The live database currently reports zero public RLS policies, zero public triggers, and zero public functions. Do not interpret this as a proof of application-level auth; service-role server access bypasses RLS. Do not change existing grants or policies as part of payment rollout.

## Files reviewed

Five SQL files exist in `docs/database/migrations`:

1. `2027-01-01-sonicpesa-payments.sql` — creates six payment tables, indexes, entitlement function, RLS, grants and service-role policies.
2. `2027-01-01-sonicpesa-payment-identity.sql` — repeats creation/security for `payment_user_identities`; declares `payment_user_id UUID`, while the main migration declares it TEXT.
3. `2027-01-01-sonicpesa-payment-security.sql` — repeats RLS/grants and adds indexes; does not create policies.
4. `2027-01-01-sonicpesa-payment-atomicity.sql` — adds partial unique indexes and replaces the entitlement function, but uses `prod.duration_days` instead of immutable transaction snapshots.
5. `2027-01-01-sonicpesa-product-snapshots.sql` — drops one index, creates another, adds snapshot columns, backfills existing transaction rows from current product data, adds subscription benefits, and replaces the entitlement function to use snapshots.

## Critical migration-order conflicts

- These five files are NOT a safe blind sequential migration set.
- The identity migration's UUID type differs from the main migration's TEXT type. `CREATE TABLE IF NOT EXISTS` does not reconcile the type; result depends on which file runs first.
- The atomicity migration overwrites the entitlement function with a version that calculates subscription duration from the current product row, not the transaction snapshot. Running it after product-snapshots silently regresses the snapshot guarantee.
- The product-snapshots migration contains a `DROP INDEX` and an `UPDATE payment_transactions` backfill. The UPDATE is data-changing and not automatically reversible; it copies duration/benefit/access values from the current product row into transactions with NULL duration.
- The security migration duplicates some RLS/grant work already in the main migration. The main migration creates service_role policies; security migration intentionally creates no policies. Service role normally bypasses RLS, so those policies are not needed for its access.
- The main migration has `DROP POLICY IF EXISTS` for six specifically named policies. On the current database the payment tables do not exist, so there are no existing payment policies to remove; nevertheless, these are DROP operations and should be removed from a clean first-install script where possible.

## Canonical first-install migration (prepared; not executed)

A consolidated draft now exists at `docs/database/migrations/2027-01-01-sonicpesa-payments-canonical.sql`. It is the only candidate migration for a future first install; do not apply the five legacy files sequentially. The draft uses one consistent UUID payment-owner ID, immutable checkout snapshots, separate subscription and movie entitlements, a unique provider transaction ID index, one atomic entitlement function, and server-only grants with RLS enabled. It avoids `DROP`, `UPDATE` backfills, and changes to existing application tables. The original five files remain as historical review material and are not a deployment sequence.

The application identity resolver was also changed to map the stable SosoNet auth user ID to one payment owner UUID. A verified email or phone remains a checkout eligibility requirement, but mutable email/phone hashes are no longer used as ownership keys. This prevents contact changes or recycled contact details from reassigning another account's purchase history. The updated unit tests cover verified-contact gating and stable ownership across an email change.

## Required validation path (not yet completed)

1. Do not run all five legacy files.
2. Validate the canonical SQL against an isolated Supabase development branch with no production customer data.
3. Run schema, RLS, grants, function, duplicate grant, persistence, rollback and subscription/movie entitlement tests in that branch.
4. Export and verify a recoverable production backup before any production change.
5. Obtain separate explicit authorization before applying anything to sosonet-production.

Branching blocker: the connected organization was previously verified as Free Plan. Current Supabase documentation states Preview Branching requires the Pro Plan. The current quote remains US$0.01344/hour for Micro branch compute, but additional branch usage (such as egress/storage) may be billed and Preview Branch usage is not covered by Spend Cap. Because this differs from a simple fixed hourly-cost assumption, no branch was created and no cost confirmation was submitted. See https://supabase.com/docs/guides/deployment/branching and https://supabase.com/docs/guides/platform/manage-your-usage/branching.

## Rollback

See `docs/database/rollback/2027-01-01-sonicpesa-payments-rollback.sql`. It is prepared only. It aborts if any of the six payment tables contain rows, uses no CASCADE, and does not drop pgcrypto. It must not be run against Production without a separately approved rollback decision.

## Backup status

The Supabase organization is on the Free plan. Supabase's current backup documentation says automated daily backups are provided for Pro, Team and Enterprise projects; Free projects are advised to export backups with the CLI and keep them off-site. No downloadable backup, CLI dump, backup timestamp, or successful restore test was available through the connected tools during this review. Therefore no recoverable backup is verified.

Official documentation: https://supabase.com/docs/guides/platform/backups


## Read-only Production access audit — 2027-01-02

The connected `sosonet-production` database was inspected using read-only catalog queries. No rows or schema objects were changed.

- RLS is enabled on all 17 existing application tables.
- `anon` and `authenticated` have no direct SELECT privilege on the inspected application tables.
- `service_role` currently has SELECT only on `reel_storage_documents` and `reel_videos`; the inspected auth tables (`users`, `sessions`, `verification_tokens`, `phone_otps`, `user_preferences`, `user_media_library`, `user_search_history`, `user_linked_providers`) have no service-role table privileges.
- The existing service-role grants also do not include INSERT/UPDATE/DELETE on `reel_storage_documents` or `reel_videos`.

This means the server-only Supabase adapters cannot currently persist authenticated account data or write durable Reels/catalog records through the connected Production project. The new idempotent server-role access candidate is:

`docs/database/migrations/2027-01-02-server-role-access.sql`

It enables RLS and grants SELECT/INSERT/UPDATE/DELETE only to `service_role`, while explicitly revoking direct table privileges from `PUBLIC`, `anon` and `authenticated`. It does not alter or delete rows. It has not been applied to Production and requires separate owner approval.
