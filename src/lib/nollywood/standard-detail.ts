import type { MediaSummary, MovieDetail, MediaProvider } from "@/lib/media-provider/types";
import type { NollywoodYouTubeDetail } from "@/lib/nollywood/youtube-discovery";

function normalizeTitle(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
}

/** Return only an exact-title, matching-year Nigerian TMDB record. */
export async function findVerifiedNollywoodTmdbMatch(
  media: MediaSummary,
  provider: MediaProvider,
  language: string,
): Promise<MediaSummary | null> {
  if (!provider.isConfigured()) return null;
  const expectedYear = media.releaseYear ?? media.originalTitle.match(/\b(20\d{2})\b/)?.[1];
  if (!expectedYear) return null;

  try {
    const search = await provider.searchByType("movie", media.title, 1, language);
    const wanted = normalizeTitle(media.title);
    return search.results.find((item): item is MediaSummary => {
      if (item.mediaType !== "movie" || !item.releaseDate?.startsWith(expectedYear)) return false;
      if (!item.originCountry?.some((country) => country.toUpperCase() === "NG")) return false;
      const candidate = normalizeTitle(item.title);
      return Boolean(candidate && wanted && candidate === wanted);
    }) ?? null;
  } catch (error) {
    console.error("[Nollywood metadata] Exact TMDB match lookup failed.", error);
    return null;
  }
}

/**
 * Enrich homepage summaries with verified portrait artwork and TMDB metadata.
 * The source thumbnail remains the honest fallback when TMDB has no exact match.
 */
export async function enrichNollywoodYouTubeSummary(
  media: MediaSummary,
  provider: MediaProvider,
  language: string,
): Promise<MediaSummary> {
  const match = await findVerifiedNollywoodTmdbMatch(media, provider, language);
  if (!match) {
    const overview = media.synopsisSourceUrl ? media.overview?.trim() ?? "" : "";
    return {
      ...media,
      overview,
      metadataEnrichmentStatus: overview ? "verified" : "needs_synopsis",
    };
  }

  const overview = match.overview?.trim() || (media.synopsisSourceUrl ? media.overview?.trim() : "") || "";
  return {
    ...media,
    posterPath: match.posterPath ?? media.posterPath,
    backdropPath: match.backdropPath ?? media.backdropPath ?? match.posterPath,
    artworkType: match.posterPath ? "portrait_poster" : "landscape_thumbnail",
    releaseDate: match.releaseDate,
    releaseYear: match.releaseDate?.slice(0, 4) ?? media.releaseYear ?? null,
    overview,
    metadataEnrichmentStatus: overview ? "verified" : "needs_synopsis",
    synopsisSourceUrl: match.overview?.trim() ? undefined : media.synopsisSourceUrl,
    originCountry: match.originCountry?.length ? match.originCountry : ["NG"],
  };
}

/**
 * Normalize a verified YouTube-discovered Nollywood title into the same
 * MovieDetail contract consumed by the standard SosoNet movie page.
 * Upload descriptions are never promoted to movie synopsis metadata.
 */
export async function normalizeNollywoodYouTubeMovie(
  video: NollywoodYouTubeDetail,
  provider: MediaProvider,
  language: string,
): Promise<MovieDetail> {
  const match = await findVerifiedNollywoodTmdbMatch(video.media, provider, language);
  if (match) {
    try {
      const detail = await provider.getMovieDetail(match.id, undefined, language);
      return {
        ...detail,
        posterPath: detail.posterPath ?? video.media.posterPath,
        backdropPath: detail.backdropPath ?? video.media.backdropPath ?? detail.posterPath,
        artworkType: detail.posterPath ? "portrait_poster" : "landscape_thumbnail",
        sourcePublishedAt: video.media.sourcePublishedAt,
        releaseYear: detail.releaseDate?.slice(0, 4) ?? video.media.releaseYear ?? null,
        originCountry: detail.originCountry?.length ? detail.originCountry : ["NG"],
        productionCountries: detail.productionCountries.length ? detail.productionCountries : ["Nigeria"],
        overview: detail.overview?.trim() || (video.media.synopsisSourceUrl ? video.media.overview?.trim() : "") || "",
        metadataEnrichmentStatus:
          detail.overview?.trim() || video.media.synopsisSourceUrl ? "verified" : "needs_synopsis",
        synopsisSourceUrl: detail.overview?.trim() ? undefined : video.media.synopsisSourceUrl,
      };
    } catch (error) {
      console.error("[Movie details] TMDB detail lookup for discovered Nollywood title failed.", error);
    }
  }

  const recommendations = provider.isConfigured()
    ? await provider.discover({
        type: "movie",
        originCountry: "NG",
        releaseDateGte: "2026-01-01",
        releaseDateLte: "2026-12-31",
        sortBy: "popularity.desc",
        page: 1,
        uiLanguage: language,
      }).catch(() => ({ page: 1, totalPages: 1, totalResults: 0, results: [] }))
    : { page: 1, totalPages: 1, totalResults: 0, results: [] };

  // Without a verified TMDB record, retain the landscape source thumbnail as
  // artwork only; show no synopsis or release year inferred from upload metadata.
  return {
    ...video.media,
    mediaType: "movie",
    overview: video.media.synopsisSourceUrl ? video.media.overview?.trim() ?? "" : "",
    metadataEnrichmentStatus:
      video.media.synopsisSourceUrl && video.media.overview?.trim() ? "verified" : "needs_synopsis",
    synopsisSourceUrl: video.media.synopsisSourceUrl,
    posterPath: video.media.posterPath,
    backdropPath: video.media.backdropPath ?? video.media.posterPath,
    releaseDate: null,
    artworkType: "landscape_thumbnail",
    rating: 0,
    voteCount: 0,
    popularity: 0,
    originalLanguage: "und",
    originCountry: ["NG"],
    genreIds: [],
    adult: false,
    tagline: null,
    runtime: null,
    status: "Released",
    budget: 0,
    revenue: 0,
    homepage: null,
    imdbId: null,
    genres: [],
    productionCompanies: [],
    productionCountries: ["Nigeria"],
    collection: null,
    videos: [],
    cast: [],
    crew: [],
    watchProviders: null,
    recommendations: [],
    similar: recommendations.results,
  };
}
