import "server-only";

import type { DiscoveredMovie, MovieLicenseKind, MovieSourceFile } from "./types";

const SEARCH_ENDPOINT = "https://archive.org/advancedsearch.php";
const METADATA_ENDPOINT = "https://archive.org/metadata/";
const VIDEO_EXTENSIONS = new Set(["mp4", "m4v", "webm", "mkv", "ogv", "mpeg", "mpg"]);
const MAX_FILE_BYTES = 1_500_000_000;
const MIN_FEATURE_RUNTIME_SECONDS = 20 * 60;

interface ArchiveSearchResponse {
  response?: { docs?: Array<{ identifier?: string; title?: string }>; numFound?: number; };
}
interface ArchiveMetadataResponse {
  metadata?: Record<string, unknown>;
  files?: Array<Record<string, unknown>>;
  d1?: string;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
function number(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number.parseFloat(String(value ?? ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}
function safeIdentifier(value: string): boolean {
  return /^[a-zA-Z0-9._-]{1,160}$/.test(value);
}
function classifyLicense(raw: string): MovieLicenseKind | null {
  const value = raw.toLowerCase();
  if (/creativecommons\.org\/publicdomain\/zero|creativecommons\.org\/licenses\/cc0/.test(value)) return "cc0";
  if (/creativecommons\.org\/publicdomain\/mark/.test(value)) return "public_domain";
  if (/creativecommons\.org\/licenses\/by-sa\//.test(value)) return "cc_by_sa";
  if (/creativecommons\.org\/licenses\/by-nd\//.test(value)) return "cc_by_nd";
  if (/creativecommons\.org\/licenses\/by\//.test(value)) return "cc_by";
  if (/creativecommons\.org\/licenses\/by-nc|creativecommons\.org\/licenses\/.*-nc|non.?commercial|all rights reserved/.test(value)) return null;
  if (/public domain|public-domain|no known copyright restrictions|us government work/.test(value)) return "public_domain";
  return null;
}
function extension(name: string): string {
  return name.split(".").pop()?.toLowerCase() ?? "";
}
function mimeFor(ext: string): string {
  return ({ mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", mkv: "video/x-matroska", ogv: "video/ogg", mpeg: "video/mpeg", mpg: "video/mpeg" })[ext] ?? "application/octet-stream";
}
function parseRuntime(raw: unknown): number | null {
  if (typeof raw === "number") return raw > 0 ? raw : null;
  const value = text(raw);
  if (!value) return null;
  const parts = value.split(":").map(Number);
  if (parts.some((part) => !Number.isFinite(part) || part < 0)) return null;
  if (parts.length === 3) return parts[0]! * 3600 + parts[1]! * 60 + parts[2]!;
  if (parts.length === 2) return parts[0]! * 60 + parts[1]!;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

async function archiveJson<T>(url: URL): Promise<T> {
  const response = await fetch(url, {
    headers: { "User-Agent": "SosoNetAuthorizedMovieLibrary/1.0 (rights-respecting catalog ingestion)" },
    signal: AbortSignal.timeout(25_000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`INTERNET_ARCHIVE_HTTP_${response.status}`);
  return response.json() as Promise<T>;
}

export async function discoverInternetArchiveMovies(options: {
  query?: string;
  page?: number;
  rows?: number;
} = {}): Promise<{ page: number; total: number; movies: DiscoveredMovie[] }> {
  const page = Math.max(1, Math.min(10_000, Math.floor(options.page ?? 1)));
  const rows = Math.max(1, Math.min(50, Math.floor(options.rows ?? 20)));
  const queryText = (options.query ?? "feature film").trim().slice(0, 100);
  const q = `mediatype:movies AND (${queryText.replace(/[+\-!(){}\[\]^"~*?:\\/]/g, " ")} )`;
  const searchUrl = new URL(SEARCH_ENDPOINT);
  searchUrl.search = new URLSearchParams({
    q,
    fl: "identifier,title",
    sort: "downloads desc",
    rows: String(rows),
    page: String(page),
    output: "json",
  }).toString();
  const search = await archiveJson<ArchiveSearchResponse>(searchUrl);
  const docs = search.response?.docs ?? [];
  const movies: DiscoveredMovie[] = [];

  // Metadata requests are deliberately sequential to respect the source service.
  for (const doc of docs) {
    const id = text(doc.identifier);
    if (!safeIdentifier(id)) continue;
    const metadata = await archiveJson<ArchiveMetadataResponse>(new URL(encodeURIComponent(id), METADATA_ENDPOINT));
    const meta = metadata.metadata ?? {};
    const licenseUrl = text(meta.licenseurl) || text(meta.license) || text(meta.rights);
    const licenseKind = classifyLicense(licenseUrl);
    if (!licenseKind) continue;

    const files: MovieSourceFile[] = [];
    for (const file of metadata.files ?? []) {
      const name = text(file.name);
      const ext = extension(name);
      const format = text(file.format);
      const sizeBytes = number(file.size);
      const runtimeSeconds = parseRuntime(file.length) ?? parseRuntime(meta.runtime);
      const isVideo = VIDEO_EXTENSIONS.has(ext) && /mpeg-4|mpeg4|matroska|webm|ogg video|mpeg|video/i.test(format);
      if (!isVideo || !sizeBytes || sizeBytes > MAX_FILE_BYTES || !runtimeSeconds || runtimeSeconds < MIN_FEATURE_RUNTIME_SECONDS) continue;
      const safeName = name.split("/").map(encodeURIComponent).join("/");
      files.push({
        name, format, sizeBytes, durationSeconds: runtimeSeconds,
        downloadUrl: `https://archive.org/download/${encodeURIComponent(id)}/${safeName}`,
        mimeType: mimeFor(ext),
      });
    }
    if (!files.length) continue;
    const date = text(meta.year) || text(meta.date);
    const yearMatch = date.match(/\b(18|19|20)\d{2}\b/);
    movies.push({
      source: "internet_archive",
      sourceId: id,
      sourcePageUrl: `https://archive.org/details/${encodeURIComponent(id)}`,
      title: text(meta.title) || text(doc.title) || id,
      description: text(meta.description),
      year: yearMatch ? Number(yearMatch[0]) : null,
      runtimeSeconds: files[0]?.durationSeconds ?? null,
      creator: text(meta.creator) || null,
      country: text(meta.country) || null,
      licenseUrl,
      licenseKind,
      files: files.sort((a, b) => b.sizeBytes - a.sizeBytes),
    });
  }
  return { page, total: search.response?.numFound ?? 0, movies };
}
