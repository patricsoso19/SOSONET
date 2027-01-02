-- Runs only against the disposable PostgreSQL service in GitHub Actions.
DO $$
DECLARE
  table_name TEXT;
  application_tables TEXT[] := ARRAY[
    'users','user_linked_providers','sessions','verification_tokens','phone_otps',
    'user_preferences','user_media_library','user_search_history','managed_titles',
    'reel_videos','reel_discovery_jobs','reel_admin_decisions','reel_analytics_events',
    'reel_likes','reel_saves','reel_comments','reel_storage_documents'
  ];
BEGIN
  FOREACH table_name IN ARRAY application_tables LOOP
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = format('public.%I', table_name)::regclass) THEN
      RAISE EXCEPTION 'RLS_NOT_ENABLED_ON_%', table_name;
    END IF;
    IF NOT has_table_privilege('service_role', format('public.%I', table_name), 'SELECT')
      OR NOT has_table_privilege('service_role', format('public.%I', table_name), 'INSERT')
      OR NOT has_table_privilege('service_role', format('public.%I', table_name), 'UPDATE')
      OR NOT has_table_privilege('service_role', format('public.%I', table_name), 'DELETE') THEN
      RAISE EXCEPTION 'SERVICE_ROLE_PRIVILEGES_MISSING_ON_%', table_name;
    END IF;
    IF has_table_privilege('anon', format('public.%I', table_name), 'SELECT')
      OR has_table_privilege('authenticated', format('public.%I', table_name), 'SELECT') THEN
      RAISE EXCEPTION 'DIRECT_CLIENT_READ_PRIVILEGE_PRESENT_ON_%', table_name;
    END IF;
  END LOOP;
END;
$$;
