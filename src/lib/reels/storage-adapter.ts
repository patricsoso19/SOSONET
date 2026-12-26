import "server-only";

export type ReelsStorageBackend = "supabase_rest" | "json_local" | "unconfigured";

export interface ReelsStorageStatus {
  backend: ReelsStorageBackend;
  durableInServerless: boolean;
  databaseUrlConfigured: boolean;
  schemaPath: string;
  notes: string;
}

export function getReelsStorageStatus(): ReelsStorageStatus {
  const supabaseConfigured = Boolean(
    process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
  if (supabaseConfigured) {
    return {
      backend: "supabase_rest",
      durableInServerless: true,
      databaseUrlConfigured: true,
      schemaPath: "docs/database/schema.sql",
      notes:
        "Reels video catalog uses the Supabase PostgREST API with a server-only service-role key. " +
        "Apply docs/database/schema.sql before enabling production writes.",
    };
  }

  return {
    backend: "json_local",
    durableInServerless: false,
    databaseUrlConfigured: Boolean(process.env.DATABASE_URL?.trim()),
    schemaPath: "docs/database/schema.sql",
    notes:
      "Using local atomic JSON files under ./data. This is suitable for local development only and is not durable on Netlify serverless hosting. " +
      "Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, then apply docs/database/schema.sql.",
  };
}
