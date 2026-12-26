# SosoNet Reels production setup

This setup makes the Reels video catalog durable on Netlify and enables scheduled discovery from the official YouTube Data API. Discovery never downloads or rehosts third-party videos; playback remains through approved embeds. New discoveries stay in Admin → Reels for rights and content review.

## 1. Create durable storage

1. Create a Supabase project.
2. Open the Supabase SQL Editor.
3. Run the complete migration in [schema.sql](./database/schema.sql).
4. In Supabase project settings, copy the project URL and the **service_role** key. Keep the service-role key private.

Add these environment variables to the Netlify production site (Site configuration → Environment variables):

- `SUPABASE_URL`: Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service-role key. Never use a `NEXT_PUBLIC_` prefix.

The Reels video catalog, discovery-job history, and likes/saves/comments documents use Supabase PostgREST. Without both values, the app intentionally falls back to local JSON, which is not durable on Netlify serverless functions.

## 2. Enable official YouTube discovery

1. In Google Cloud Console, enable **YouTube Data API v3** for a project.
2. Create an API key and restrict it to YouTube Data API v3.
3. Add `YOUTUBE_API_KEY` to Netlify production environment variables.

The discovery adapter searches for short, embeddable clips and filters obvious trailers, promotional clips, and unavailable embeds. API quota applies.

## 3. Enable the scheduled job

Generate a random secret of at least 32 characters. Add the exact same value in both places:

- Netlify environment variable: `CRON_SECRET`.
- GitHub repository secret: `CRON_SECRET` (Settings → Secrets and variables → Actions).

Optionally add a GitHub Actions repository variable named `SOSONET_SITE_URL` if the production URL differs from `https://sosonet.netlify.app`.

The workflow at `.github/workflows/reels-discovery.yml` runs twice daily (06:23 and 18:23 Tanzania time) and can also be started manually from GitHub Actions.

## 4. Deploy and verify

After setting the environment variables, trigger a new Netlify production deploy so the server functions receive the configuration.

Check:

- `/api/reels/health` — storage and integration diagnostics.
- `/api/admin/reels/discover` — discovery job history (requires admin login).
- `/admin/reels` — review discovered clips.

Scheduled discovery deliberately uses `autoPublishEnabled: false`. Review each clip, confirm its usage rights and embed availability, then publish it from Admin → Reels. This prevents unreviewed third-party content from appearing automatically.

## Important limitations

- Supabase persistence in this release covers the Reels video catalog. Discovery job history and engagement data still use the existing JSON stores and need their own database adapters before those records can be considered durable.
- TikTok, Instagram, and Facebook automated discovery remain unavailable until the relevant official API access is approved and implemented. Do not scrape those platforms.
- A successful deploy or configured API key does not guarantee that YouTube search will return suitable clips. The health endpoint and discovery job results show the actual outcome.
