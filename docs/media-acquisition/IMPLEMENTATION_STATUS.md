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
- No complete-file acquisition, FFprobe inspection, R2/S3 upload, multipart/resume flow, signed download endpoint, player integration, or admin acquisition dashboard has been implemented in this initial slice.
- The migration has not been applied to the live Supabase database.
- No provider/storage credentials have been configured or tested.
- No movie has been newly downloaded or stored by this feature.
- No build, test suite, production deployment, or real download has been executed in this environment.

## Required external setup before ingestion

1. Apply `docs/database/migrations/20261228_media_acquisition.sql` to the same Supabase Postgres project used by SosoNet, after the existing `docs/database/schema.sql`.
2. Confirm `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured in the server environment. Keep the service-role key server-only.
3. Choose an S3-compatible object-storage account (Cloudflare R2, AWS S3, Backblaze B2, or equivalent), create a private bucket, and provide its endpoint, region, bucket, access key, secret key, and public delivery domain only through server-side environment variables. No storage adapter is wired yet.
4. Rights reviewers must record source-specific evidence showing permission for downloading, hosting, and redistribution. A Creative Commons or public-domain label must be checked against the exact work and any applicable conditions.
5. Install/enable FFprobe in a trusted worker environment before treating a remote media object as a verified full movie or episode.

## Safety rule

Never enable direct download merely because Internet Archive (or another index) exposes a file URL. Search results can include uploads with unclear or disputed rights. Candidate search is not acquisition authorization.
