import { describe, expect, it, vi } from "vitest";
import type { MediaProvider, MovieDetail } from "@/lib/media-provider/types";
import type { NollywoodYouTubeDetail } from "@/lib/nollywood/youtube-discovery";
import { enrichNollywoodYouTubeSummary, normalizeNollywoodYouTubeMovie } from "@/lib/nollywood/standard-detail";

const youtubeDetail: NollywoodYouTubeDetail = {
  videoId: "AAAAAAAAAAA",
  channelTitle: "Internal discovery source only",
  views: 1_000_000,
  likes: 20_000,
  comments: 500,
  durationMinutes: 120,
  watchUrl: "https://www.youtube.com/watch?v=AAAAAAAAAAA",
  media: {
    id: -123,
    mediaType: "movie",
    title: "MONICA",
    originalTitle: "MONICA - Latest Nigerian Full Movie 2026",
    overview: "",
    artworkType: "landscape_thumbnail",
    sourcePublishedAt: "2026-03-07T00:00:00Z",
    posterPath: "https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg",
    backdropPath: "https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg",
    releaseDate: null,
    releaseYear: null,
    rating: 0,
    voteCount: 0,
    popularity: 1_000_000,
    originalLanguage: "und",
    genreIds: [18, 10751],
    adult: false,
    href: "/movie/yt-AAAAAAAAAAA",
    badgeLabel: "Nollywood",
  },
};

const tmdbMovie = {
  id: 12345,
  mediaType: "movie",
  title: "Monica",
  originalTitle: "Monica",
  overview: "Verified TMDB movie synopsis.",
  posterPath: "/monica-poster.jpg",
  backdropPath: "/monica-backdrop.jpg",
  releaseDate: "2026-03-07",
  rating: 7.8,
  voteCount: 120,
  popularity: 80,
  originalLanguage: "en",
  originCountry: ["NG"],
  genreIds: [18],
  adult: false,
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
  videos: [{ id: "trailer", key: "BBBBBBBBBBB", name: "Official Trailer", site: "YouTube", type: "Trailer", official: true, publishedAt: "2026-02-01" }],
  cast: [{ id: 1, name: "Verified Actor", role: "Actor", department: "Acting", profilePath: null }],
  crew: [],
  watchProviders: null,
  recommendations: [],
  similar: [],
} satisfies MovieDetail;

describe("Nollywood source normalization", () => {
  it("uses the verified TMDB movie record and its poster, synopsis, cast and trailer metadata", async () => {
    const provider = {
      isConfigured: () => true,
      searchByType: vi.fn().mockResolvedValue({
        results: [{
          id: 12345,
          mediaType: "movie",
          title: "Monica",
          releaseDate: "2026-03-07",
          originCountry: ["NG"],
        }],
      }),
      getMovieDetail: vi.fn().mockResolvedValue(tmdbMovie),
      discover: vi.fn(),
    } as unknown as MediaProvider;

    const result = await normalizeNollywoodYouTubeMovie(youtubeDetail, provider, "en-US");

    expect(provider.searchByType).toHaveBeenCalledWith("movie", "MONICA", 1, "en-US");
    expect(provider.getMovieDetail).toHaveBeenCalledWith(12345, undefined, "en-US");
    expect(result).toMatchObject(tmdbMovie);
    expect(result.artworkType).toBe("portrait_poster");
    expect(result.sourcePublishedAt).toBe("2026-03-07T00:00:00Z");
    expect(result.posterPath).toBe("/monica-poster.jpg");
    expect(result.overview).toBe("Verified TMDB movie synopsis.");
    expect(result.metadataEnrichmentStatus).toBe("verified");
    expect(result.videos[0]?.key).toBe("BBBBBBBBBBB");
  });

  it("keeps a verified portrait poster and genres when the TMDB detail request fails", async () => {
    const provider = {
      isConfigured: () => true,
      searchByType: vi.fn().mockResolvedValue({
        results: [{
          id: 12345,
          mediaType: "movie",
          title: "MONICA",
          overview: "A verified synopsis from the exact Nigerian TMDB match.",
          posterPath: "/monica-summary-poster.jpg",
          backdropPath: "/monica-summary-backdrop.jpg",
          releaseDate: "2026-03-07",
          rating: 7.8,
          voteCount: 120,
          popularity: 80,
          originalLanguage: "en",
          originCountry: ["NG"],
          genreIds: [18, 10749],
        }],
      }),
      getMovieDetail: vi.fn().mockRejectedValue(new Error("detail endpoint unavailable")),
      discover: vi.fn().mockResolvedValue({ page: 1, totalPages: 1, totalResults: 0, results: [] }),
    } as unknown as MediaProvider;

    const result = await normalizeNollywoodYouTubeMovie(youtubeDetail, provider, "en-US");

    expect(result.posterPath).toBe("/monica-summary-poster.jpg");
    expect(result.artworkType).toBe("portrait_poster");
    expect(result.genres).toEqual([{ id: 18, name: "Drama" }, { id: 10749, name: "Romance" }]);
    expect(result.overview).toContain("verified synopsis");
    expect(result.rating).toBe(7.8);
    expect(result.voteCount).toBe(120);
  });

  it("enriches homepage cards with a verified portrait poster and genuine TMDB synopsis", async () => {
    const provider = {
      isConfigured: () => true,
      searchByType: vi.fn().mockResolvedValue({
        results: [{
          id: 12345,
          mediaType: "movie",
          title: "Monica",
          releaseDate: "2026-03-07",
          originCountry: ["NG"],
          posterPath: "/monica-poster.jpg",
          backdropPath: "/monica-backdrop.jpg",
          overview: "Verified TMDB movie synopsis.",
        }],
      }),
      getMovieDetail: vi.fn(),
      discover: vi.fn(),
    } as unknown as MediaProvider;

    const result = await enrichNollywoodYouTubeSummary(youtubeDetail.media, provider, "en-US");

    expect(result.posterPath).toBe("/monica-poster.jpg");
    expect(result.backdropPath).toBe("/monica-backdrop.jpg");
    expect(result.artworkType).toBe("portrait_poster");
    expect(result.releaseDate).toBe("2026-03-07");
    expect(result.releaseYear).toBe("2026");
    expect(result.sourcePublishedAt).toBe("2026-03-07T00:00:00Z");
    expect(result.overview).toBe("Verified TMDB movie synopsis.");
    expect(result.metadataEnrichmentStatus).toBe("verified");
  });

  it("preserves trusted artwork but does not promote upload captions, full movie URLs or channel labels when TMDB has no match", async () => {
    const provider = {
      isConfigured: () => true,
      searchByType: vi.fn().mockResolvedValue({ results: [] }),
      getMovieDetail: vi.fn(),
      discover: vi.fn().mockResolvedValue({ page: 1, totalPages: 1, totalResults: 0, results: [] }),
    } as unknown as MediaProvider;

    const result = await normalizeNollywoodYouTubeMovie(youtubeDetail, provider, "en-US");

    expect(result.title).toBe("MONICA");
    expect(result.releaseDate).toBeNull();
    expect(result.releaseYear).toBeNull();
    expect(result.status).toBe("Unknown");
    expect(result.sourcePublishedAt).toBe("2026-03-07T00:00:00Z");
    expect(result.artworkType).toBe("landscape_thumbnail");
    expect(result.posterPath).toBe(youtubeDetail.media.posterPath);
    expect(result.backdropPath).toBe(youtubeDetail.media.backdropPath);
    expect(result.overview).toBe("");
    expect(result.metadataEnrichmentStatus).toBe("needs_synopsis");
    expect(result.genreIds).toEqual([18, 10751]);
    expect(result.genres).toEqual([{ id: 18, name: "Drama" }, { id: 10751, name: "Family" }]);
    expect(result.videos).toEqual([]);
    expect(result.cast).toEqual([]);
    expect(result.crew).toEqual([]);
    expect(result.watchProviders).toBeNull();
    expect(result.id).toBe(-123);
    expect(result.originCountry).toBeUndefined();
    expect(result.productionCountries).toEqual([]);
    expect(result).not.toHaveProperty("channelTitle");
    expect(result).not.toHaveProperty("watchUrl");
    expect(provider.getMovieDetail).not.toHaveBeenCalled();
  });


  it("retains an independently verified catalog synopsis when TMDB has no exact match", async () => {
    const provider = {
      isConfigured: () => true,
      searchByType: vi.fn().mockResolvedValue({ results: [] }),
      getMovieDetail: vi.fn(),
      discover: vi.fn().mockResolvedValue({ page: 1, totalPages: 1, totalResults: 0, results: [] }),
    } as unknown as MediaProvider;
    const verifiedMedia = {
      ...youtubeDetail.media,
      overview: "A firstborn daughter fights to reclaim her future after years of family sacrifice.",
      synopsisSourceUrl: "https://trusted.example.com/monica",
      metadataEnrichmentStatus: "verified" as const,
    };

    const result = await normalizeNollywoodYouTubeMovie(
      { ...youtubeDetail, media: verifiedMedia },
      provider,
      "en-US",
    );

    expect(result.overview).toBe(verifiedMedia.overview);
    expect(result.metadataEnrichmentStatus).toBe("verified");
    expect(result.synopsisSourceUrl).toBe(verifiedMedia.synopsisSourceUrl);
  });

  it("rejects TMDB candidates outside the verified year or outside Nigeria", async () => {
    const provider = {
      isConfigured: () => true,
      searchByType: vi.fn().mockResolvedValue({
        results: [
          { id: 8, mediaType: "movie", title: "Monica", releaseDate: "2025-12-01", originCountry: ["NG"] },
          { id: 9, mediaType: "movie", title: "Monica", releaseDate: "2026-03-07", originCountry: ["US"] },
        ],
      }),
      getMovieDetail: vi.fn(),
      discover: vi.fn().mockResolvedValue({ page: 1, totalPages: 1, totalResults: 0, results: [] }),
    } as unknown as MediaProvider;

    const result = await normalizeNollywoodYouTubeMovie(
      { ...youtubeDetail, media: { ...youtubeDetail.media, releaseYear: "2026" } },
      provider,
      "en-US",
    );

    expect(result.posterPath).toBe(youtubeDetail.media.posterPath);
    expect(provider.getMovieDetail).not.toHaveBeenCalled();
  });
});
