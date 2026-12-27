import type { MovieDetail, MediaProvider } from "@/lib/media-provider/types";
import type { NollywoodYouTubeDetail } from "@/lib/nollywood/youtube-discovery";

/**
 * Normalize a verified YouTube-discovered Nollywood title into the same
 * MovieDetail contract consumed by the standard SosoNet movie page.
 *
 * YouTube upload metadata is deliberately not promoted to movie metadata:
 * the full-film description, thumbnail, upload URL and channel stay internal.
 */
export async function normalizeNollywoodYouTubeMovie(
  video: NollywoodYouTubeDetail,
  provider: MediaProvider,
  language: string,
): Promise<MovieDetail> {
  if (provider.isConfigured()) {
    try {
      const search = await provider.searchByType("movie", video.media.title, 1, language);
      const normalizeTitle = (value: string) =>
        value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
      const wanted = normalizeTitle(video.media.title);

      const match = search.results.find((item) => {
        if (item.mediaType !== "movie" || !item.releaseDate?.startsWith("2026")) return false;
        if (!item.originCountry?.some((country) => country.toUpperCase() === "NG")) return false;
        const candidate = normalizeTitle(item.title);
        return Boolean(candidate && wanted && (
          candidate === wanted ||
          candidate.startsWith(wanted) ||
          wanted.startsWith(candidate)
        ));
      });

      if (match && match.mediaType === "movie") {
        return await provider.getMovieDetail(match.id, undefined, language);
      }
    } catch (error) {
      console.error("[Movie details] TMDB metadata lookup for discovered Nollywood title failed.", error);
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

  // Without a verified TMDB record, preserve only the verified title and
  // 2026 premiere date. Never use a YouTube thumbnail as the movie poster,
  // an upload caption as the synopsis, or the full movie as a trailer.
  return {
    ...video.media,
    mediaType: "movie",
    overview: "",
    posterPath: null,
    backdropPath: null,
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
