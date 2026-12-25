import type { ManagedTitle } from "@/lib/catalog/types";
import { managedTitleToSummary } from "@/lib/catalog/types";
import type { MediaSummary, SearchResultItem } from "@/lib/media-provider/types";

export function getSearchItemKey(item: SearchResultItem): string {
  if (item.mediaType === "person") return `person-${item.id}`;
  return item.href ?? `${item.mediaType}-${item.id}`;
}

export function getSearchItemTitle(item: SearchResultItem): string {
  return item.mediaType === "person" ? item.name : item.title;
}

function normalizeForMatch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Bounded Levenshtein edit distance for spelling tolerance on short-to-medium titles/tokens.
 */
export function editDistance(a: string, b: string, maxDist = 2): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const curr = [i];
    let minInRow = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(
        (prev[j] ?? maxDist + 1) + 1,
        (curr[j - 1] ?? maxDist + 1) + 1,
        (prev[j - 1] ?? maxDist + 1) + cost,
      );
      curr.push(val);
      if (val < minInRow) minInRow = val;
    }
    if (minInRow > maxDist) return maxDist + 1;
    prev = curr;
  }
  return prev[b.length] ?? maxDist + 1;
}

export function isFuzzyMatch(candidateTitle: string, rawQuery: string): boolean {
  const title = normalizeForMatch(candidateTitle);
  const query = normalizeForMatch(rawQuery);
  if (!query || !title) return false;
  if (title.includes(query)) return true;

  const queryTokens = query.split(" ").filter((t) => t.length >= 2);
  const titleTokens = title.split(" ").filter(Boolean);
  if (queryTokens.length === 0 || titleTokens.length === 0) return false;

  return queryTokens.every((qt) => {
    const maxDist = qt.length >= 7 ? 2 : qt.length >= 4 ? 1 : 0;
    return titleTokens.some(
      (tt) =>
        tt.startsWith(qt) ||
        (maxDist > 0 && editDistance(qt, tt, maxDist) <= maxDist) ||
        (maxDist > 0 && tt.length > qt.length && editDistance(qt, tt.slice(0, qt.length), maxDist) <= maxDist),
    );
  });
}

export function computeTitleMatchScore(item: SearchResultItem, rawQuery: string): number {
  const q = rawQuery.trim().toLowerCase();
  const qNorm = normalizeForMatch(rawQuery);
  if (!q) return 0;

  const title = getSearchItemTitle(item).trim().toLowerCase();
  const titleNorm = normalizeForMatch(title);
  const original =
    item.mediaType === "person" ? "" : (item.originalTitle ?? "").trim().toLowerCase();

  let score = 0;

  if (title === q || (qNorm && titleNorm === qNorm)) score += 1000;
  else if (original && original === q) score += 920;
  else if (title.startsWith(q) || (qNorm && titleNorm.startsWith(qNorm))) score += 750;
  else if (original && original.startsWith(q)) score += 680;
  else if (new RegExp(`\\b${escapeRegex(q)}`, "i").test(title)) score += 520;
  else if (title.includes(q) || (qNorm && titleNorm.includes(qNorm))) score += 380;
  else if (original && original.includes(q)) score += 300;
  else if (isFuzzyMatch(title, rawQuery)) score += 220;

  // Prefer movies & TV shows over people in autocomplete
  if (item.mediaType === "movie" || item.mediaType === "tv") {
    score += 40;
    score += Math.min(25, Math.log10((item.popularity || 0) + 1) * 10);
    score += Math.min(10, item.rating || 0);
  } else {
    score += Math.min(15, Math.log10((item.popularity || 0) + 1) * 6);
  }

  return score;
}

export function dedupeAndRankSearchResults(
  items: SearchResultItem[],
  query: string,
): SearchResultItem[] {
  const seen = new Set<string>();
  const unique: SearchResultItem[] = [];

  for (const item of items) {
    const key = getSearchItemKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }

  return unique.sort(
    (a, b) => computeTitleMatchScore(b, query) - computeTitleMatchScore(a, query),
  );
}

export function filterLocalCatalogByQuery(
  entries: ManagedTitle[],
  query: string,
  type: "all" | "movie" | "tv" | "person",
): MediaSummary[] {
  if (type === "person") return [];
  const q = query.trim();
  if (!q) return [];

  return entries
    .filter((entry) => entry.availabilityStatus !== "draft")
    .filter((entry) => (type === "all" ? true : entry.mediaType === type))
    .filter((entry) => isFuzzyMatch(entry.title, q))
    .map(managedTitleToSummary);
}

export interface HighlightSegment {
  text: string;
  match: boolean;
}

/**
 * Splits a title into plain and highlighted segments matching the user's query.
 */
export function splitTitleForHighlight(title: string, rawQuery: string): HighlightSegment[] {
  const query = rawQuery.trim();
  if (!query || !title) return [{ text: title, match: false }];

  const tokens = Array.from(
    new Set(
      query
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2),
    ),
  ).sort((a, b) => b.length - a.length);

  if (tokens.length === 0) return [{ text: title, match: false }];

  const pattern = new RegExp(`(${tokens.map(escapeRegex).join("|")})`, "ig");
  const parts = title.split(pattern).filter((p) => p.length > 0);
  const lowerTokens = new Set(tokens.map((t) => t.toLowerCase()));

  return parts.map((part) => ({
    text: part,
    match: lowerTokens.has(part.toLowerCase()),
  }));
}
