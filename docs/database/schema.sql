-- ============================================================================
-- SosoNet Production PostgreSQL / Supabase Schema
-- ============================================================================
-- IMPORTANT:
-- Local development currently falls back to atomic JSON files under ./data:
--   - data/sosonet-users.json
--   - data/sosonet-catalog.json
--   - data/sosonet-reels-engagement.json
--
-- Local JSON files are NOT durable across Netlify serverless invocations.
-- Run this migration against PostgreSQL / Supabase / Neon and configure
-- DATABASE_URL in Netlify environment variables when enabling cloud persistence.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users & Authentication
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 120),
  email TEXT UNIQUE,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  phone TEXT UNIQUE,
  phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  password_hash TEXT,
  avatar_url TEXT,
  preferred_locale TEXT NOT NULL DEFAULT 'en',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_linked_providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('google', 'apple')),
  provider_account_id TEXT NOT NULL,
  email TEXT,
  linked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, provider_account_id)
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS verification_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('email_verify', 'password_reset')),
  expires_at TIMESTAMPTZ NOT NULL,
  used BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS phone_otps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  full_name TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_phone_otps_phone ON phone_otps(phone);

-- 2. User Preferences & Library (Watchlist, Favorites, History, Progress)
CREATE TABLE IF NOT EXISTS user_preferences (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  favorite_genres INTEGER[] NOT NULL DEFAULT '{}',
  preferred_languages TEXT[] NOT NULL DEFAULT ARRAY['en'],
  preferred_categories TEXT[] NOT NULL DEFAULT ARRAY['movies', 'series'],
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_media_library (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bucket TEXT NOT NULL CHECK (bucket IN ('watchlist', 'favorites', 'history')),
  media_type TEXT NOT NULL CHECK (media_type IN ('movie', 'tv')),
  media_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  poster_path TEXT,
  backdrop_path TEXT,
  release_date TEXT,
  rating NUMERIC(4,2) NOT NULL DEFAULT 0,
  genre_ids INTEGER[] NOT NULL DEFAULT '{}',
  href TEXT,
  progress_percent NUMERIC(5,2) CHECK (progress_percent IS NULL OR progress_percent BETWEEN 0 AND 100),
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  last_position_seconds INTEGER,
  duration_seconds INTEGER,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, bucket, media_type, media_id)
);
CREATE INDEX IF NOT EXISTS idx_user_media_library_user_bucket ON user_media_library(user_id, bucket, added_at DESC);

CREATE TABLE IF NOT EXISTS user_search_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  query TEXT NOT NULL CHECK (char_length(query) BETWEEN 1 AND 120),
  searched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_user_search_history_user ON user_search_history(user_id, searched_at DESC);

-- 3. Managed Catalog Overrides & Verified Watch/Download Links
CREATE TABLE IF NOT EXISTS managed_titles (
  id TEXT PRIMARY KEY,
  tmdb_id INTEGER,
  media_type TEXT NOT NULL CHECK (media_type IN ('movie', 'tv')),
  category TEXT NOT NULL CHECK (category IN ('movie', 'tv', 'k-drama')),
  title TEXT NOT NULL,
  release_year INTEGER NOT NULL,
  release_date TEXT,
  genres TEXT[] NOT NULL DEFAULT '{}',
  genre_ids INTEGER[] NOT NULL DEFAULT '{}',
  poster_url TEXT,
  backdrop_url TEXT,
  overview TEXT NOT NULL DEFAULT '',
  trailer_url TEXT,
  watch_now_url TEXT,
  download_url TEXT,
  production_country TEXT,
  availability_status TEXT NOT NULL DEFAULT 'published' CHECK (availability_status IN ('published', 'coming_soon', 'draft')),
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  rating NUMERIC(4,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (media_type, tmdb_id)
);

-- 4. SosoNet Reels — Curated Short-Form Social Videos, Discovery Engine & Engagement
CREATE TABLE IF NOT EXISTS reel_videos (
  id TEXT PRIMARY KEY,
  source_platform TEXT NOT NULL DEFAULT 'admin_curated' CHECK (source_platform IN ('creator_upload', 'admin_curated', 'youtube_shorts_api', 'tiktok_official_api', 'instagram_graph_api', 'facebook_video_api', 'licensed_provider')),
  source_video_id TEXT,
  source_type TEXT NOT NULL CHECK (source_type IN ('direct_video', 'tiktok_embed', 'instagram_embed', 'facebook_embed', 'youtube_shorts')),
  video_url TEXT,
  embed_url TEXT,
  thumbnail_url TEXT,
  creator_name TEXT NOT NULL,
  creator_handle TEXT,
  creator_avatar_url TEXT,
  title TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  hashtags TEXT[] NOT NULL DEFAULT '{}',
  genre_slugs TEXT[] NOT NULL DEFAULT '{}',
  linked_media JSONB,
  duration_seconds INTEGER,
  release_year INTEGER,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('published', 'draft')),
  rights_status TEXT NOT NULL DEFAULT 'pending_verification' CHECK (rights_status IN ('authorized_host', 'official_embed_only', 'pending_verification', 'permission_required', 'rights_expired', 'unauthorized_blocked')),
  rights_basis TEXT,
  rights_expires_at TIMESTAMPTZ,
  review_status TEXT NOT NULL DEFAULT 'pending_review' CHECK (review_status IN ('pending_review', 'approved', 'published', 'rejected', 'unidentified', 'duplicate', 'rights_required')),
  content_fingerprint TEXT,
  perceptual_hash TEXT,
  duplicate_of_reel_id TEXT REFERENCES reel_videos(id) ON DELETE SET NULL,
  ai_confidence NUMERIC(4,3),
  ai_confidence_level TEXT CHECK (ai_confidence_level IN ('high', 'medium', 'low', 'none')),
  ai_verification_status TEXT CHECK (ai_verification_status IN ('verified', 'needs_review', 'unidentified')),
  ai_reasoning TEXT,
  ai_evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_candidate_matches JSONB NOT NULL DEFAULT '[]'::jsonb,
  detected_language TEXT,
  playback_status TEXT NOT NULL DEFAULT 'unverified' CHECK (playback_status IN ('ok', 'unverified', 'failed')),
  processing_error TEXT,
  admin_decisions JSONB NOT NULL DEFAULT '[]'::jsonb,
  view_count INTEGER NOT NULL DEFAULT 0,
  watch_now_clicks INTEGER NOT NULL DEFAULT 0,
  download_clicks INTEGER NOT NULL DEFAULT 0,
  playback_errors INTEGER NOT NULL DEFAULT 0,
  last_admin_action_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (source_platform, source_video_id)
);
-- Backward-compatible additions for projects that already ran an earlier version of this schema.
ALTER TABLE reel_videos ADD COLUMN IF NOT EXISTS release_year INTEGER;
ALTER TABLE reel_videos ADD COLUMN IF NOT EXISTS admin_decisions JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_reel_videos_status_published ON reel_videos(status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_reel_videos_review_status ON reel_videos(review_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reel_videos_fingerprint ON reel_videos(content_fingerprint);
CREATE INDEX IF NOT EXISTS idx_reel_videos_rights_status ON reel_videos(rights_status, rights_expires_at);

CREATE TABLE IF NOT EXISTS reel_discovery_jobs (
  id TEXT PRIMARY KEY,
  parent_job_id TEXT REFERENCES reel_discovery_jobs(id) ON DELETE SET NULL,
  trigger TEXT NOT NULL CHECK (trigger IN ('manual', 'scheduled', 'retry')),
  query TEXT NOT NULL,
  genre_filter TEXT NOT NULL DEFAULT 'all',
  platforms TEXT[] NOT NULL DEFAULT '{}',
  auto_publish_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  max_results_per_platform INTEGER NOT NULL DEFAULT 8,
  status TEXT NOT NULL CHECK (status IN ('running', 'completed', 'partial', 'failed')),
  discovered_count INTEGER NOT NULL DEFAULT 0,
  published_count INTEGER NOT NULL DEFAULT 0,
  approved_count INTEGER NOT NULL DEFAULT 0,
  pending_review_count INTEGER NOT NULL DEFAULT 0,
  unidentified_count INTEGER NOT NULL DEFAULT 0,
  duplicate_count INTEGER NOT NULL DEFAULT 0,
  rights_required_count INTEGER NOT NULL DEFAULT 0,
  rejected_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  quota_used INTEGER NOT NULL DEFAULT 0,
  errors JSONB NOT NULL DEFAULT '[]'::jsonb,
  retry_count INTEGER NOT NULL DEFAULT 0,
  max_retries INTEGER NOT NULL DEFAULT 3,
  retryable BOOLEAN NOT NULL DEFAULT FALSE,
  last_error TEXT,
  next_retry_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_reel_discovery_jobs_status ON reel_discovery_jobs(status, started_at DESC);

CREATE TABLE IF NOT EXISTS reel_admin_decisions (
  id TEXT PRIMARY KEY,
  reel_id TEXT NOT NULL REFERENCES reel_videos(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('approve', 'reject', 'publish', 'unpublish', 'verify_rights', 'update_match', 'update_genres', 'reidentify', 'flag_duplicate')),
  actor TEXT NOT NULL DEFAULT 'admin',
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_reel_admin_decisions_reel ON reel_admin_decisions(reel_id, created_at DESC);

CREATE TABLE IF NOT EXISTS reel_analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reel_id TEXT NOT NULL REFERENCES reel_videos(id) ON DELETE CASCADE,
  viewer_id TEXT,
  event_type TEXT NOT NULL CHECK (event_type IN ('view', 'watch_now_click', 'download_click', 'playback_error')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_reel_analytics_events_reel ON reel_analytics_events(reel_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reel_analytics_events_viewer ON reel_analytics_events(viewer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS reel_likes (
  reel_id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (reel_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_reel_likes_reel_id ON reel_likes(reel_id);

CREATE TABLE IF NOT EXISTS reel_saves (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reel_id TEXT NOT NULL,
  movie_id INTEGER NOT NULL,
  media_type TEXT NOT NULL CHECK (media_type IN ('movie', 'tv')),
  title TEXT NOT NULL,
  year TEXT NOT NULL DEFAULT 'TBA',
  rating NUMERIC(4,2) NOT NULL DEFAULT 0,
  poster_path TEXT,
  backdrop_path TEXT,
  href TEXT NOT NULL,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, reel_id)
);
CREATE INDEX IF NOT EXISTS idx_reel_saves_user ON reel_saves(user_id, saved_at DESC);

CREATE TABLE IF NOT EXISTS reel_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reel_id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL CHECK (char_length(author_name) BETWEEN 1 AND 120),
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 2 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_reel_comments_reel ON reel_comments(reel_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reel_comments_user ON reel_comments(user_id);

-- 5. Durable JSON documents for Reels jobs/engagement and the Nollywood source/enriched catalog.
-- These documents preserve application data shapes while moving them off ephemeral
-- Netlify function storage. Access only through server-side service-role calls.
CREATE TABLE IF NOT EXISTS reel_storage_documents (
  document_key TEXT PRIMARY KEY CHECK (char_length(document_key) BETWEEN 1 AND 80),
  document_value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Security reminder:
-- Always access this schema via server-only API routes using parameterized queries.
-- If exposing via Supabase PostgREST, enable Row Level Security (RLS) on all user
-- tables and restrict INSERT/UPDATE/DELETE policies to auth.uid() = user_id.


-- 6. SosoNet authorized full-movie library.
-- Video bytes live in a dedicated Supabase Storage bucket; this table stores verified metadata only.
CREATE TABLE IF NOT EXISTS sosonet_movie_assets (
  id UUID PRIMARY KEY,
  source TEXT NOT NULL CHECK (source IN ('internet_archive', 'creative_commons', 'official_distributor', 'government_archive', 'licensed_partner')),
  source_id TEXT NOT NULL,
  title TEXT NOT NULL,
  source_page_url TEXT NOT NULL,
  license_url TEXT NOT NULL,
  license_kind TEXT NOT NULL CHECK (license_kind IN ('public_domain', 'cc0', 'cc_by', 'cc_by_sa', 'cc_by_nd')),
  source_file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  sha256 TEXT NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  storage_bucket TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  playback_url TEXT NOT NULL,
  download_url TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('stored', 'failed', 'needs_review')),
  verified_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (source, source_id)
);
CREATE INDEX IF NOT EXISTS idx_sosonet_movie_assets_status ON sosonet_movie_assets(status, verified_at DESC);
CREATE INDEX IF NOT EXISTS idx_sosonet_movie_assets_sha256 ON sosonet_movie_assets(sha256);
ALTER TABLE sosonet_movie_assets ENABLE ROW LEVEL SECURITY;
-- No anon/authenticated policies: only server-side service-role requests may access this table.

CREATE TABLE IF NOT EXISTS sosonet_movie_ingestion_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL,
  query TEXT NOT NULL,
  page INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'completed', 'partial', 'failed')),
  discovered_count INTEGER NOT NULL DEFAULT 0,
  eligible_count INTEGER NOT NULL DEFAULT 0,
  acquired_count INTEGER NOT NULL DEFAULT 0,
  verified_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  skipped_duplicate_count INTEGER NOT NULL DEFAULT 0,
  cursor JSONB NOT NULL DEFAULT '{}'::jsonb,
  errors JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_sosonet_movie_ingestion_jobs_status ON sosonet_movie_ingestion_jobs(status, updated_at DESC);
