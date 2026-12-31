import "server-only";

import type { StoredMovieAsset } from "./types";

function getConfig() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) throw new Error("MOVIE_DATABASE_NOT_CONFIGURED");
  return { base: url.replace(/\/$/, ""), key };
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const { base, key } = getConfig();
  const response = await fetch(`${base}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`MOVIE_DATABASE_HTTP_${response.status}: ${detail.slice(0, 300)}`);
  }
  return response;
}

export async function findStoredMovieAsset(sourceId: string): Promise<StoredMovieAsset | null> {
  const query = new URLSearchParams({ select: "*", source_id: `eq.${sourceId}`, status: "eq.stored", limit: "1" });
  const response = await request(`sosonet_movie_assets?${query}`);
  const rows = await response.json() as StoredMovieAsset[];
  return rows[0] ?? null;
}

export async function saveStoredMovieAsset(asset: StoredMovieAsset): Promise<void> {
  await request("sosonet_movie_assets?on_conflict=source,source_id", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify({
      id: asset.id, source: asset.source, source_id: asset.sourceId, title: asset.title,
      source_page_url: asset.sourcePageUrl, license_url: asset.licenseUrl, license_kind: asset.licenseKind,
      source_file_name: asset.sourceFileName, mime_type: asset.mimeType, size_bytes: asset.sizeBytes,
      sha256: asset.sha256, storage_bucket: asset.storageBucket, storage_path: asset.storagePath,
      playback_url: asset.playbackUrl, download_url: asset.downloadUrl, status: asset.status,
      verified_at: asset.verifiedAt,
    }),
  });
}

export async function getMovieLibraryCounts(): Promise<{ stored: number; totalBytes: number }> {
  const response = await request("sosonet_movie_assets?select=size_bytes&status=eq.stored");
  const rows = await response.json() as Array<{ size_bytes: number }>;
  return { stored: rows.length, totalBytes: rows.reduce((sum, row) => sum + Number(row.size_bytes || 0), 0) };
}
