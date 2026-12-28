import { NextRequest, NextResponse } from "next/server";
import { createSupabaseSignedStream, getSupabaseMediaStorageConfig, supabaseMediaRequest } from "@/lib/media-acquisition/supabase-storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Row = Record<string, unknown>;
async function readOne<T extends Row>(table: string, query: URLSearchParams): Promise<T | null> {
  const response = await supabaseMediaRequest("/rest/v1/" + table + "?" + query.toString());
  if (!response.ok) throw new Error("SUPABASE_MEDIA_READ_HTTP_" + response.status);
  const rows = await response.json() as T[];
  return rows[0] ?? null;
}

export async function GET(_request: NextRequest, context: { params: Promise<{ assetId: string }> }) {
  const { assetId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(assetId)) return NextResponse.json({ error: "Invalid media asset ID." }, { status: 400 });
  const storageConfig = getSupabaseMediaStorageConfig();
  if (!storageConfig) return NextResponse.json({ error: "SosoNet media storage is not configured.", code: "MEDIA_STORAGE_NOT_CONFIGURED" }, { status: 503 });
  try {
    const asset = await readOne<Row>("media_assets", new URLSearchParams({ select: "*", id: "eq." + assetId, limit: "1" }));
    if (!asset || asset.watch_enabled !== true || asset.playback_status !== "verified" || !["FULL_MOVIE", "FULL_EPISODE"].includes(String(asset.classification))) return NextResponse.json({ error: "No verified full movie or episode is available for playback.", code: "MEDIA_NOT_STREAMABLE" }, { status: 404 });
    const sourceId = String(asset.source_id ?? ""), licenseId = String(asset.license_id ?? ""), storageId = String(asset.storage_object_id ?? "");
    if (![sourceId, licenseId, storageId].every((value) => /^[0-9a-f-]{36}$/i.test(value))) return NextResponse.json({ error: "Media asset relationships are invalid." }, { status: 409 });
    const [storage, license, verification] = await Promise.all([
      readOne<Row>("storage_objects", new URLSearchParams({ select: "*", id: "eq." + storageId, limit: "1" })),
      readOne<Row>("media_licenses", new URLSearchParams({ select: "*", id: "eq." + licenseId, limit: "1" })),
      readOne<Row>("media_verification_results", new URLSearchParams({ select: "*", source_id: "eq." + sourceId, order: "verified_at.desc", limit: "1" })),
    ]);
    if (!storage || !license || !verification || storage.source_id !== sourceId || license.source_id !== sourceId || storage.license_id !== licenseId) return NextResponse.json({ error: "Media rights, storage, or verification evidence is incomplete." }, { status: 409 });
    const expiry = license.valid_until ? Date.parse(String(license.valid_until)) : null;
    const rightsValid = ["verified_download", "verified_stream_only", "public_domain_verified"].includes(String(license.rights_status)) && license.permits_hosting === true && Boolean(license.evidence_url) && Boolean(license.reviewed_at) && (expiry === null || (Number.isFinite(expiry) && expiry > Date.now()));
    const fileValid = storage.status === "verified" && storage.storage_provider === "supabase" && storage.bucket_name === storageConfig.bucket && String(storage.content_type ?? "").toLowerCase().startsWith("video/") && Number(storage.file_size_bytes) === Number(verification.file_size_bytes) && String(storage.checksum_sha256 ?? "").toLowerCase() === String(verification.checksum_sha256 ?? "").toLowerCase() && verification.integrity_status === "passed" && verification.classification === asset.classification && verification.has_video === true && Number(verification.file_size_bytes) > 0 && Number(verification.duration_seconds) > 0 && /^[a-f0-9]{64}$/i.test(String(verification.checksum_sha256 ?? ""));
    if (!rightsValid) return NextResponse.json({ error: "Streaming/hosting rights are not currently verified." }, { status: 403 });
    if (!fileValid) return NextResponse.json({ error: "Stored media failed playback verification." }, { status: 409 });
    const objectKey = String(storage.object_key ?? "");
    if (!objectKey || objectKey.startsWith("/") || objectKey.split("/").some((part) => !part || part === "." || part === "..")) return NextResponse.json({ error: "Stored media object key is invalid." }, { status: 409 });
    const signedUrl = await createSupabaseSignedStream({ objectKey, expiresInSeconds: 300 });
    const response = NextResponse.redirect(signedUrl, 307);
    response.headers.set("Cache-Control", "no-store, private");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "MEDIA_STREAM_FAILED";
    return NextResponse.json({ error: "SosoNet could not prepare playback.", code: message.split(":")[0] }, { status: 502 });
  }
}