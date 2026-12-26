# SosoNet Reels discovery engine — production setup

SosoNet Reels uses a multi-source discovery pipeline. It discovers official embeddable videos, normalizes source IDs and URLs, detects duplicates, checks playback and trailer signals, and sends new candidates to Admin → Reels for review. It does not download, mirror, or rehost third-party social videos.

## 1. Durable storage (required)

1. Create a Supabase project.
2. Open the Supabase SQL Editor.
3. Run the complete migration in [schema.sql](./database/schema.sql).
4. Copy the project URL and the **service_role** key from Supabase project settings. Keep the service-role key private.

Add these variables to Netlify production (Site configuration → Environment variables):

- `SUPABASE_URL`: Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service-role key. Never prefix it with `NEXT_PUBLIC_`.

The Reels catalog, discovery-job history, likes/saves/comments, and per-viewer watch history use the `reel_storage_documents` and `reel_videos` tables. Without both values, the app falls back to local JSON, which is not durable on Netlify serverless functions.

## 2. YouTube Data API v3 (broad public search)

1. In Google Cloud Console, enable **YouTube Data API v3**.
2. Create an API key and restrict it to YouTube Data API v3.
3. Add `YOUTUBE_API_KEY` to Netlify.

The scheduled engine rotates multiple searches (popular, comedy, action, romance, African cinema). It requires public, embeddable, processed clips and validates duration and oEmbed availability. It filters likely trailers, teasers, reviews and reaction videos. Search calls consume YouTube quota; the workflow is configured for a modest daily budget.

## 3. TikTok Display API (connected creator account only)

1. Register/approve a TikTok developer app and enable the Login Kit / Display API product as required by TikTok.
2. Obtain user authorization for the account whose videos you want to display, including the `video.list` scope.
3. Add the granted user access token as `TIKTOK_ACCESS_TOKEN` in Netlify. For multiple authorized creators (up to five), use `TIKTOK_ACCESS_TOKENS_JSON` with an array of token strings or objects containing `accessToken`, `creatorName`, and optional `creatorHandle`.

This adapter reads videos belonging to the authorized TikTok account. It does **not** search every public TikTok creator or scrape public feeds. Refresh/renew tokens according to TikTok's current token lifecycle.

## 4. Instagram Graph API (connected professional account only)

1. Connect an Instagram Business or Creator account to a Facebook Page.
2. Configure a Meta app with the required Instagram Graph API permissions and complete any required app review/business verification.
3. Add:
   - `INSTAGRAM_GRAPH_ACCESS_TOKEN`
   - `INSTAGRAM_IG_USER_ID`

The adapter reads video/Reels media from that connected professional account. It does not crawl arbitrary Instagram accounts or private feeds.

## 5. Facebook Graph API (authorized Page video posts only)

1. Configure a Meta app and obtain the Page permissions needed to read Page posts (commonly `pages_read_engagement`, `pages_read_user_content`, and any required Page Public Content Access approval).
2. Generate a Page access token and identify the Page ID.
3. Add either:
   - `FACEBOOK_PAGE_ACCESS_TOKEN` and `FACEBOOK_PAGE_ID` for one Page; or
   - `FACEBOOK_PAGE_ACCOUNTS_JSON` for up to five authorized Page IDs with their individual access tokens and optional display names.
   - optionally `META_GRAPH_API_VERSION` (defaults to `v27.0`)

The adapter reads video attachments from posts on each authorized Page. **It does not currently import Facebook Reels themselves:** Meta's current Page Video Reels edge does not support reading/listing, and the Page Videos edge is not a readable endpoint. It cannot search all public Facebook videos.

## 6. Licensed video partners and creator submissions

A licensed partner can provide an HTTPS JSON feed using `LICENSED_VIDEO_FEED_URL` and optional `LICENSED_VIDEO_FEED_TOKEN`. The feed must return authorized metadata and valid playback/embed URLs. Rights default to pending verification unless the partner supplies a supported rights status and the administrator confirms it.

Creator uploads and admin-curated social embeds remain available through Admin → Reels. The operator must confirm the license, ownership or permission basis before publication.

## 7. Scheduled discovery

Generate a random secret of at least 32 characters and add the same value in both places:

- Netlify environment variable: `CRON_SECRET`.
- GitHub repository secret: `CRON_SECRET` (Settings → Secrets and variables → Actions).

Optionally set GitHub Actions variable `SOSONET_SITE_URL` if the production URL differs from `https://sosonet.netlify.app`.

The workflow at `.github/workflows/reels-discovery.yml` runs four times daily (03:23, 09:23, 15:23 and 21:23 Tanzania time) in small batches. Each run:
- queries all configured source adapters once;
- runs four additional varied YouTube searches;
- stores new candidates after duplicate checks;
- leaves all new candidates unpublished for review.

It can also be started manually from GitHub Actions.

## 8. Duplicate prevention and feed rotation

The discovery engine checks:
- exact source platform + source video ID;
- canonical YouTube IDs;
- canonical TikTok, Instagram and Facebook video identities across share/embed URL variants;
- URL content fingerprints;
- perceptual hashes when a trusted processing worker supplies them;
- high title/caption token similarity.

The viewer feed stores up to 2,000 recently seen Reel IDs per viewer in Supabase. Signed-in viewers use their account ID; anonymous viewers receive a first-party HttpOnly viewer cookie so the feed and view events share the same history without storing their IP address as the viewer key. The feed prioritizes unseen videos, rotates tie order daily per viewer, and round-robins by source platform and genre so one source/category does not dominate when other inventory is available.

No duplicate detector can reliably recognize every re-uploaded or cropped copy without frame-level perceptual hashes. A future authorized video-processing worker can add those hashes; the current system supports and compares them when supplied.

## 9. Deploy and verify

After adding environment variables, trigger a new Netlify production deploy so server functions receive the settings.

Check:
- `/api/reels/health` — safe storage, inventory and integration diagnostics.
- `/api/admin/reels/discover` — discovery job history (admin session required for GET).
- `/admin/reels` — inspect, verify rights and publish approved candidates.

Scheduled discovery deliberately uses `autoPublishEnabled: false`. Confirm rights, content suitability and embed availability before publishing. This prevents an API connection from automatically granting SosoNet redistribution rights.

## Important platform limits

TikTok Display API, Instagram Graph API and Facebook Graph API are scoped to accounts/pages that have authorized SosoNet's connected credentials. They are not universal search APIs for all public posts. Access approval, account permissions, token expiry and each platform's API policy determine how much inventory can be collected. Do not scrape platforms or bypass access controls to increase volume.
