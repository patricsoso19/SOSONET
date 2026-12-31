import "server-only";

import type { StoredMovieAsset } from "./types";

interface MovieAssetRow {
  id: string; source: "internet_archive"; source_id: string; title: string;
  source_page_url: string; license_url: string; license_kind: StoredMovieAsset["licenseKind"];
  source_file_name: string; mime_type: string; size_bytes: number; sha256: string;
  storage_bucket: string; storage_path: string; playback_url: string; download_url: string;
  status: "stored"; verified_at: string;
}
function mapAsset(row: MovieAssetRow): StoredMovieAsset {
  return {
    id: row.id, source: row.source, sourceId: row.source_id, title: row.title,
    sourcePageUrl: row.source_page_url, licenseUrl: row.license_url, licenseKind: row.license_kind,
    sourceFileName: row.source_file_name, mimeType: row.mime_type, sizeBytes: Number(row.size_bytes),
    sha256: row.sha256, storageBucket: row.storage_bucket, storagePath: row.storage_path,
    playbackUrl: row.playback_url, downloadUrl: row.download_url, status: row.status, verifiedAt: row.verified_at,
  };
}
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
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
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
  const rows = await response.json() as MovieAssetRow[];
  return rows[0] ? mapAsset(rows[0]) : null;
}
export async function listStoredMovieAssets(limit = 100): Promise<StoredMovieAsset[]> {
  const query = new URLSearchParams({ select: "*", status: "eq.stored", order: "verified_at.desc", limit: String(Math.max(1, Math.min(200, limit))) });
  const response = await request(`sosonet_movie_assets?${query}`);
  const rows = await response.json() as MovieAssetRow[];
  return rows.map(mapAsset);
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
      playback_url: asset.playbackUrl, download_url: asset.downloadUrl, status: asset.status, verified_at: asset.verifiedAt,
    }),
  });
}
export async function getMovieLibraryCounts(): Promise<{ stored: number; totalBytes: number }> {
  const response = await request("sosonet_movie_assets?select=size_bytes&status=eq.stored");
  const rows = await response.json() as Array<{ size_bytes: number }>;
  return { stored: rows.length, totalBytes: rows.reduce((sum, row) => sum + Number(row.size_bytes || 0), 0) };
}
