import { NextRequest, NextResponse } from "next/server";
import { createSupabaseSignedDownload, getSupabaseMediaStorageConfig, supabaseMediaRequest } from "@/lib/media-acquisition/supabase-storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Row = Record<string, unknown>;
async function readOne<T extends Row>(table: string, query: URLSearchParams): Promise<T | null> {
  const response = await supabaseMediaRequest("/rest/v1/" + table + "?" + query.toString());
  if (!response.ok) throw new Error("SUPABASE_MEDIA_READ_HTTP_" + response.status);
  const rows = await response.json() as T[];
  return rows[0] ?? null;
}

function safeFilename(value: string, contentType: string): string {
  const normalized = value.normalize("NFKC").replace(/[\\\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 150);
  const mime = contentType.toLowerCase().split(";")[0]?.trim();
  const extension = mime === "video/webm" ? "webm" : mime === "video/x-matroska" ? "mkv" : mime === "video/quicktime" ? "mov" : mime === "video/mp4" ? "mp4" : "mp4";
  return (normalized || "sosonet-movie") + "." + extension;
}

export async function GET(_request: NextRequest, context: { params: Promise<{ assetId: string }> }) {
  const { assetId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(assetId)) {
    return NextResponse.json({ error: "Invalid media asset ID." }, { status: 400 });
  }
  const storageConfig = getSupabaseMediaStorageConfig();
  if (!storageConfig) {
    return NextResponse.json({ error: "SosoNet media storage is not configured.", code: "MEDIA_STORAGE_NOT_CONFIGURED" }, { status: 503 });
  }
  try {
    const assetQuery = new URLSearchParams({ select: "*", id: "eq." + assetId, limit: "1" });
    const asset = await readOne<Row>("media_assets", assetQuery);
    if (!asset || asset.download_enabled !== true || asset.playback_status !== "verified" || !["FULL_MOVIE", "FULL_EPISODE"].includes(String(asset.classification))) {
      return NextResponse.json({ error: "No verified downloadable full movie or episode is available.", code: "MEDIA_NOT_DOWNLOADABLE" }, { status: 404 });
    }
    const sourceId = String(asset.source_id ?? "");
    const licenseId = String(asset.license_id ?? "");
    const storageId = String(asset.storage_object_id ?? "");
    if (![sourceId, licenseId, storageId].every((value) => /^[0-9a-f-]{36}$/i.test(value))) {
      return NextResponse.json({ error: "Media asset relationships are invalid.", code: "MEDIA_RECORD_INVALID" }, { status: 409 });
    }
    const storageQuery = new URLSearchParams({ select: "*", id: "eq." + storageId, limit: "1" });
    const licenseQuery = new URLSearchParams({ select: "*", id: "eq." + licenseId, limit: "1" });
    const verificationQuery = new URLSearchParams({ select: "*", source_id: "eq." + sourceId, order: "verified_at.desc", limit: "1" });
    const sourceQuery = new URLSearchParams({ select: "*", id: "eq." + sourceId, limit: "1" });
    const [storage, license, verification, source] = await Promise.all([
      readOne<Row>("storage_objects", storageQuery), readOne<Row>("media_licenses", licenseQuery), readOne<Row>("media_verification_results", verificationQuery), readOne<Row>("media_sources", sourceQuery),
    ]);
    if (!storage || !license || !verification || !source || storage.source_id !== sourceId || license.source_id !== sourceId || storage.license_id !== licenseId) {
      return NextResponse.json({ error: "Media rights, storage, or verification evidence is incomplete.", code: "MEDIA_EVIDENCE_INCOMPLETE" }, { status: 409 });
    }
    const expiry = license.valid_until ? Date.parse(String(license.valid_until)) : null;
    const rightsValid = ["verified_download", "public_domain_verified"].includes(String(license.rights_status)) &&
      license.permits_download === true && license.permits_hosting === true && license.permits_redistribution === true &&
      Boolean(license.evidence_url) && Boolean(license.reviewed_at) && (expiry === null || (Number.isFinite(expiry) && expiry > Date.now()));
    const fileValid = storage.status === "verified" && storage.storage_provider === "supabase" && storage.bucket_name === storageConfig.bucket && String(storage.content_type ?? "").toLowerCase().startsWith("video/") && Number(storage.file_size_bytes) === Number(verification.file_size_bytes) && String(storage.checksum_sha256 ?? "").toLowerCase() === String(verification.checksum_sha256 ?? "").toLowerCase() &&
      verification.integrity_status === "passed" && verification.classification === asset.classification &&
      verification.has_video === true && Number(verification.file_size_bytes) > 0 && Number(verification.duration_seconds) > 0 &&
      /^[a-f0-9]{64}$/i.test(String(verification.checksum_sha256 ?? ""));
    if (!rightsValid) return NextResponse.json({ error: "Download rights are not currently verified.", code: "DOWNLOAD_RIGHTS_NOT_VERIFIED" }, { status: 403 });
    if (!fileValid) return NextResponse.json({ error: "Stored media failed the download verification gate.", code: "MEDIA_VERIFICATION_FAILED" }, { status: 409 });
    const objectKey = String(storage.object_key ?? "");
    const title = String(source.title ?? asset.catalog_key ?? "SosoNet movie");
    if (!objectKey || objectKey.startsWith("/") || objectKey.split("/").some((part) => !part || part === "." || part === "..")) {
      return NextResponse.json({ error: "Stored media object key is invalid.", code: "MEDIA_OBJECT_KEY_INVALID" }, { status: 409 });
    }
    const signedUrl = await createSupabaseSignedDownload({ objectKey, filename: safeFilename(title, String(storage.content_type ?? "video/mp4")), expiresInSeconds: 300 });
    const event = { media_asset_id: assetId, outcome: "authorized", bytes_sent: 0 };
    await supabaseMediaRequest("/rest/v1/download_events", { method: "POST", headers: { "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(event) }).catch(() => null);
    const response = NextResponse.redirect(signedUrl, 307);
    response.headers.set("Cache-Control", "no-store, private");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "MEDIA_DOWNLOAD_FAILED";
    const status = message === "SUPABASE_MEDIA_STORAGE_NOT_CONFIGURED" ? 503 : 502;
    return NextResponse.json({ error: "SosoNet could not prepare this download.", code: message.split(":")[0] }, { status });
  }
}