# SosoNet SonicPesa payments

## Server environment

Set these variables in the existing Netlify site's server environment (never in a `NEXT_PUBLIC_*` variable):

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SONICPESA_API_KEY`
- `SONICPESA_BUSINESS_ID`
- `SONICPESA_WEBHOOK_SECRET`

Account records, sessions, verification tokens, phone OTPs, preferences and account-library records use the existing Supabase tables through the server-only PostgREST adapter when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured. The local JSON adapter remains for local development only and is not durable on Netlify. Checkout resolves the current user through the existing HttpOnly `sosonet_user_session` cookie. Payment ownership is mapped to a stable pseudonymous UUID using the verified application user ID; verified email or phone is an eligibility check only and is never used as an ownership key. Raw contact values are not stored in the payment identity table. If the user has no verified contact, `AUTH_SECRET` is missing, or identity aliases conflict, checkout fails closed.

## Apply migrations — NOT APPROVED FOR PRODUCTION

The five historical migration files are **not** a safe sequential deployment set. Do not run them one after another.

For an existing database that already has the application tables, the separate server-role access migration is `docs/database/migrations/2027-01-02-server-role-access.sql`. It must be reviewed and approved before use; it is not a payment migration.

The only candidate first-install payment script is:

`docs/database/migrations/2027-01-01-sonicpesa-payments-canonical.sql`

It is a draft for an isolated development database only. Before any database change:

1. Create or obtain an isolated Supabase development database with no production customer data.
2. Review the canonical SQL and verify table types, RLS, grants, indexes, function behavior and rollback.
3. Apply the application schema and server-role access migration to that isolated database, then apply the canonical payment migration only to that isolated database.
4. Test duplicate callbacks, idempotency, amount/currency/phone mismatches, subscription snapshots, movie entitlements, expiration and rollback.
5. Export and verify a recoverable Production backup before any proposed Production migration.
6. Obtain separate explicit owner approval before any Production database change.

The current connected Supabase project is `sosonet-production`. Do not apply the canonical migration or any legacy payment migration to it as part of this development work. If Supabase Preview Branching is unavailable under the current plan, document that blocker rather than using Production as a test database.

The application cannot apply SQL migrations through PostgREST. Do not mark these migrations as applied until the database confirms the exact migration ran successfully.

## SonicPesa webhook

Register this HTTPS callback in SonicPesa Developers → Webhooks:

`https://sosonet.netlify.app/api/payments/sonicpesa/webhook`

The handler validates `X-Siliconie-Signature` against the exact raw body and a five-minute timestamp window, deduplicates the provider event ID, then independently calls `gateway.payment.show`. Entitlements are granted only after a verified `collect` transaction is `succeeded` and its reference, amount, TZS currency and payer phone match the stored transaction.

## Configure products

After the canonical migration has been validated in an isolated database, sign in to the existing SosoNet admin session and open `/admin/payments`.

- Add each subscription using its real package key, name, TZS price and duration in days.
- Add each individual movie using its stable detail-page key as Product key and its approved TZS price: TMDB movies use the numeric TMDB ID, Nollywood YouTube movies use `yt-<YouTube video ID>`, and admin-managed titles use `custom-<managed title ID>`.
- Subscription `access_permissions` can use `{"all_movies":true}`, `{"all_content":true}`, or `{"movie_keys":["123","yt-videoId"]}`. Only the configured keys are unlocked by that package.
- Leave a product inactive until its price and terms have been verified.
- Enable only products that are ready to sell.

No price or duration is pre-filled or invented. The customer interface is at `/account/payments`. Checkout requires a logged-in user.

## Verification and operational notes

- `sent` and `pending` are not payment success.
- A timeout or provider 5xx is kept pending because SonicPesa may have accepted the request; the status endpoint can reconcile it with `gateway.payment.show`.
- A failed or expired provider status never grants access.
- The current E2E and unit payment tests use mocked APIs; they do not prove a live SonicPesa payment.
- Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` before enabling customer payments.
- Do not test against a live key with real customer payments. Confirm the correct test-key workflow with SonicPesa before using it; no real payment has been initiated by this code change.


## Deploy Preview payment safety

The live SonicPesa gateway and webhook signature verification are disabled for Netlify Deploy Preview and branch-deploy contexts, even if Production provider credentials are present in the environment. The project has not yet verified a provider sandbox endpoint, so automated tests use mocked provider responses. Do not copy Production SonicPesa credentials into preview scopes.
