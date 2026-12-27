import type { MediaSummary, MediaType } from "@/lib/media-provider/types";

const INDIA_LANGUAGES = new Set(["hi", "ta", "te", "ml", "kn", "bn", "pa", "gu", "mr"]);
const WESTERN_MARKETS = new Set(["US", "GB", "CA", "AU", "NZ", "IE"]);

export function isIndianProduction(item: MediaSummary): boolean {
  const language = item.originalLanguage?.toLowerCase() ?? "";
  const countries = (item.originCountry ?? []).map((country) => country.toUpperCase());
  return countries.length > 0 ? countries.includes("IN") : INDIA_LANGUAGES.has(language);
}

export function isHollywoodProduction(item: MediaSummary): boolean {
  if (isIndianProduction(item)) return false;
  const language = item.originalLanguage?.toLowerCase() ?? "";
  const countries = (item.originCountry ?? []).map((country) => country.toUpperCase());
  return countries.length > 0
    ? countries.some((country) => WESTERN_MARKETS.has(country))
    : language === "en";
}

export function isMainstreamAnimation(item: MediaSummary): boolean {
  if (isIndianProduction(item) || !item.genreIds.includes(16)) return false;
  const language = item.originalLanguage?.toLowerCase() ?? "";
  const countries = (item.originCountry ?? []).map((country) => country.toUpperCase());
  return language !== "ja" && !countries.includes("JP");
}

function audienceScore(item: MediaSummary): number {
  const rating = Math.max(0, Math.min(10, item.rating || 0));
  const votes = Math.max(0, item.voteCount || 0);
  const popularity = Math.max(0, item.popularity || 0);
  return rating * 100 + Math.log10(votes + 1) * 18 + Math.log10(popularity + 1) * 12;
}

type CurationBucket = "hollywood" | "animation" | "other" | "india";

function getBucket(item: MediaSummary, type: MediaType): CurationBucket {
  if (isIndianProduction(item)) return "india";
  if (type === "movie" && isMainstreamAnimation(item)) return "animation";
  if (isHollywoodProduction(item)) return "hollywood";
  return "other";
}

function interleaveYear(items: MediaSummary[], type: MediaType): MediaSummary[] {
  const buckets: Record<CurationBucket, MediaSummary[]> = {
    hollywood: [],
    animation: [],
    other: [],
    india: [],
  };
  for (const item of items) buckets[getBucket(item, type)].push(item);
  for (const bucket of Object.values(buckets)) {
    bucket.sort((a, b) => audienceScore(b) - audienceScore(a));
  }

  const pattern: CurationBucket[] =
    type === "movie"
      ? ["hollywood", "animation", "hollywood", "other", "hollywood", "animation", "other"]
      : ["hollywood", "other", "hollywood", "other"];
  const result: MediaSummary[] = [];
  while (buckets.hollywood.length + buckets.animation.length + buckets.other.length > 0) {
    for (const bucket of pattern) {
      const next = buckets[bucket].shift();
      if (next) result.push(next);
    }
  }
  // Indian productions remain searchable and available lower in the catalogue.
  result.push(...buckets.india);
  return result;
}

/** Newest release year first; within each year mix high-interest Hollywood,
 * mainstream animation and other international titles. Indian titles remain available lower down. */
export function rankYearlyCatalogItems(items: MediaSummary[], type: MediaType): MediaSummary[] {
  const byYear = new Map<string, MediaSummary[]>();
  for (const item of items) {
    const year = item.releaseDate?.slice(0, 4) ?? "Unknown";
    const bucket = byYear.get(year) ?? [];
    bucket.push(item);
    byYear.set(year, bucket);
  }
  const years = [...byYear.keys()].sort((a, b) => {
    if (a === "Unknown") return 1;
    if (b === "Unknown") return -1;
    return Number(b) - Number(a);
  });
  return years.flatMap((year) => interleaveYear(byYear.get(year) ?? [], type));
}

/** Homepage shelf containing Hollywood productions and mainstream (non-anime) animation. */
export function rankHollywoodAnimationSpotlight(items: MediaSummary[], limit = 14): MediaSummary[] {
  const eligible = items.filter(
    (item) => !isIndianProduction(item) && (isHollywoodProduction(item) || isMainstreamAnimation(item)),
  );
  return rankYearlyCatalogItems(eligible, "movie").slice(0, limit);
}
