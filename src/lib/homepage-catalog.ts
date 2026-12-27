import { extractYouTubeKey, isReleased2026OrLater } from "@/lib/format";
import type { ManagedTitle } from "@/lib/catalog/types";
import type {
  MediaSummary,
  ReleaseAvailabilityInfo,
  VideoItem,
} from "@/lib/media-provider/types";
import {
  isHollywoodProduction,
  isIndianProduction,
  isMainstreamAnimation,
} from "@/lib/catalog-ranking";

/**
 * TMDB genre IDs used for homepage curation and taxonomy isolation.
 */
export const ANIMATION_GENRE_ID = 16;
export const TV_SHOW_GENRE_IDS = [10763, 10764, 10766, 10767] as const;
const TV_SHOW_GENRE_SET = new Set<number>(TV_SHOW_GENRE_IDS);
export const TV_SHOW_GENRE_PARAM = TV_SHOW_GENRE_IDS.join("|");

/** Default near-term release window for Coming Soon (days from today). */
export const COMING_SOON_WINDOW_DAYS = 60;
/** Threshold for exceptionally anticipated titles beyond the 60-day window. */
export const HIGHLY_ANTICIPATED_POPULARITY = 150;

const DISALLOWED_TRAILER_TITLE_PATTERNS = [
  /\b(full movie|full film|complete movie|full length movie|watch the full movie)\b/i,
  /\breview\b/i,
  /\breaction\b/i,
  /\bbreakdown\b/i,
  /\bexplained\b/i,
  /\brecap\b/i,
  /\bparody\b/i,
  /\bfan[\s-]?made\b/i,
  /\bconcept trailer\b/i,
  /\bfake trailer\b/i,
  /\bfeaturette\b/i,
  /\bbehind the scenes\b/i,
];

export function getMediaKey(item: Pick<MediaSummary, "id" | "mediaType" | "href">): string {
  return item.href ?? `${item.mediaType}-${item.id}`;
}

export function dedupeMediaList(items: MediaSummary[]): MediaSummary[] {
  const seen = new Set<string>();
  const out: MediaSummary[] = [];
  for (const item of items) {
    const key = getMediaKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export function isValidIsoDate(dateString: string | null | undefined): dateString is string {
  return Boolean(dateString && /^\d{4}-\d{2}-\d{2}$/.test(dateString));
}

export function addDaysToIso(baseIso: string, days: number): string {
  const parsed = new Date(`${baseIso}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return baseIso;
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

export function isUpcomingDate(
  dateString: string | null | undefined,
  todayIso: string,
): boolean {
  if (!isValidIsoDate(dateString)) return false;
  if (!isReleased2026OrLater(dateString)) return false;
  return dateString > todayIso;
}

export function isWithinComingSoonWindow(
  dateString: string | null | undefined,
  todayIso: string,
  windowDays = COMING_SOON_WINDOW_DAYS,
): boolean {
  if (!isUpcomingDate(dateString, todayIso)) return false;
  const maxIso = addDaysToIso(todayIso, windowDays);
  return dateString! <= maxIso;
}

export function isReleased2026ToToday(
  dateString: string | null | undefined,
  todayIso: string,
): boolean {
  if (!isValidIsoDate(dateString)) return false;
  if (!isReleased2026OrLater(dateString)) return false;
  return dateString <= todayIso;
}

export function isTheatricalWithoutDigital(
  availability: ReleaseAvailabilityInfo | undefined | null,
): boolean {
  if (!availability) return false;
  return (
    availability.hasTheatricalRelease &&
    !availability.hasDigitalRelease &&
    !availability.hasPhysicalRelease
  );
}

/**
 * Excludes Japanese anime films and anime series from the homepage while
 * keeping mainstream animated productions (e.g., Pixar, Disney, DreamWorks).
 * Anime remains 100% intact across search, browse pages, and catalog storage.
 */
export function isAnimeItem(item: MediaSummary): boolean {
  const lang = item.originalLanguage?.toLowerCase() ?? "";
  const countries = (item.originCountry ?? []).map((c) => c.toUpperCase());
  const isJapanese = lang === "ja" || countries.includes("JP");
  const isAnimated = item.genreIds.includes(ANIMATION_GENRE_ID);

  if (isAnimated && isJapanese) return true;
  if (item.badgeLabel && /\banime\b/i.test(item.badgeLabel)) return true;

  return false;
}

export function isCompleteCatalogItem(item: MediaSummary): boolean {
  return Boolean(
    item.title &&
      item.title.trim().length > 0 &&
      item.title !== "Untitled" &&
      item.posterPath &&
      item.posterPath.trim().length > 0 &&
      isValidIsoDate(item.releaseDate),
  );
}

export function isHomepageEligibleItem(item: MediaSummary): boolean {
  return (
    isCompleteCatalogItem(item) &&
    isReleased2026OrLater(item.releaseDate) &&
    !isAnimeItem(item)
  );
}

export function isKDramaItem(item: MediaSummary): boolean {
  if (item.mediaType !== "tv") return false;
  if (isAnimeItem(item)) return false;
  if (item.badgeLabel === "K-Drama") return true;
  if (item.originalLanguage?.toLowerCase() === "ko") return true;
  if (item.originCountry?.some((c) => c.toUpperCase() === "KR")) return true;
  return false;
}

export function isTvShowItem(item: MediaSummary): boolean {
  if (item.mediaType !== "tv") return false;
  if (isAnimeItem(item)) return false;
  if (isKDramaItem(item)) return false;
  return item.genreIds.some((id) => TV_SHOW_GENRE_SET.has(id));
}

export function isGeneralTvSeriesItem(item: MediaSummary): boolean {
  if (item.mediaType !== "tv") return false;
  if (isAnimeItem(item)) return false;
  if (isKDramaItem(item)) return false;
  if (isTvShowItem(item)) return false;
  // Require verified genre classification so ambiguous records are excluded rather than leaked
  return item.genreIds.length > 0;
}

export function isSingleMovieItem(item: MediaSummary): boolean {
  if (item.mediaType !== "movie") return false;
  if (isAnimeItem(item)) return false;
  if (item.badgeLabel === "K-Drama") return false;
  return true;
}

/**
 * Balanced cinematic curation score (0–100 scale, NO fabricated watch counts).
 * Evaluates audience rating (Bayesian-smoothed), vote confidence, TMDB popularity,
 * artwork completeness (poster + backdrop + overview), and recency.
 */
export function computeCurationScore(item: MediaSummary, options?: { isTrending?: boolean }): number {
  let score = 0;

  // 1. Bayesian-smoothed audience rating (0–35 pts)
  const priorMean = 6.5;
  const priorWeight = 25;
  const votes = Math.max(0, item.voteCount || 0);
  const rawRating = Math.max(0, Math.min(10, item.rating || 0));
  const bayesianRating =
    votes > 0
      ? (rawRating * votes + priorMean * priorWeight) / (votes + priorWeight)
      : 5.0;
  score += (bayesianRating / 10) * 35;

  // 2. Vote count confidence (0–14 pts, log10 scaled)
  score += Math.min(14, Math.log10(votes + 1) * 4.5);

  // 3. Popularity / audience interest (0–24 pts, log10 scaled)
  const pop = Math.max(0, item.popularity || 0);
  score += Math.min(24, Math.log10(pop + 1) * 8.5);

  // 4. Verified artwork & metadata completeness (0–20 pts)
  if (item.posterPath) score += 7;
  if (item.backdropPath) score += 8;
  if (item.overview && item.overview.trim().length >= 60) score += 5;

  // 5. Verified trending signal boost (0–5 pts)
  if (options?.isTrending) score += 5;

  // 6. Regional/editorial priority: favor Hollywood and mainstream animation,
  // while keeping Indian titles in the catalogue without allowing them to dominate.
  if (isIndianProduction(item)) score -= 22;
  else if (isMainstreamAnimation(item)) score += 12;
  else if (isHollywoodProduction(item)) score += 10;

  // 7. Freshness inside 2026+ (0–2 pts)
  if (isValidIsoDate(item.releaseDate)) {
    const month = Number.parseInt(item.releaseDate.slice(5, 7), 10);
    if (Number.isFinite(month)) {
      score += Math.min(2, (month / 12) * 2);
    }
  }

  return Math.round(score * 100) / 100;
}

/**
 * Lightly spreads consecutive items sharing the same primary genre while
 * keeping the strongest curation scores near the front.
 */
export function diversifyByPrimaryGenre(items: MediaSummary[]): MediaSummary[] {
  if (items.length <= 2) return items;
  const remaining = [...items];
  const result: MediaSummary[] = [];

  while (remaining.length > 0) {
    const lastGenre = result[result.length - 1]?.genreIds[0];
    let pickIdx = 0;

    if (lastGenre !== undefined && remaining.length > 1) {
      const lookahead = Math.min(remaining.length, 4);
      for (let i = 0; i < lookahead; i += 1) {
        if (remaining[i]!.genreIds[0] !== lastGenre) {
          pickIdx = i;
          break;
        }
      }
    }

    const [picked] = remaining.splice(pickIdx, 1);
    if (picked) result.push(picked);
  }

  return result;
}

export function rankByCurationScore(
  items: MediaSummary[],
  trendingKeys?: Set<string>,
  diversify = true,
): MediaSummary[] {
  const scored = [...items].sort((a, b) => {
    const scoreA = computeCurationScore(a, {
      isTrending: trendingKeys?.has(getMediaKey(a)),
    });
    const scoreB = computeCurationScore(b, {
      isTrending: trendingKeys?.has(getMediaKey(b)),
    });
    if (Math.abs(scoreB - scoreA) > 0.001) return scoreB - scoreA;
    if (Math.abs(b.rating - a.rating) > 0.001) return b.rating - a.rating;
    return b.popularity - a.popularity;
  });

  return diversify ? diversifyByPrimaryGenre(scored) : scored;
}

export function rankComingSoon(items: MediaSummary[]): MediaSummary[] {
  return [...items].sort((a, b) => {
    // Prefer items with strong artwork + popularity / anticipation
    const scoreA =
      computeCurationScore(a) +
      (a.backdropPath ? 10 : 0) +
      (a.isComingSoon ? 5 : 0);
    const scoreB =
      computeCurationScore(b) +
      (b.backdropPath ? 10 : 0) +
      (b.isComingSoon ? 5 : 0);
    if (Math.abs(scoreB - scoreA) > 0.001) return scoreB - scoreA;
    return (a.releaseDate ?? "9999").localeCompare(b.releaseDate ?? "9999");
  });
}

export interface HomepageSections {
  comingSoon: MediaSummary[];
  trendingMovies: MediaSummary[];
  trendingSeries: MediaSummary[];
  trendingKDrama: MediaSummary[];
  trendingTvShows: MediaSummary[];
}

export interface ClassifyHomepageInput {
  todayIso: string;
  windowDays?: number;
  managedComingSoon?: MediaSummary[];
  theatricalOnlyMovies?: MediaSummary[];
  trendingKeys?: Set<string>;
  movieCandidates: MediaSummary[];
  upcomingCandidates: MediaSummary[];
  tvSeriesCandidates: MediaSummary[];
  kDramaCandidates: MediaSummary[];
  tvShowCandidates: MediaSummary[];
  limitPerSection?: number;
  comingSoonLimit?: number;
}

/**
 * Strictly partitions catalog records into the 5 isolated homepage sections:
 * 01. COMING SOON (near-term 60-day upcoming releases, theatrical-only without digital, or explicit coming_soon status)
 * 02. TRENDING MOVIES (released 2026+ single movies only, anime excluded)
 * 03. TRENDING SERIES (released 2026+ scripted TV series only, excluding anime, K-Drama & TV Shows)
 * 04. TRENDING K-DRAMA (released 2026+ Korean dramas only, anime excluded)
 * 05. TRENDING TV SHOWS (released 2026+ Reality/Talk/News/Soap TV Shows only, anime excluded)
 */
export function classifyHomepageSections(input: ClassifyHomepageInput): HomepageSections {
  const {
    todayIso,
    windowDays = COMING_SOON_WINDOW_DAYS,
    limitPerSection = 20,
    comingSoonLimit = 16,
    trendingKeys,
  } = input;

  // 01. COMING SOON — near-term 60-day window + theatrical-only + explicit catalog coming_soon
  const promotedManagedComingSoon = (input.managedComingSoon ?? []).filter(isHomepageEligibleItem);
  const theatricalOnly = (input.theatricalOnlyMovies ?? []).filter(
    (item) => isHomepageEligibleItem(item) && isSingleMovieItem(item),
  );

  const upcomingPool = [
    ...input.upcomingCandidates,
    ...input.movieCandidates,
    ...input.tvSeriesCandidates,
    ...input.kDramaCandidates,
    ...input.tvShowCandidates,
  ].filter(isHomepageEligibleItem);

  const nearTermUpcoming = upcomingPool.filter((item) =>
    isWithinComingSoonWindow(item.releaseDate, todayIso, windowDays),
  );

  // Only allow distant future (> 60 days) if exceptionally anticipated & visually complete
  const exceptionallyAnticipatedFuture = upcomingPool.filter(
    (item) =>
      isUpcomingDate(item.releaseDate, todayIso) &&
      !isWithinComingSoonWindow(item.releaseDate, todayIso, windowDays) &&
      item.popularity >= HIGHLY_ANTICIPATED_POPULARITY &&
      Boolean(item.backdropPath && item.overview),
  );

  const tagComingSoon = (item: MediaSummary): MediaSummary => ({
    ...item,
    isComingSoon: true,
    badgeLabel:
      item.badgeLabel ??
      (isKDramaItem(item)
        ? "K-Drama"
        : isTvShowItem(item)
          ? "TV Show"
          : item.mediaType === "tv"
            ? "Series"
            : "Movie"),
  });

  const comingSoonCandidates = dedupeMediaList([
    ...promotedManagedComingSoon.map(tagComingSoon),
    ...theatricalOnly.map(tagComingSoon),
    ...nearTermUpcoming.map(tagComingSoon),
    ...exceptionallyAnticipatedFuture.map(tagComingSoon),
  ]);

  const comingSoon = diversifyByPrimaryGenre(rankComingSoon(comingSoonCandidates)).slice(
    0,
    comingSoonLimit,
  );
  const comingSoonKeys = new Set(comingSoon.map(getMediaKey));

  // Also exclude distant future titles from released trending shelves
  const isEligibleReleased = (item: MediaSummary) =>
    isHomepageEligibleItem(item) &&
    isReleased2026ToToday(item.releaseDate, todayIso) &&
    !comingSoonKeys.has(getMediaKey(item));

  // 02. TRENDING MOVIES (single movies only, 2026+ released, anime excluded)
  const trendingMovies = rankByCurationScore(
    dedupeMediaList(
      input.movieCandidates.filter((item) => isEligibleReleased(item) && isSingleMovieItem(item)),
    ),
    trendingKeys,
  )
    .map((item) => ({ ...item, badgeLabel: "Movie" }))
    .slice(0, limitPerSection);

  // 04. TRENDING K-DRAMA (build first so K-Dramas never leak into Series or TV Shows)
  const kDramaPool = [
    ...input.kDramaCandidates,
    ...input.tvSeriesCandidates,
    ...input.tvShowCandidates,
  ];
  const trendingKDrama = rankByCurationScore(
    dedupeMediaList(kDramaPool.filter((item) => isEligibleReleased(item) && isKDramaItem(item))),
    trendingKeys,
  )
    .map((item) => ({ ...item, badgeLabel: "K-Drama" }))
    .slice(0, limitPerSection);
  const kDramaKeys = new Set(trendingKDrama.map(getMediaKey));

  // 05. TRENDING TV SHOWS (non-scripted Reality/Talk/News/Soap only, 2026+ released, anime excluded)
  const tvShowPool = [...input.tvShowCandidates, ...input.tvSeriesCandidates];
  const trendingTvShows = rankByCurationScore(
    dedupeMediaList(
      tvShowPool.filter(
        (item) =>
          isEligibleReleased(item) && !kDramaKeys.has(getMediaKey(item)) && isTvShowItem(item),
      ),
    ),
    trendingKeys,
  )
    .map((item) => ({ ...item, badgeLabel: "TV Show" }))
    .slice(0, limitPerSection);
  const tvShowKeys = new Set(trendingTvShows.map(getMediaKey));

  // 03. TRENDING SERIES (scripted TV series only, excluding anime, K-Drama & TV Shows, 2026+ released)
  const trendingSeries = rankByCurationScore(
    dedupeMediaList(
      input.tvSeriesCandidates.filter(
        (item) =>
          isEligibleReleased(item) &&
          !kDramaKeys.has(getMediaKey(item)) &&
          !tvShowKeys.has(getMediaKey(item)) &&
          isGeneralTvSeriesItem(item),
      ),
    ),
    trendingKeys,
  )
    .map((item) => ({ ...item, badgeLabel: "Series" }))
    .slice(0, limitPerSection);

  return {
    comingSoon,
    trendingMovies,
    trendingSeries,
    trendingKDrama,
    trendingTvShows,
  };
}

export function isEligibleManagedForHomepage(entry: ManagedTitle): boolean {
  if (entry.availabilityStatus === "draft") return false;
  if (entry.releaseYear < 2026) return false;
  return true;
}

export function isValidTrailerVideo(video: VideoItem): boolean {
  if (video.site.toLowerCase() !== "youtube") return false;
  if (video.type.toLowerCase() !== "trailer") return false;
  if (!/^[A-Za-z0-9_-]{11}$/.test(video.key)) return false;
  if (DISALLOWED_TRAILER_TITLE_PATTERNS.some((pattern) => pattern.test(video.name))) {
    return false;
  }
  return true;
}

/**
 * Selects ONE best primary official trailer for a movie or series.
 * Priority:
 * 1. Verified manual override URL (never overwritten)
 * 2. Official theatrical trailer
 * 3. Official YouTube trailer
 * 4. Official international trailer
 * 5. Valid non-fan YouTube trailer
 * Never falls back to random teasers, clips, reviews, reactions, or fabricated URLs.
 */
export function pickPrimaryOfficialTrailer(
  videos: VideoItem[],
  overrideTrailerUrl?: string | null,
): {
  youtubeKey: string | null;
  directVideoUrl: string | null;
  name: string | null;
  source: "manual_override" | "tmdb_official" | "tmdb_trailer" | "none";
} {
  if (overrideTrailerUrl) {
    const overrideKey = extractYouTubeKey(overrideTrailerUrl);
    if (overrideKey) {
      return {
        youtubeKey: overrideKey,
        directVideoUrl: null,
        name: "Official Trailer",
        source: "manual_override",
      };
    }
    try {
      const parsed = new URL(overrideTrailerUrl);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return {
          youtubeKey: null,
          directVideoUrl: overrideTrailerUrl,
          name: "Official Trailer",
          source: "manual_override",
        };
      }
    } catch {
      // Ignore invalid override URL and fall back to verified TMDB official trailer
    }
  }

  const validTrailers = videos.filter(isValidTrailerVideo);
  if (validTrailers.length === 0) {
    return {
      youtubeKey: null,
      directVideoUrl: null,
      name: null,
      source: "none",
    };
  }

  const scoreTrailer = (v: VideoItem): number => {
    let s = 0;
    if (v.official) s += 100;
    if (/\btheatrical\b/i.test(v.name)) s += 40;
    else if (/\bofficial trailer\b/i.test(v.name)) s += 30;
    else if (/\bmain trailer\b/i.test(v.name)) s += 25;
    else if (/\binternational trailer\b/i.test(v.name)) s += 15;
    if (/\bteaser\b/i.test(v.name)) s -= 20;
    return s;
  };

  const sorted = [...validTrailers].sort((a, b) => {
    const diff = scoreTrailer(b) - scoreTrailer(a);
    if (diff !== 0) return diff;
    return (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "");
  });

  const best = sorted[0]!;
  return {
    youtubeKey: best.key,
    directVideoUrl: null,
    name: best.name || "Official Trailer",
    source: best.official ? "tmdb_official" : "tmdb_trailer",
  };
}
