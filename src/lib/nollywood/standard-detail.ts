import type { MediaSummary, MovieDetail, MediaProvider } from "@/lib/media-provider/types";
import type { NollywoodYouTubeDetail } from "@/lib/nollywood/youtube-discovery";

const NOLLYWOOD_GENRE_NAMES: Record<number, string> = {
  12: "Adventure",
  14: "Fantasy",
  18: "Drama",
  27: "Horror",
  28: "Action",
  35: "Comedy",
  36: "History",
  53: "Thriller",
  80: "Crime",
  99: "Documentary",
  878: "Science Fiction",
  9648: "Mystery",
  10749: "Romance",
  10751: "Family",
};

function normalizeTitle(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
}

/** Return one exact-title Nigerian TMDB record; require year equality only when a verified film year exists. */
export async function findVerifiedNollywoodTmdbMatch(
  media: MediaSummary,
  provider: MediaProvider,
  language: string,
): Promise<MediaSummary | null> {
  if (!provider.isConfigured()) return null;
  // Only a separately verified film year may constrain identity matching.
  // Years embedded in YouTube upload titles are promotional text, not release metadata.
  const expectedYear = media.releaseYear ?? null;

  try {
    const search = await provider.searchByType("movie", media.title, 1, language);
    const wanted = normalizeTitle(media.title);
    const exactNigerianMatches = search.results.filter((item): item is MediaSummary => {
      if (item.mediaType !== "movie") return false;
      if (!item.originCountry?.some((country) => country.toUpperCase() === "NG")) return false;
      const candidate = normalizeTitle(item.title);
      if (!candidate || !wanted || candidate !== wanted) return false;
      return !expectedYear || Boolean(item.releaseDate?.startsWith(expectedYear));
    });
    // Without a verified year, reject ambiguous same-title remakes instead of guessing.
    return exactNigerianMatches.length === 1 ? exactNigerianMatches[0] ?? null : null;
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
    genreIds: match.genreIds?.length ? match.genreIds : media.genreIds,
    releaseDate: match.releaseDate ?? media.releaseDate,
    releaseYear: match.releaseDate?.slice(0, 4) ?? media.releaseYear ?? media.releaseDate?.slice(0, 4) ?? null,
    releaseDateSourceUrl: match.releaseDate
      ? "https://www.themoviedb.org/movie/" + match.id
      : media.releaseDateSourceUrl,
    releaseYearSourceUrl: match.releaseDate
      ? "https://www.themoviedb.org/movie/" + match.id
      : media.releaseYearSourceUrl,
    runtime: match.runtime ?? media.runtime ?? null,
    runtimeSourceUrl: match.runtime
      ? "https://www.themoviedb.org/movie/" + match.id
      : media.runtimeSourceUrl,
    overview,
    metadataEnrichmentStatus: overview ? "verified" : "needs_synopsis",
    synopsisSourceUrl: match.overview?.trim() ? undefined : media.synopsisSourceUrl,
    originCountry: match.originCountry?.length ? match.originCountry : media.originCountry,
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
        releaseDate: detail.releaseDate ?? video.media.releaseDate,
        releaseYear: detail.releaseDate?.slice(0, 4) ?? video.media.releaseYear ?? video.media.releaseDate?.slice(0, 4) ?? null,
        releaseDateSourceUrl: detail.releaseDate
          ? "https://www.themoviedb.org/movie/" + detail.id
          : video.media.releaseDateSourceUrl,
        releaseYearSourceUrl: detail.releaseDate
          ? "https://www.themoviedb.org/movie/" + detail.id
          : video.media.releaseYearSourceUrl,
        runtime: detail.runtime ?? video.media.runtime ?? null,
        runtimeSourceUrl: detail.runtime
          ? "https://www.themoviedb.org/movie/" + detail.id
          : video.media.runtimeSourceUrl,
        originCountry: detail.originCountry?.length ? detail.originCountry : video.media.originCountry,
        productionCountries: detail.productionCountries,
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
        sortBy: "popularity.desc",
        page: 1,
        uiLanguage: language,
      }).catch(() => ({ page: 1, totalPages: 1, totalResults: 0, results: [] }))
    : { page: 1, totalPages: 1, totalResults: 0, results: [] };

  // If exact-title identity was verified but the detail endpoint failed, still
  // use the trusted TMDB summary fields (especially its genuine portrait poster).
  const matchedTmdbUrl = match ? "https://www.themoviedb.org/movie/" + match.id : null;
  const resolvedGenreIds = match?.genreIds?.length ? match.genreIds : video.media.genreIds;
  const resolvedOverview =
    match?.overview?.trim() ||
    (video.media.synopsisSourceUrl ? video.media.overview?.trim() ?? "" : "");

  // If no exact TMDB summary exists, retain source artwork and only independently verified catalog fields.
  return {
    ...video.media,
    mediaType: "movie",
    overview: resolvedOverview,
    metadataEnrichmentStatus: resolvedOverview ? "verified" : "needs_synopsis",
    synopsisSourceUrl: match?.overview?.trim() ? matchedTmdbUrl ?? undefined : video.media.synopsisSourceUrl,
    posterPath: match?.posterPath ?? video.media.posterPath,
    backdropPath: match?.backdropPath ?? video.media.backdropPath ?? match?.posterPath ?? video.media.posterPath,
    releaseDate: match?.releaseDate ?? video.media.releaseDate ?? null,
    releaseYear: match?.releaseDate?.slice(0, 4) ?? video.media.releaseYear ?? video.media.releaseDate?.slice(0, 4) ?? null,
    releaseDateSourceUrl: match?.releaseDate ? matchedTmdbUrl : video.media.releaseDateSourceUrl,
    releaseYearSourceUrl: match?.releaseDate ? matchedTmdbUrl : video.media.releaseYearSourceUrl ?? video.media.releaseDateSourceUrl,
    runtime: match?.runtime ?? video.media.runtime ?? null,
    runtimeSourceUrl: match?.runtime ? matchedTmdbUrl : video.media.runtimeSourceUrl,
    artworkType: match?.posterPath ? "portrait_poster" : "landscape_thumbnail",
    rating: match?.rating ?? 0,
    voteCount: match?.voteCount ?? 0,
    popularity: match?.popularity ?? 0,
    originalLanguage: match?.originalLanguage ?? "und",
    originCountry: match?.originCountry?.length ? match.originCountry : video.media.originCountry,
    genreIds: resolvedGenreIds,

    adult: false,
    tagline: null,
    status: "Unknown",
    budget: 0,
    revenue: 0,
    homepage: null,
    imdbId: null,
    genres: resolvedGenreIds.flatMap((id) => {
      const name = NOLLYWOOD_GENRE_NAMES[id];
      return name ? [{ id, name }] : [];
    }),
    productionCompanies: [],
    productionCountries: match?.originCountry?.includes("NG") ? ["Nigeria"] : [],
    collection: null,
    videos: [],
    cast: [],
    crew: [],
    watchProviders: null,
    recommendations: [],
    similar: recommendations.results,
  };
}
