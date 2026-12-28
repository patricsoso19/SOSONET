import "server-only";

export interface SupabaseMediaStorageConfig { url: string; serviceRoleKey: string; bucket: string }

export function getSupabaseMediaStorageConfig(): SupabaseMediaStorageConfig | null {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const bucket = process.env.SUPABASE_MEDIA_BUCKET?.trim();
  if (!url || !serviceRoleKey || !bucket) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") return null;
    if (!/^[a-z0-9][a-z0-9._-]{1,62}$/i.test(bucket)) return null;
    return { url: parsed.toString().replace(/\/$/, ""), serviceRoleKey, bucket };
  } catch { return null; }
}

export async function supabaseMediaRequest(path: string, init: RequestInit = {}): Promise<Response> {
  const config = getSupabaseMediaStorageConfig();
  if (!config) throw new Error("SUPABASE_MEDIA_STORAGE_NOT_CONFIGURED");
  const response = await fetch(config.url + path, {
    ...init, cache: "no-store",
    headers: { apikey: config.serviceRoleKey, Authorization: "Bearer " + config.serviceRoleKey, ...(init.headers ?? {}) },
    signal: init.signal ?? AbortSignal.timeout(15_000),
  });
  return response;
}

export async function createSupabaseSignedDownload(input: { objectKey: string; filename: string; expiresInSeconds?: number }): Promise<string> {
  const config = getSupabaseMediaStorageConfig();
  if (!config) throw new Error("SUPABASE_MEDIA_STORAGE_NOT_CONFIGURED");
  const safeSegments = input.objectKey.split("/").filter(Boolean);
  if (!safeSegments.length || safeSegments.some((segment) => segment === "." || segment === ".." || /[\\\\\u0000-\u001f]/.test(segment))) {
    throw new Error("INVALID_MEDIA_OBJECT_KEY");
  }
  const objectPath = safeSegments.map(encodeURIComponent).join("/");
  const endpoint = config.url + "/storage/v1/object/sign/" + encodeURIComponent(config.bucket) + "/" + objectPath;
  const response = await supabaseMediaRequest(endpoint.replace(config.url, ""), {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn: input.expiresInSeconds ?? 300, download: input.filename }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error("SUPABASE_SIGNED_DOWNLOAD_HTTP_" + response.status + ": " + detail.slice(0, 240));
  }
  const payload = await response.json() as { signedURL?: string; signedUrl?: string };
  const signed = payload.signedURL ?? payload.signedUrl;
  if (!signed) throw new Error("SUPABASE_SIGNED_DOWNLOAD_URL_MISSING");
  const signedPath = signed.startsWith("/object/") ? "/storage/v1" + signed : signed;
  return new URL(signedPath, config.url + "/").toString();
}
/** Return only a catalog-linked asset that the database has already marked as verified and downloadable. */
export async function findDownloadableMediaAssetId(catalogKey: string): Promise<string | null> {
  if (!getSupabaseMediaStorageConfig() || !catalogKey || catalogKey.length > 180) return null;
  const query = new URLSearchParams({ select: "id", catalog_key: "eq." + catalogKey, download_enabled: "eq.true", playback_status: "eq.verified", limit: "1" });
  try {
    const response = await supabaseMediaRequest("/rest/v1/media_assets?" + query.toString());
    if (!response.ok) return null;
    const rows = await response.json() as Array<{ id?: string }>;
    const id = rows[0]?.id;
    return id && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) ? id : null;
  } catch { return null; }
}

export async function createSupabaseSignedStream(input: { objectKey: string; expiresInSeconds?: number }): Promise<string> {
  const config = getSupabaseMediaStorageConfig();
  if (!config) throw new Error("SUPABASE_MEDIA_STORAGE_NOT_CONFIGURED");
  const safeSegments = input.objectKey.split("/").filter(Boolean);
  if (!safeSegments.length || safeSegments.some((segment) => segment === "." || segment === ".." || /[\\\\\u0000-\u001f]/.test(segment))) throw new Error("INVALID_MEDIA_OBJECT_KEY");
  const objectPath = safeSegments.map(encodeURIComponent).join("/");
  const response = await supabaseMediaRequest("/storage/v1/object/sign/" + encodeURIComponent(config.bucket) + "/" + objectPath, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn: input.expiresInSeconds ?? 300 }),
  });
  if (!response.ok) throw new Error("SUPABASE_SIGNED_STREAM_HTTP_" + response.status);
  const payload = await response.json() as { signedURL?: string; signedUrl?: string };
  const signed = payload.signedURL ?? payload.signedUrl;
  if (!signed) throw new Error("SUPABASE_SIGNED_STREAM_URL_MISSING");
  return new URL(signed.startsWith("/object/") ? "/storage/v1" + signed : signed, config.url + "/").toString();
}