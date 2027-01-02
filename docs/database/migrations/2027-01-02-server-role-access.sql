-- Existing-database server-role access migration.
-- Security-access only: enables RLS and adjusts grants; no table rows, columns, indexes, or data are changed.
-- Review and obtain owner approval before applying to any Production database.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
    OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
    OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    RAISE EXCEPTION 'SUPABASE_STANDARD_ROLES_NOT_FOUND';
  END IF;
END;
$$;

GRANT USAGE ON SCHEMA public TO service_role;

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_linked_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE verification_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE phone_otps ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_media_library ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_search_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE managed_titles ENABLE ROW LEVEL SECURITY;
ALTER TABLE reel_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE reel_discovery_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE reel_admin_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE reel_analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE reel_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE reel_saves ENABLE ROW LEVEL SECURITY;
ALTER TABLE reel_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE reel_storage_documents ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE users, user_linked_providers, sessions, verification_tokens,
  phone_otps, user_preferences, user_media_library, user_search_history,
  managed_titles, reel_videos, reel_discovery_jobs, reel_admin_decisions,
  reel_analytics_events, reel_likes, reel_saves, reel_comments,
  reel_storage_documents
  FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE users, user_linked_providers,
  sessions, verification_tokens, phone_otps, user_preferences,
  user_media_library, user_search_history, managed_titles, reel_videos,
  reel_discovery_jobs, reel_admin_decisions, reel_analytics_events,
  reel_likes, reel_saves, reel_comments, reel_storage_documents
  TO service_role;
