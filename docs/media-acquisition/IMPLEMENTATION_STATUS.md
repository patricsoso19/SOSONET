# SosoNet media acquisition — implementation status

This feature is intentionally fail-closed. A source result is a candidate, not proof of a right to download, host, or redistribute a film.

## Implemented in this branch

- A separate PostgreSQL migration adds source records, license evidence, acquisition jobs, verification results, storage objects, media assets, and download events.
- Database constraints default rights to pending review and prevent enabling an asset for download unless its license evidence, full-length classification, file verification, and storage verification are present.
- A server-only Internet Archive Advanced Search adapter returns metadata candidates only. It does not fetch video bytes and does not mark licenses as verified.
- An admin-authenticated, rate-limited endpoint is available at `POST /api/admin/media-acquisition/search`. Request body: `{ "title": "Example Film", "year": 1999, "limit": 10 }`.
- A fail-closed policy module checks rights, file integrity, checksum, storage status, and exact identity matching.
- Unit tests cover the policy rules.

## Not implemented or not yet verified

- No bulk catalog inventory has been run. The existing app catalog is partly fetched dynamically from TMDB and partly held in local managed-title JSON; it is not a single durable relational catalog table.
- The continuation adds Supabase Storage signed-download and signed-stream endpoints, a native HTML5 player, and movie-detail wiring for catalog-linked verified assets. These endpoints are code-complete enough to typecheck/build, but have not been exercised against a live bucket or actual movie object.
- No remote complete-file acquisition worker, FFprobe execution, R2/S3 integration, multipart/resumable ingestion, catalog-wide background scan, persisted provider-candidate workflow, series-episode acquisition UI, or admin acquisition dashboard has been implemented.
- The migration has not been applied to the live Supabase database.
- No provider/storage credentials have been configured or tested.
- No movie has been newly downloaded or stored by this feature.
- GitHub Actions CI passed lint, typecheck, unit tests, production build, and browser E2E on the continuation branch. No live Supabase media download or actual movie playback has been executed.

## Required external setup before download delivery or ingestion

1. Apply `docs/database/migrations/20261228_media_acquisition.sql` to the same Supabase Postgres project used by SosoNet, after the existing `docs/database/schema.sql`.
2. Confirm `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured in the server environment. Keep the service-role key server-only.
3. Create a PRIVATE Supabase Storage bucket and set `SUPABASE_MEDIA_BUCKET` in Netlify. The current download/stream adapter uses the existing `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. It supports signed delivery for already stored objects; it does not upload or acquire movies yet.
4. Rights reviewers must record source-specific evidence showing permission for downloading, hosting, and redistribution. A Creative Commons or public-domain label must be checked against the exact work and any applicable conditions.
5. Install/enable FFprobe in a trusted worker environment before treating a remote media object as a verified full movie or episode. No FFprobe result should be manually fabricated.

## Current download routes

- `GET /api/media/{assetId}/download` verifies current rights, full-file classification, integrity metadata, exact storage bucket, file size, checksum, and storage state before issuing a 5-minute signed attachment URL.
- `GET /api/media/{assetId}/stream` performs the corresponding hosting/playback checks and issues a 5-minute signed stream URL. Supabase Storage handles byte-range delivery after redirect.
- Movie detail pages resolve only `download_enabled=true` and `playback_status=verified` assets by `movie:{tmdbId}` or `movie:custom:{managedId}` catalog keys. External catalog `downloadUrl` strings no longer activate download buttons. TV series do not expose a series-level download; episodes need individual records.

## Safety rule

Never enable direct download merely because Internet Archive (or another index) exposes a file URL. Search results can include uploads with unclear or disputed rights. Candidate search is not acquisition authorization.
