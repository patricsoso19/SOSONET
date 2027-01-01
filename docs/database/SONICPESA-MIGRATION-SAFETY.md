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

## Recommended safe path (not yet executed)

1. Do not run all five files.
2. Reconcile them into one canonical, reviewed first-install migration. Keep the final entitlement function snapshot-based. Include the needed unique/provider indexes explicitly. Use one consistent identity column type.
3. Validate the canonical SQL against an isolated Supabase branch with no production customer data.
4. Run schema, RLS, grants, function, duplicate grant and subscription/movie entitlement tests in that branch.
5. Export and verify a recoverable production backup before any production change.
6. Obtain separate explicit authorization before applying anything to sosonet-production.

## Rollback

See `docs/database/rollback/2027-01-01-sonicpesa-payments-rollback.sql`. It is prepared only. It aborts if any of the six payment tables contain rows, uses no CASCADE, and does not drop pgcrypto. It must not be run against Production without a separately approved rollback decision.

## Backup status

The Supabase organization is on the Free plan. Supabase's current backup documentation says automated daily backups are provided for Pro, Team and Enterprise projects; Free projects are advised to export backups with the CLI and keep them off-site. No downloadable backup, CLI dump, backup timestamp, or successful restore test was available through the connected tools during this review. Therefore no recoverable backup is verified.

Official documentation: https://supabase.com/docs/guides/platform/backups
