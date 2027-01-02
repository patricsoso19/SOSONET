import { describe, expect, it, vi } from "vitest";
import { normalizeNollywoodYouTubeMovie } from "@/lib/nollywood/standard-detail";
import type { NollywoodYouTubeDetail } from "@/lib/nollywood/youtube-discovery";
import type { MediaProvider, MovieDetail } from "@/lib/media-provider/types";

const source: NollywoodYouTubeDetail = {
  videoId: "AAAAAAAAAAA",
  channelTitle: "Internal channel label",
  views: 2_500_000,
  likes: 45_000,
  comments: 2300,
  durationMinutes: 130,
  watchUrl: "https://www.youtube.com/watch?v=AAAAAAAAAAA",
  media: {
    id: -123,
    mediaType: "movie",
    title: "Monica",
    originalTitle: "MONICA - ACTOR NAMES - Latest 2026 Nigerian Movie",
    overview: "",
    artworkType: "landscape_thumbnail",
    sourcePublishedAt: "2026-03-07T00:00:00Z",
    posterPath: "https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg",
    backdropPath: "https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg",
    releaseDate: null,
    rating: 0,
    voteCount: 0,
    popularity: 2_500_000,
    originalLanguage: "und",
    originCountry: ["NG"],
    genreIds: [18],
    adult: false,
    href: "/movie/yt-AAAAAAAAAAA",
    badgeLabel: "Nollywood",
  },
};

const emptyDetail: MovieDetail = {
  ...source.media,
  mediaType: "movie",
  id: 42,
  overview: "Verified TMDB synopsis.",
  posterPath: "/verified-poster.jpg",
  backdropPath: "/verified-backdrop.jpg",
  rating: 7.2,
  voteCount: 80,
  popularity: 55,
  originalLanguage: "en",
  tagline: null,
  runtime: 120,
  status: "Released",
  budget: 0,
  revenue: 0,
  homepage: null,
  imdbId: null,
  genres: [{ id: 18, name: "Drama" }],
  productionCompanies: [],
  productionCountries: ["Nigeria"],
  collection: null,
  videos: [],
  cast: [],
  crew: [],
  watchProviders: null,
  recommendations: [],
  similar: [],
};

describe("universal Nollywood movie normalization", () => {
  it("uses verified TMDB poster and metadata when an exact 2026 Nigerian title match exists", async () => {
    const provider = {
      isConfigured: () => true,
      searchByType: vi.fn().mockResolvedValue({
        page: 1,
        totalPages: 1,
        totalResults: 1,
        results: [{
          id: 42,
          mediaType: "movie",
          title: "Monica",
          originalTitle: "Monica",
          overview: "",
          posterPath: "/verified-poster.jpg",
          backdropPath: null,
          releaseDate: "2026-03-07",
          rating: 7.2,
          voteCount: 80,
          popularity: 55,
          originalLanguage: "en",
          originCountry: ["NG"],
          genreIds: [18],
          adult: false,
        }],
      }),
      getMovieDetail: vi.fn().mockResolvedValue(emptyDetail),
    } as unknown as MediaProvider;

    const result = await normalizeNollywoodYouTubeMovie(source, provider, "en");

    expect(result.id).toBe(42);
    expect(result.posterPath).toBe("/verified-poster.jpg");
    expect(result.overview).toBe("Verified TMDB synopsis.");
    expect(provider.getMovieDetail).toHaveBeenCalledWith(42, undefined, "en");
  });

  it("preserves trusted artwork but never promotes upload captions or the full movie to standard movie metadata", async () => {
    const provider = {
      isConfigured: () => false,
    } as unknown as MediaProvider;

    const result = await normalizeNollywoodYouTubeMovie(source, provider, "en");

    expect(result.title).toBe("Monica");
    expect(result.releaseDate).toBeNull();
    expect(result.sourcePublishedAt).toBe("2026-03-07T00:00:00Z");
    expect(result.artworkType).toBe("landscape_thumbnail");
    expect(result.posterPath).toBe(source.media.posterPath);
    expect(result.backdropPath).toBe(source.media.backdropPath);
    expect(result.overview).toBe("");
    expect(result.genreIds).toEqual([18]);
    expect(result.genres).toEqual([{ id: 18, name: "Drama" }]);
    expect(result.videos).toEqual([]);
    expect(result.cast).toEqual([]);
    expect(result.crew).toEqual([]);
    expect(result.recommendations).toEqual([]);
    expect(result.similar).toEqual([]);
    expect(JSON.stringify(result)).not.toContain("youtube.com/watch");
    expect(JSON.stringify(result)).not.toContain("Internal channel label");
    expect(JSON.stringify(result)).not.toContain("YouTube upload caption");
  });

  it("does not accept a fuzzy, partial TMDB title match", async () => {
    const provider = {
      isConfigured: () => true,
      searchByType: vi.fn().mockResolvedValue({
        page: 1,
        totalPages: 1,
        totalResults: 1,
        results: [{
          ...emptyDetail,
          id: 99,
          title: "Monica Returns",
          releaseDate: "2026-03-07",
          originCountry: ["NG"],
        }],
      }),
      discover: vi.fn().mockResolvedValue({
        page: 1,
        totalPages: 1,
        totalResults: 0,
        results: [],
      }),
    } as unknown as MediaProvider;

    const result = await normalizeNollywoodYouTubeMovie(source, provider, "en");

    expect(result.id).not.toBe(99);
    expect(result.posterPath).toBe(source.media.posterPath);
  });
});
