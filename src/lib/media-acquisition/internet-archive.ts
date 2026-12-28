import "server-only";

export interface InternetArchiveCandidate {
  provider: "internet_archive";
  identifier: string;
  title: string;
  year: number | null;
  creator: string | null;
  runtime: string | null;
  licenseUrl: string | null;
  detailsUrl: string;
  reviewStatus: "candidate_only";
  warning: "Archive presence and a license metadata field do not independently prove redistribution rights."; 
}

interface ArchiveSearchResponse {
  response?: {
    numFound?: number;
    docs?: Array<{ identifier?: string; title?: string; year?: string | number; creator?: string | string[]; runtime?: string | number; licenseurl?: string }>;
  };
}

function escapeArchiveQuery(value: string): string {
  return value.replace(/[\\{}\[\]^"~*?:!()]/g, " ").replace(/\s+/g, " ").trim();
}

/** Metadata-only candidate discovery. It never downloads media or infers redistribution rights. */
export async function searchInternetArchiveCandidates(input: { title: string; year?: number | null; limit?: number }): Promise<{ total: number; candidates: InternetArchiveCandidate[] }> {
  const title = escapeArchiveQuery(input.title);
  if (title.length < 2 || title.length > 180) throw new Error("INVALID_MEDIA_SEARCH_TITLE");
  const limit = Math.min(25, Math.max(1, Math.trunc(input.limit ?? 10)));
  const terms = ["mediatype:movies", 'title:("' + title + '")'];
  if (input.year && input.year >= 1888 && input.year <= 2100) terms.push("year:" + input.year);
  const params = new URLSearchParams();
  params.set("q", terms.join(" AND "));
  for (const field of ["identifier", "title", "year", "creator", "runtime", "licenseurl"]) params.append("fl[]", field);
  params.set("rows", String(limit));
  params.set("page", "1");
  params.set("output", "json");
  const response = await fetch("https://archive.org/advancedsearch.php?" + params.toString(), { headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("INTERNET_ARCHIVE_SEARCH_HTTP_" + response.status);
  const payload = (await response.json()) as ArchiveSearchResponse;
  const docs = payload.response?.docs ?? [];
  const candidates = docs.filter((doc): doc is typeof doc & { identifier: string; title: string } => Boolean(doc.identifier?.trim() && doc.title?.trim())).map((doc) => ({
    provider: "internet_archive" as const, identifier: doc.identifier, title: doc.title,
    year: typeof doc.year === "number" ? doc.year : Number.isFinite(Number(doc.year)) ? Number(doc.year) : null,
    creator: Array.isArray(doc.creator) ? doc.creator.join(", ") : doc.creator ?? null,
    runtime: doc.runtime == null ? null : String(doc.runtime), licenseUrl: doc.licenseurl ?? null,
    detailsUrl: "https://archive.org/details/" + encodeURIComponent(doc.identifier),
    reviewStatus: "candidate_only" as const,
    warning: "Archive presence and a license metadata field do not independently prove redistribution rights." as const,
  }));
  return { total: payload.response?.numFound ?? candidates.length, candidates };
}