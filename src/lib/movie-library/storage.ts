import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { Transform } from "node:stream";
import type { DiscoveredMovie, MovieSourceFile, StoredMovieAsset } from "./types";

function config() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const bucket = process.env.MOVIE_STORAGE_BUCKET?.trim() || "sosonet-movies";
  if (!url || !key) throw new Error("MOVIE_STORAGE_NOT_CONFIGURED");
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") throw new Error("MOVIE_STORAGE_REQUIRES_HTTPS");
  return { base: parsed.toString().replace(/\/$/, ""), key, bucket };
}

async function assertSourceFile(file: MovieSourceFile): Promise<void> {
  const url = new URL(file.downloadUrl);
  if (url.protocol !== "https:" || (url.hostname !== "archive.org" && !url.hostname.endsWith(".archive.org"))) {
    throw new Error("SOURCE_HOST_NOT_ALLOWED");
  }
  const response = await fetch(file.downloadUrl, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`SOURCE_FILE_UNAVAILABLE_${response.status}`);
  const finalHost = new URL(response.url).hostname.toLowerCase();
  if (new URL(response.url).protocol !== "https:" || (finalHost !== "archive.org" && !finalHost.endsWith(".archive.org"))) throw new Error("SOURCE_REDIRECT_HOST_NOT_ALLOWED");
  const length = Number(response.headers.get("content-length") || 0);
  if (!length || length !== file.sizeBytes) throw new Error("SOURCE_FILE_SIZE_MISMATCH");
  const type = (response.headers.get("content-type") || "").toLowerCase();
  if (!type.startsWith("video/") && !type.includes("octet-stream")) throw new Error("SOURCE_IS_NOT_VIDEO");
}

export async function storeAuthorizedMovie(movie: DiscoveredMovie, file: MovieSourceFile): Promise<StoredMovieAsset> {
  const { base, key, bucket } = config();
  await assertSourceFile(file);
  const source = await fetch(file.downloadUrl, { redirect: "follow", signal: AbortSignal.timeout(30 * 60_000) });
  if (!source.ok || !source.body) throw new Error(`SOURCE_DOWNLOAD_FAILED_${source.status}`);
  const finalHost = new URL(source.url).hostname.toLowerCase();
  if (new URL(source.url).protocol !== "https:" || (finalHost !== "archive.org" && !finalHost.endsWith(".archive.org"))) throw new Error("SOURCE_REDIRECT_HOST_NOT_ALLOWED");
  const declared = Number(source.headers.get("content-length") || 0);
  if (!declared || declared !== file.sizeBytes) throw new Error("DOWNLOAD_LENGTH_MISMATCH");

  const digest = createHash("sha256");
  let bytes = 0;
  const verifier = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      bytes += chunk.length;
      digest.update(chunk);
      callback(null, chunk);
    },
  });
  const { Readable } = await import("node:stream");
  const stream = Readable.fromWeb(source.body as import("node:stream/web").ReadableStream<Uint8Array>).pipe(verifier);
  const objectName = `${movie.sourceId}/${file.name.split("/").map((part) => part.replace(/[^a-zA-Z0-9._-]/g, "_")).join("_")}`;
  const objectPath = objectName.slice(0, 900);
  const uploadUrl = `${base}/storage/v1/object/${encodeURIComponent(bucket)}/${objectPath.split("/").map(encodeURIComponent).join("/")}`;
  const upload = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": file.mimeType,
      "x-upsert": "true",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
    body: stream as unknown as BodyInit,
    // Node's fetch requires half-duplex when the request body is a stream.
    duplex: "half",
    signal: AbortSignal.timeout(30 * 60_000),
  } as RequestInit & { duplex: "half" });
  if (!upload.ok) {
    const detail = await upload.text().catch(() => "");
    throw new Error(`OBJECT_STORAGE_UPLOAD_${upload.status}: ${detail.slice(0, 240)}`);
  }
  if (bytes !== file.sizeBytes) throw new Error("STORED_FILE_SIZE_MISMATCH");
  const sha256 = digest.digest("hex");
  const playbackUrl = `${base}/storage/v1/object/public/${encodeURIComponent(bucket)}/${objectPath.split("/").map(encodeURIComponent).join("/")}`;
  const readback = await fetch(playbackUrl, { signal: AbortSignal.timeout(30 * 60_000), cache: "no-store" });
  if (!readback.ok || !readback.body) throw new Error(`STORAGE_READBACK_FAILED_${readback.status}`);
  const readbackHash = createHash("sha256");
  let readbackBytes = 0;
  for await (const chunk of Readable.fromWeb(readback.body as import("node:stream/web").ReadableStream<Uint8Array>)) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    readbackBytes += buffer.length;
    readbackHash.update(buffer);
  }
  if (readbackBytes !== bytes || readbackHash.digest("hex") !== sha256) {
    throw new Error("STORAGE_READBACK_CHECKSUM_MISMATCH");
  }
  const id = randomUUID();
  const verifiedAt = new Date().toISOString();
  return {
    id, source: movie.source, sourceId: movie.sourceId, title: movie.title,
    sourcePageUrl: movie.sourcePageUrl, licenseUrl: movie.licenseUrl, licenseKind: movie.licenseKind,
    sourceFileName: file.name, mimeType: file.mimeType, sizeBytes: bytes, sha256,
    storageBucket: bucket, storagePath: objectPath, playbackUrl, downloadUrl: `${playbackUrl}?download=${encodeURIComponent(file.name.split("/").pop() || movie.title)}`,
    status: "stored", verifiedAt,
  };
}
