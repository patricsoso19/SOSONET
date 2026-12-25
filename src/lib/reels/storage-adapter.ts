import "server-only";

export type ReelsStorageBackend = "json_local" | "postgres_pending_driver";

export interface ReelsStorageStatus {
  backend: ReelsStorageBackend;
  durableInServerless: boolean;
  databaseUrlConfigured: boolean;
  schemaPath: string;
  notes: string;
}

/**
 * Reports truthful persistence backend status for SosoNet Reels.
 *
 * The repository currently stores Reels records, engagement, analytics, and discovery
 * jobs in atomic JSON files under ./data (or SOSONET_DATA_DIR).
 *
 * A full PostgreSQL / Supabase / Neon schema is maintained in docs/database/schema.sql.
 * To enable durable serverless persistence on Netlify, set DATABASE_URL, apply the
 * schema migration, install a Postgres driver (e.g. `pg` or `@neondatabase/serverless`),
 * and bind the repository adapter here.
 */
export function getReelsStorageStatus(): ReelsStorageStatus {
  const hasDbUrl = Boolean(process.env.DATABASE_URL?.trim());
  if (hasDbUrl) {
    return {
      backend: "postgres_pending_driver",
      durableInServerless: false,
      databaseUrlConfigured: true,
      schemaPath: "docs/database/schema.sql",
      notes:
        "DATABASE_URL is configured, but no Postgres client driver is installed in package.json yet. " +
        "Local atomic JSON storage remains active until a driver adapter (e.g. pg / Supabase client) is wired.",
    };
  }
  return {
    backend: "json_local",
    durableInServerless: false,
    databaseUrlConfigured: false,
    schemaPath: "docs/database/schema.sql",
    notes:
      "Using local atomic JSON files under ./data (suitable for local development and tests, " +
      "NOT durable across Netlify serverless invocations). Configure DATABASE_URL and apply docs/database/schema.sql for production.",
  };
}
