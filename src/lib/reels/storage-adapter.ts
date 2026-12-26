import "server-only";

export type ReelsStorageBackend = "supabase_rest" | "json_local" | "unconfigured";

export interface ReelsStorageStatus {
  backend: ReelsStorageBackend;
  durableInServerless: boolean;
  databaseUrlConfigured: boolean;
  schemaPath: string;
  notes: string;
}

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") return null;
    return { url: parsed.toString().replace(/\/$/, ""), key };
  } catch {
    return null;
  }
}

async function supabaseDocumentRequest(pathname: string, init?: RequestInit): Promise<Response> {
  const config = getSupabaseConfig();
  if (!config) throw new Error("SUPABASE_STORAGE_NOT_CONFIGURED");
  const response = await fetch(`${config.url}/rest/v1/${pathname}`, {
    ...init,
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`SUPABASE_REELS_DOCUMENT_HTTP_${response.status}: ${detail.slice(0, 300)}`);
  }
  return response;
}

/** Reads a JSON document from Supabase; returns null when cloud storage is not configured or the key is absent. */
export async function readReelsDocument<T>(documentKey: string): Promise<T | null> {
  if (!getSupabaseConfig()) return null;
  const query = new URLSearchParams({
    select: "document_value",
    document_key: `eq.${documentKey}`,
    limit: "1",
  });
  const response = await supabaseDocumentRequest(`reel_storage_documents?${query.toString()}`);
  const rows = (await response.json()) as { document_value: T }[];
  return rows[0]?.document_value ?? null;
}

/** Writes a JSON document to Supabase; returns false when local JSON storage should be used instead. */
export async function writeReelsDocument<T>(documentKey: string, value: T): Promise<boolean> {
  if (!getSupabaseConfig()) return false;
  await supabaseDocumentRequest("reel_storage_documents?on_conflict=document_key", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      document_key: documentKey,
      document_value: value,
      updated_at: new Date().toISOString(),
    }),
  });
  return true;
}

export function getReelsStorageStatus(): ReelsStorageStatus {
  const supabaseConfigured = Boolean(getSupabaseConfig());
  if (supabaseConfigured) {
    return {
      backend: "supabase_rest",
      durableInServerless: true,
      databaseUrlConfigured: true,
      schemaPath: "docs/database/schema.sql",
      notes:
        "Reels videos, discovery jobs, and engagement documents use Supabase PostgREST for Reels catalog, discovery jobs, engagement, analytics, and viewer history with a server-only service-role key. " +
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
