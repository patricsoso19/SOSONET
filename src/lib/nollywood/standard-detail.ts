import type { MovieDetail, MediaProvider } from "@/lib/media-provider/types";
import type { NollywoodYouTubeDetail } from "@/lib/nollywood/youtube-discovery";

/**
 * Normalize a verified YouTube-discovered Nollywood title into the same
 * MovieDetail contract consumed by the standard SosoNet movie page.
 *
 * YouTube upload captions and source URLs are never promoted to movie metadata.
 * A trusted source thumbnail is retained as an artwork fallback when TMDB has
 * no exact movie match, so homepage and detail pages stay image-consistent.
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
      const expectedYear = video.media.originalTitle.match(/\\b(20\\d{2})\\b/)?.[1];

      const match = search.results.find((item) => {
        if (item.mediaType !== "movie" || !expectedYear || !item.releaseDate?.startsWith(expectedYear)) return false;
        if (!item.originCountry?.some((country) => country.toUpperCase() === "NG")) return false;
        const candidate = normalizeTitle(item.title);
        return Boolean(candidate && wanted && (
          candidate === wanted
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

  // Without a verified TMDB record, retain the trusted channel thumbnail as
  // artwork only. It is rendered with object-contain on poster surfaces.
  // Never promote upload captions to the official synopsis or full movie to trailer.
  return {
    ...video.media,
    mediaType: "movie",
    overview: "",
    posterPath: video.media.posterPath,
    backdropPath: video.media.backdropPath ?? video.media.posterPath,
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
