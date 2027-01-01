# SosoNet SonicPesa payments

## Server environment

Set these variables in the existing Netlify site's server environment (never in a `NEXT_PUBLIC_*` variable):

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SONICPESA_API_KEY`
- `SONICPESA_BUSINESS_ID`
- `SONICPESA_WEBHOOK_SECRET`

The existing JSON user/session store is not migrated. Checkout resolves the current user through the existing HttpOnly `sosonet_user_session` cookie. Because local JSON files are not durable on serverless hosting, payment ownership is mapped to a stable pseudonymous UUID using only a verified email and/or verified phone. The raw contact values are not stored in the payment identity table. If the user has no verified contact, the `AUTH_SECRET` is missing, or identity aliases conflict, checkout fails closed. Existing login, registration and sessions remain unchanged.

## Apply migrations

In the SQL Editor of the existing Supabase project, run these files in order:

1. `docs/database/migrations/2027-01-01-sonicpesa-payments.sql`
2. `docs/database/migrations/2027-01-01-sonicpesa-payment-security.sql`
3. `docs/database/migrations/2027-01-01-sonicpesa-payment-atomicity.sql`
4. `docs/database/migrations/2027-01-01-sonicpesa-payment-identity.sql`
5. `docs/database/migrations/2027-01-01-sonicpesa-product-snapshots.sql`

The application cannot apply SQL migrations through PostgREST. Do not mark these as applied until Supabase confirms all five migrations ran successfully. The security migration enables RLS and denies browser roles; privileged operations use the server-only service-role key.

## SonicPesa webhook

Register this HTTPS callback in SonicPesa Developers → Webhooks:

`https://sosonet.netlify.app/api/payments/sonicpesa/webhook`

The handler validates `X-Siliconie-Signature` against the exact raw body and a five-minute timestamp window, deduplicates the provider event ID, then independently calls `gateway.payment.show`. Entitlements are granted only after a verified `collect` transaction is `succeeded` and its reference, amount, TZS currency and payer phone match the stored transaction.

## Configure products

After the migrations, sign in to the existing SosoNet admin session and open `/admin/payments`.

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
- Test webhook signatures and phone normalization with `npm test -- tests/unit/payments`.
- Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` before enabling customer payments.
- Do not test against a live key with real customer payments. SonicPesa documentation describes test keys, but confirm the correct test-key workflow with SonicPesa before using it; no real payment has been initiated by this code change.
