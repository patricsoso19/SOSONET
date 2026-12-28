# SosoNet — Netlify Production Configuration Checklist

## Required Environment Variables (Set in Netlify Dashboard → Site settings → Environment variables)

### Core Catalog (Required)
- `TMDB_READ_ACCESS_TOKEN` (recommended v4 token) or `TMDB_API_KEY` (v3 key)
- `NEXT_PUBLIC_SITE_URL` (e.g. `https://your-sosonet-domain.netlify.app`)
- `NEXT_PUBLIC_DEFAULT_REGION` (default: `US`)
- `NEXT_PUBLIC_DEFAULT_LANGUAGE` (default: `en-US`)

### Authentication & Durable Serverless Storage
- `AUTH_SECRET` — strong random secret (32+ characters).
- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` — required by the current server-only Supabase PostgREST adapter for durable Reels and Nollywood catalog documents; apply `docs/database/schema.sql`.
- `SUPABASE_MEDIA_BUCKET` — name of a private Supabase Storage bucket for verified movie/episode objects. Create the bucket manually; do not make it public. Apply `docs/database/migrations/20261228_media_acquisition.sql` after the base schema. The signed-download endpoint is available only after the database migration, private bucket, and verified asset records exist.
- `DATABASE_URL` is not used by the current Reels/Nollywood REST storage adapter.

> Note: Without the Supabase variables, the application falls back to local JSON where supported. On Netlify serverless functions, local filesystem writes are **ephemeral** and must not be relied on for durable catalog or user data.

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
Automated discovery is **NOT** executed on visitor requests and is **NOT** active until `CRON_SECRET`, source credentials, and durable storage (`DATABASE_URL` + driver) are configured:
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
