-- SosoNet authorized media acquisition ledger.
-- Apply after docs/database/schema.sql. No asset is downloadable by default.
-- This migration stores rights evidence separately from source availability.

CREATE TABLE IF NOT EXISTS media_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_key TEXT NOT NULL,
  provider_item_id TEXT NOT NULL,
  canonical_url TEXT NOT NULL,
  source_kind TEXT NOT NULL CHECK (source_kind IN ('archive_api','official_distribution','rights_holder','licensed_feed','public_domain_registry','creative_commons')),
  title TEXT NOT NULL,
  alternate_titles TEXT[] NOT NULL DEFAULT '{}',
  release_year INTEGER CHECK (release_year IS NULL OR release_year BETWEEN 1888 AND 2100),
  runtime_seconds INTEGER CHECK (runtime_seconds IS NULL OR runtime_seconds > 0),
  language_code TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  last_checked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(provider_key, provider_item_id)
);
CREATE INDEX IF NOT EXISTS idx_media_sources_title_year ON media_sources (lower(title), release_year);

CREATE TABLE IF NOT EXISTS media_licenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID NOT NULL REFERENCES media_sources(id) ON DELETE CASCADE,
  rights_status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (rights_status IN ('pending_review','verified_download','verified_stream_only','permission_required','public_domain_verified','rejected','expired')),
  license_name TEXT,
  license_url TEXT,
  rights_holder TEXT,
  evidence_url TEXT,
  evidence_notes TEXT,
  territory_codes TEXT[] NOT NULL DEFAULT '{}',
  permits_download BOOLEAN NOT NULL DEFAULT FALSE,
  permits_hosting BOOLEAN NOT NULL DEFAULT FALSE,
  permits_redistribution BOOLEAN NOT NULL DEFAULT FALSE,
  permits_commercial_use BOOLEAN NOT NULL DEFAULT FALSE,
  attribution_text TEXT,
  valid_from TIMESTAMPTZ,
  valid_until TIMESTAMPTZ,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    rights_status NOT IN ('verified_download','public_domain_verified')
    OR (
      permits_download = TRUE
      AND permits_hosting = TRUE
      AND permits_redistribution = TRUE
      AND evidence_url IS NOT NULL
      AND reviewed_at IS NOT NULL
    )
  )
);
CREATE INDEX IF NOT EXISTS idx_media_licenses_status ON media_licenses(rights_status, valid_until);

CREATE TABLE IF NOT EXISTS media_acquisition_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  catalog_key TEXT NOT NULL,
  media_type TEXT NOT NULL CHECK (media_type IN ('movie','tv_episode')),
  tmdb_id INTEGER,
  season_number INTEGER,
  episode_number INTEGER,
  original_title TEXT NOT NULL,
  release_year INTEGER,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','searching','candidate_review','rights_review','ready_to_ingest','ingesting','verifying','completed','unavailable','failed','cancelled')),
  provider_key TEXT,
  source_id UUID REFERENCES media_sources(id) ON DELETE SET NULL,
  match_confidence NUMERIC(5,4) CHECK (match_confidence IS NULL OR match_confidence BETWEEN 0 AND 1),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 20),
  next_attempt_at TIMESTAMPTZ,
  last_error_code TEXT,
  last_error TEXT,
  processing_notes JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(catalog_key, provider_key, source_id)
);
CREATE INDEX IF NOT EXISTS idx_media_jobs_queue ON media_acquisition_jobs(status, next_attempt_at, created_at);
CREATE INDEX IF NOT EXISTS idx_media_jobs_catalog ON media_acquisition_jobs(catalog_key);

CREATE TABLE IF NOT EXISTS media_verification_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID NOT NULL REFERENCES media_sources(id) ON DELETE CASCADE,
  classification TEXT NOT NULL CHECK (classification IN ('FULL_MOVIE','FULL_EPISODE','TRAILER','TEASER','CLIP','PREVIEW','UNAVAILABLE','UNKNOWN')),
  http_status INTEGER,
  content_type TEXT,
  file_size_bytes BIGINT CHECK (file_size_bytes IS NULL OR file_size_bytes >= 0),
  duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  video_codec TEXT,
  audio_codec TEXT,
  resolution_width INTEGER,
  resolution_height INTEGER,
  container_format TEXT,
  checksum_sha256 TEXT,
  has_audio BOOLEAN,
  has_video BOOLEAN,
  integrity_status TEXT NOT NULL DEFAULT 'not_checked'
    CHECK (integrity_status IN ('not_checked','passed','failed')),
  verification_method TEXT NOT NULL,
  verification_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_media_verification_source ON media_verification_results(source_id, verified_at DESC);

CREATE TABLE IF NOT EXISTS storage_objects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID NOT NULL REFERENCES media_sources(id) ON DELETE RESTRICT,
  license_id UUID NOT NULL REFERENCES media_licenses(id) ON DELETE RESTRICT,
  storage_provider TEXT NOT NULL CHECK (storage_provider IN ('r2','s3','b2','supabase','other_s3_compatible')),
  bucket_name TEXT NOT NULL,
  object_key TEXT NOT NULL,
  content_type TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
  checksum_sha256 TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','uploading','stored','verified','quarantined','deleted','failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ,
  UNIQUE(storage_provider, bucket_name, object_key)
);
CREATE INDEX IF NOT EXISTS idx_storage_objects_status ON storage_objects(status);

CREATE TABLE IF NOT EXISTS media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  catalog_key TEXT NOT NULL,
  media_type TEXT NOT NULL CHECK (media_type IN ('movie','tv_episode')),
  tmdb_id INTEGER,
  season_number INTEGER,
  episode_number INTEGER,
  source_id UUID NOT NULL REFERENCES media_sources(id) ON DELETE RESTRICT,
  license_id UUID NOT NULL REFERENCES media_licenses(id) ON DELETE RESTRICT,
  storage_object_id UUID NOT NULL REFERENCES storage_objects(id) ON DELETE RESTRICT,
  classification TEXT NOT NULL CHECK (classification IN ('FULL_MOVIE','FULL_EPISODE')),
  playback_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (playback_status IN ('unverified','verified','failed')),
  download_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  watch_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(catalog_key, storage_object_id)
);
CREATE INDEX IF NOT EXISTS idx_media_assets_catalog ON media_assets(catalog_key);
CREATE INDEX IF NOT EXISTS idx_media_assets_download ON media_assets(download_enabled, playback_status);

-- Database-level guard: download can only be enabled for a stored, verified object
-- with verified redistribution rights and a full-length media classification.
CREATE OR REPLACE FUNCTION sosonet_guard_media_asset_download()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  license_row media_licenses%ROWTYPE;
  storage_row storage_objects%ROWTYPE;
  verification_row media_verification_results%ROWTYPE;
BEGIN
  IF NEW.download_enabled OR NEW.watch_enabled THEN
    SELECT * INTO license_row FROM media_licenses WHERE id = NEW.license_id;
    SELECT * INTO storage_row FROM storage_objects WHERE id = NEW.storage_object_id;
    SELECT * INTO verification_row
      FROM media_verification_results
      WHERE source_id = NEW.source_id
      ORDER BY verified_at DESC LIMIT 1;

    IF NOT FOUND OR license_row.id IS NULL OR storage_row.id IS NULL
       OR license_row.source_id <> NEW.source_id
       OR storage_row.source_id <> NEW.source_id
       OR storage_row.license_id <> NEW.license_id THEN
      RAISE EXCEPTION 'Media asset is missing rights, storage, or verification records';
    END IF;

    IF storage_row.status <> 'verified'
       OR verification_row.integrity_status <> 'passed'
       OR verification_row.classification NOT IN ('FULL_MOVIE','FULL_EPISODE')
       OR verification_row.has_video IS DISTINCT FROM TRUE
       OR verification_row.duration_seconds IS NULL
       OR verification_row.duration_seconds <= 0 THEN
      RAISE EXCEPTION 'Only integrity-verified full-length video assets may be enabled';
    END IF;

    IF NEW.download_enabled AND NOT (
      license_row.rights_status IN ('verified_download','public_domain_verified')
      AND license_row.permits_download
      AND license_row.permits_hosting
      AND license_row.permits_redistribution
      AND (license_row.valid_until IS NULL OR license_row.valid_until > NOW())
    ) THEN
      RAISE EXCEPTION 'Download requires current verified hosting and redistribution rights';
    END IF;

    IF NEW.watch_enabled AND NOT (
      license_row.rights_status IN ('verified_download','verified_stream_only','public_domain_verified')
      AND license_row.permits_hosting = TRUE
      AND license_row.evidence_url IS NOT NULL
      AND license_row.reviewed_at IS NOT NULL
      AND (license_row.valid_until IS NULL OR license_row.valid_until > NOW())
    ) THEN
      RAISE EXCEPTION 'Playback requires current verified streaming rights';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_media_asset_download ON media_assets;
CREATE TRIGGER trg_guard_media_asset_download
BEFORE INSERT OR UPDATE OF download_enabled, watch_enabled, license_id, storage_object_id
ON media_assets
FOR EACH ROW EXECUTE FUNCTION sosonet_guard_media_asset_download();

CREATE TABLE IF NOT EXISTS download_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  media_asset_id UUID NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('authorized','started','completed','failed','denied')),
  bytes_sent BIGINT NOT NULL DEFAULT 0 CHECK (bytes_sent >= 0),
  error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_download_events_asset ON download_events(media_asset_id, created_at DESC);

-- Enable RLS. Server-side service-role access is required; no public policies are added.
ALTER TABLE media_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE media_licenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE media_acquisition_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE media_verification_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE download_events ENABLE ROW LEVEL SECURITY;
