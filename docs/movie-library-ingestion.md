# SosoNet authorized movie library

## Scope and rights

The first connector searches Internet Archive movie records and only considers items with an explicit public-domain or redistribution-compatible Creative Commons rights statement. It rejects non-commercial and unverified rights statements. It selects video files only (MP4/M4V/WebM/MKV/OGV/MPEG), requires a declared runtime of at least 20 minutes and a file size within the configured safety limit. This is a conservative first connector, not a claim that every Internet Archive item is cleared for redistribution. Verify the source record and licence terms before production use.

Goojara is not an acquisition source. Public page metadata may be reviewed, but protected streams, DRM, access controls and copyrighted downloads are not extracted.

## Required configuration

1. Configure `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as server-only Netlify environment variables.
2. Create a **public** Supabase Storage bucket named `sosonet-movies` (or set `MOVIE_STORAGE_BUCKET` to the bucket name). The bucket is public because the current native player streams the verified object URL; do not store private or restricted files in it.
3. Apply the complete `docs/database/schema.sql` in the Supabase SQL editor. It creates the `sosonet_movie_assets` registry and ingestion-job table. The video bytes are stored in Supabase Storage, not GitHub or the Next.js bundle.
4. Deploy the branch to a preview environment. Never expose the service-role key in a `NEXT_PUBLIC_` variable.

## Admin API

All endpoints below require the existing SosoNet admin session.

- `GET /api/admin/movie-library/ingest` — storage configuration and verified asset counts.
- `POST /api/admin/movie-library/ingest` with `{"action":"discover","query":"feature film","page":1,"rows":5}` — discover and report eligible candidates; no video files are downloaded.
- `POST /api/admin/movie-library/ingest` with `{"action":"ingest","query":"feature film","page":1,"rows":5,"sourceId":"archive-item-id"}` — acquire the selected candidate's largest qualifying video file, calculate SHA-256 while streaming it to object storage, and register it only after the upload succeeds.

The page number is the resumable discovery cursor. Re-run the next page after reviewing the previous report. Duplicate source IDs are skipped. Failed records are reported and can be retried by repeating the same page and source ID.

## Playback and reporting

Successfully registered assets are available on `/open-movies` and `/movie/ia-{sourceId}`. The detail route uses the native HTML video player and a direct download link. The database record is written only after a successful object upload and byte-count verification. Checksum and source/licence details are shown on the detail page.

The current Netlify function path is a bounded, admin-triggered ingestion slice. It is not a continuously running worker and does not yet implement automatic scheduled ingestion, multipart resumable uploads, automated poster/cast enrichment, or broad multi-provider connectors. Large files may exceed the hosting platform's function execution limits; use a dedicated long-running worker before enabling high-volume ingestion. Do not report metadata-only records as acquired movies.
