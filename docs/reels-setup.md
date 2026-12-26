# SosoNet Reels: Setup and Operations

## Why the Reels page can be empty

The feed only displays records that are published, pass the rights checks, and have a valid playable URL or official embed URL. It does not create sample videos or turn movie trailers into Reels.

The default local catalog is:

`data/sosonet-reels-videos.json`

The `data/` directory is intentionally ignored by Git, so local Reels records are not automatically committed or copied to a production deployment. The Reels page and Admin → Reels now report whether the catalog is missing, invalid, empty, unreadable, or contains no published records.

## Run Reels locally

1. Copy `.env.example` to `.env.local`.
2. Configure the required app settings, including a TMDB token and the existing admin authentication settings.
3. Add a YouTube Data API v3 key as `YOUTUBE_API_KEY` if you want automated YouTube discovery.
4. Start the app with `npm run dev`.
5. Sign in at `/admin/reels`.
6. Open the Discovery tab, search for a phrase such as `recent action movie scene`, select YouTube, and run discovery. Keep automatic publishing disabled while validating the results.
7. Review discovered records, confirm the source and usage rights, and publish only eligible records.
8. Return to `/reels`. The feed will show published playable clips.

You can also use the Add tab to curate a permitted official embed manually. For YouTube, use the official privacy-enhanced embed URL format:

`https://www.youtube-nocookie.com/embed/VIDEO_ID`

## Supported sources and limitations

- **YouTube:** automated discovery uses the official YouTube Data API when `YOUTUBE_API_KEY` is configured. Playback uses YouTube's official privacy-enhanced embed.
- **Licensed partner feed:** automated discovery is available when `LICENSED_VIDEO_FEED_URL` is configured over HTTPS. The partner feed must provide valid JSON records and rights information.
- **TikTok, Instagram, Facebook:** manual official embeds can be curated where permitted. Automated discovery adapters are not implemented for these platforms in this version; adding credentials alone does not activate automated discovery.
- **Creator/direct uploads:** require explicit hosting rights and administrator verification before publication.

SosoNet must preserve platform attribution, watermarks, embed controls, and other source restrictions. It must not scrape private content, bypass DRM, or download third-party videos without permission. The linked Download action opens the matching SosoNet movie/TV detail page (it does not download the movie). A separate direct-file download control is shown only for videos explicitly marked `authorized_host`.

## Production persistence warning

The current Reels repositories use atomic JSON files. This is suitable for local development or a server with a persistent writable data volume, but it is **not durable on ephemeral/serverless deployments**. Setting `DATABASE_URL` by itself does not enable PostgreSQL persistence yet: the database driver and repository adapter still need to be implemented and the schema in `docs/database/schema.sql` applied.

Do not assume that records created on one serverless invocation will be available on another. Before production deployment on an ephemeral platform, connect a persistent database/storage backend and migrate Reels videos, engagement, analytics, and discovery jobs.

## Feed behavior

- Up to 100 records are returned per request.
- The order is randomized while unseen records are prioritized for both signed-in users and anonymous viewers; anonymous viewer identifiers are stored as SHA-256 hashes.
- Additional batches exclude IDs already loaded by the browser.
- Genre filters are applied on the server.
- Failed, trailer-like, unpublished, unreviewed, expired, or unauthorized records are excluded.
- Watch Now points to the related SosoNet movie or TV detail page, not an unverified third-party stream.
