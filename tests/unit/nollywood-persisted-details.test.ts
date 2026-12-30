import { describe, expect, it, vi } from "vitest";
import type { MovieDetail } from "@/lib/media-provider/types";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/reels/storage-adapter", () => ({
  readReelsDocument: vi.fn().mockResolvedValue(null),
}));

import { mergeVerifiedMovieDetail } from "@/lib/nollywood/persisted-details";

const detail = (overrides: Partial<MovieDetail> = {}): MovieDetail => ({
  id: -11,
  mediaType: "movie",
  title: "MONICA",
  originalTitle: "MONICA",
  overview: "Verified movie synopsis.",
  posterPath: "/verified-poster.jpg",
  backdropPath: "/verified-backdrop.jpg",
  artworkType: "portrait_poster",
  releaseDate: "2026-03-07",
  releaseYear: "2026",
  rating: 0,
  voteCount: 0,
  popularity: 1,
  originalLanguage: "en",
  originCountry: ["NG"],
  genreIds: [18],
  adult: false,
  metadataEnrichmentStatus: "verified",
  tagline: null,
  runtime: 120,
  runtimeSourceUrl: "https://www.themoviedb.org/movie/123",
  status: "Released",
  budget: 0,
  revenue: 0,
  homepage: null,
  imdbId: null,
  genres: [{ id: 18, name: "Drama" }],
  productionCompanies: [{ id: 1, name: "Verified Production", logoPath: null }],
  productionCountries: ["Nigeria"],
  collection: null,
  videos: [],
  cast: [{ id: 2, name: "Actor", role: "Actor", department: "Acting", profilePath: null }],
  crew: [{ id: 3, name: "Director", role: "Director", department: "Directing", profilePath: null }],
  watchProviders: null,
  recommendations: [],
  similar: [],
  ...overrides,
});

describe("persisted Nollywood detail merging", () => {
  it("does not downgrade verified movie fields when a later refresh is incomplete", () => {
    const existing = detail({ id: 12345, title: "Verified Monica", originalTitle: "Verified Monica" });
    const weakerRefresh = detail({
      id: -11,
      title: "MONICA - Full Movie",
      originalTitle: "MONICA - Full Movie",
      overview: "",
      posterPath: "https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg",
      backdropPath: null,
      artworkType: "landscape_thumbnail",
      releaseDate: null,
      releaseYear: null,
      runtime: null,
      genres: [],
      productionCompanies: [],
      productionCountries: [],
      videos: [],
      cast: [],
      crew: [],
      metadataEnrichmentStatus: "needs_synopsis",
    });

    const merged = mergeVerifiedMovieDetail(existing, weakerRefresh);

    expect(merged).toMatchObject({
      id: existing.id,
      title: existing.title,
      originalTitle: existing.originalTitle,
      overview: existing.overview,
      posterPath: existing.posterPath,
      backdropPath: existing.backdropPath,
      artworkType: "portrait_poster",
      releaseDate: existing.releaseDate,
      releaseYear: existing.releaseYear,
      runtime: existing.runtime,
      genres: existing.genres,
      productionCompanies: existing.productionCompanies,
      productionCountries: existing.productionCountries,
      cast: existing.cast,
      crew: existing.crew,
      metadataEnrichmentStatus: "verified",
    });
  });

  it("drops legacy YouTube upload duration instead of preserving it as movie runtime", () => {
    const stale = detail({
      runtime: 153,
      runtimeSourceUrl: "https://www.youtube.com/watch?v=CKkuFOL0LSk",
    });
    const refresh = detail({ runtime: null, runtimeSourceUrl: null });
    const merged = mergeVerifiedMovieDetail(stale, refresh);

    expect(merged.runtime).toBeNull();
    expect(merged.runtimeSourceUrl).toBeNull();
  });

  it("accepts stronger verified artwork and detail metadata", () => {
    const existing = detail({ artworkType: "landscape_thumbnail", runtime: null, posterPath: "https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg" });
    const improved = detail({ id: 1234, posterPath: "/tmdb-poster.jpg", artworkType: "portrait_poster", runtime: 105 });

    const merged = mergeVerifiedMovieDetail(existing, improved);

    expect(merged.posterPath).toBe("/tmdb-poster.jpg");
    expect(merged.artworkType).toBe("portrait_poster");
    expect(merged.runtime).toBe(105);
  });
});
