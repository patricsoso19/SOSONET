# SosoNet — Netlify Deployment Configuration Checklist

## Required Environment Variables (Set in Netlify Dashboard → Site configuration → Environment variables)

### Core Catalog (Required)
- `TMDB_READ_ACCESS_TOKEN` (recommended v4 token) or `TMDB_API_KEY` (v3 key)
- `NEXT_PUBLIC_SITE_URL` (e.g. `https://your-sosonet-domain.netlify.app`)
- `NEXT_PUBLIC_DEFAULT_REGION` (default: `US`)
- `NEXT_PUBLIC_DEFAULT_LANGUAGE` (default: `en-US`)

### Authentication & Durable Serverless Storage
- `AUTH_SECRET` — strong random secret (32+ characters).
- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` — required by the server-only Supabase PostgREST adapters for durable user accounts, sessions, verification tokens, phone OTP, preferences, user library, Reels and Nollywood catalog documents; apply `docs/database/schema.sql` on a new development database. For an existing database, review and obtain approval for `docs/database/migrations/2027-01-02-server-role-access.sql` before enabling writes.
- `DATABASE_URL` is not used by the current Reels/Nollywood REST storage adapter.

> Note: Without the Supabase variables, the application falls back to local JSON where supported. On Netlify serverless functions, local filesystem writes are **ephemeral** and must not be relied on for durable accounts, sessions, library, catalog or user data.

### SonicPesa Payments (Optional; server-only)
- `SONICPESA_API_KEY` — private SonicPesa gateway API key.
- `SONICPESA_BUSINESS_ID` — business/container identifier issued by SonicPesa.
- `SONICPESA_WEBHOOK_SECRET` — webhook signing secret used to verify the raw callback body.
- Keep all three values server-side. Never prefix them with `NEXT_PUBLIC_`, commit them, or expose them to browser code.
- Payment endpoints also require `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- Do not configure live credentials or enable customer payments until the canonical payment migration has passed isolated-database validation and the SonicPesa provider contract has been confirmed.

### SosoNet AI Assistant (Optional — falls back to honest catalog assistant mode if unset)
- `GEMINI_API_KEY` (and optional `GEMINI_MODEL=gemini-2.5-flash`)
- OR `OPENAI_API_KEY` (and optional `OPENAI_MODEL=gpt-4o-mini`)

### Optional OAuth, Email & SMS Providers
- Email (Resend): `RESEND_API_KEY`, `EMAIL_FROM`
- Google Sign-In: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- Sign in with Apple: `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`
- Phone OTP (choose one): `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` OR `AFRICASTALKING_API_KEY`, `AFRICASTALKING_USERNAME`

### Durable Nollywood Catalog & Reels Storage
- `SUPABASE_URL` — Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY` — server-only service-role key used through Supabase PostgREST.
- Apply `docs/database/schema.sql` before enabling durable storage. Nollywood discovery records and field-level enriched movie details are checkpointed in `reel_storage_documents` under `nollywood-catalog-v1` and `nollywood-enriched-details-v1`.
- Without both Supabase variables, the audit reports non-durable storage and cannot promise catalog persistence or resumable enrichment across Netlify invocations.
- `DATABASE_URL` is not used by the current Supabase REST storage adapter.
- The machine-readable `GET /api/nollywood/metadata-audit` endpoint requires an authenticated admin session and is rate-limited because it performs provider lookups and durable checkpoints.

### Admin Panel & Reels Discovery Engine (Optional / Required for automated Reels)
- `ADMIN_PASSWORD` (6+ chars) — protects `/admin/reels` and all `/api/admin/**` routes
- `ADMIN_SESSION_SECRET` (16+ chars) — HMAC signing secret for admin session cookie
- `CRON_SECRET` (16+ chars) — Bearer token required for scheduled `POST /api/admin/reels/discover`
- `YOUTUBE_API_KEY` — YouTube Data API v3 for configured trusted-channel Nollywood discovery and supported Reels sources
- `LICENSED_VIDEO_FEED_URL` / `LICENSED_VIDEO_FEED_TOKEN` — optional partner-licensed HTTPS JSON feed
- `TIKTOK_CLIENT_KEY` / `TIKTOK_CLIENT_SECRET` — approved TikTok Developer API (embeds work manually)
- `INSTAGRAM_GRAPH_ACCESS_TOKEN` / `INSTAGRAM_IG_USER_ID` — authorized Instagram business/creator accounts
- `FACEBOOK_PAGE_ACCESS_TOKEN` / `FACEBOOK_PAGE_ID` — authorized Facebook Pages

### Scheduled Discovery Setup (External Cron / Netlify Scheduled Function / GitHub Actions)
Automated discovery is **NOT** executed on visitor requests and is **NOT** active until `CRON_SECRET`, source credentials, and durable storage (`SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`) are configured:

```bash
curl -X POST https://your-sosonet-domain.netlify.app/api/admin/reels/discover \
  -H "Authorization: Bearer $CRON_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"query":"iconic movie scene","genreFilter":"all","platforms":["youtube_shorts_api"],"autoPublishEnabled":false,"maxResultsPerPlatform":8}'
```

## Build & Runtime Settings
- Build command: `npm run build`
- Node version: `22` (matches `.github/workflows/ci.yml`)
- Framework preset: Next.js (handled automatically by Netlify OpenNext / Next.js Runtime)

## Deploy Preview
- Pull request Deploy Previews must be enabled in the Netlify site settings and permitted by the current Netlify plan.
- A successful GitHub Actions build does not prove that Netlify created a Deploy Preview.
- Verify the Deploy Preview URL and its deployed commit SHA in Netlify before reporting the preview as available.
- Do not use Cloudflare as a substitute for the requested Netlify preview.


## Deploy Preview isolation

Netlify contexts are isolated by the server-side Supabase configuration:

- `production` uses `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- `deploy-preview`, `branch-deploy` and other non-production Netlify contexts ignore those Production credentials and use only `SUPABASE_PREVIEW_URL` and `SUPABASE_PREVIEW_SERVICE_ROLE_KEY`.
- The preview database URL must use a different Supabase project host and a different service-role key. If no isolated credentials are configured, the preview falls back to local JSON storage; that storage is not durable.
- SonicPesa live API calls and signed webhooks are disabled in non-production Netlify contexts. Provider tests use mocked responses until a verified sandbox endpoint and credentials are supplied.

Never assign Production Supabase or SonicPesa credentials to Deploy Preview scopes.
