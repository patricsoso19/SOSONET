import { describe, expect, it } from "vitest";
import { HERO_SLIDE_INTERVAL_MS } from "@/components/media/HeroBanner";
import {
  dedupeAndRankSearchResults,
  filterLocalCatalogByQuery,
} from "@/lib/search-utils";
import type { ManagedTitle } from "@/lib/catalog/types";
import type { SearchResultItem } from "@/lib/media-provider/types";

describe("smart search ranking & deduplication", () => {
  const sampleResults: SearchResultItem[] = [
    {
      id: 10,
      mediaType: "movie",
      title: "The Scavenger",
      originalTitle: "The Scavenger",
      overview: "",
      posterPath: "/a.jpg",
      backdropPath: null,
      releaseDate: "2026-01-01",
      rating: 6.8,
      voteCount: 50,
      popularity: 120,
      originalLanguage: "en",
      genreIds: [28],
      adult: false,
    },
    {
      id: 11,
      mediaType: "movie",
      title: "Avengers: Doomsday",
      originalTitle: "Avengers: Doomsday",
      overview: "",
      posterPath: "/b.jpg",
      backdropPath: null,
      releaseDate: "2026-05-01",
      rating: 8.1,
      voteCount: 500,
      popularity: 300,
      originalLanguage: "en",
      genreIds: [28],
      adult: false,
    },
    {
      id: 11, // Duplicate ID
      mediaType: "movie",
      title: "Avengers: Doomsday",
      originalTitle: "Avengers: Doomsday",
      overview: "",
      posterPath: "/b.jpg",
      backdropPath: null,
      releaseDate: "2026-05-01",
      rating: 8.1,
      voteCount: 500,
      popularity: 300,
      originalLanguage: "en",
      genreIds: [28],
      adult: false,
    },
    {
      id: 12,
      mediaType: "movie",
      title: "Aven",
      originalTitle: "Aven",
      overview: "",
      posterPath: "/c.jpg",
      backdropPath: null,
      releaseDate: "2026-03-01",
      rating: 7.0,
      voteCount: 10,
      popularity: 10,
      originalLanguage: "en",
      genreIds: [18],
      adult: false,
    },
  ];

  it("prioritizes exact matches, then prefix matches, then substring matches, and removes duplicates", () => {
    const ranked = dedupeAndRankSearchResults(sampleResults, "aven");
    expect(ranked).toHaveLength(3);
    expect(ranked.map((r) => r.id)).toEqual([12, 11, 10]);
  });

  it("matches partial titles case-insensitively in local managed catalog and skips drafts", () => {
    const entries: ManagedTitle[] = [
      {
        id: "m1",
        tmdbId: null,
        title: "Avengers Special",
        releaseYear: 2026,
        releaseDate: "2026-06-01",
        mediaType: "movie",
        category: "movie",
        genres: ["Action"],
        genreIds: [28],
        posterUrl: "/p.jpg",
        backdropUrl: null,
        overview: "Test",
        trailerUrl: null,
        cast: [],
        productionCountry: "US",
        watchNowUrl: null,
        downloadUrl: null,
        availabilityStatus: "published",
        featured: false,
        rating: 8.0,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
      {
        id: "m2",
        tmdbId: null,
        title: "Avengers Draft",
        releaseYear: 2026,
        releaseDate: "2026-06-01",
        mediaType: "movie",
        category: "movie",
        genres: ["Action"],
        genreIds: [28],
        posterUrl: "/p.jpg",
        backdropUrl: null,
        overview: "Draft",
        trailerUrl: null,
        cast: [],
        productionCountry: "US",
        watchNowUrl: null,
        downloadUrl: null,
        availabilityStatus: "draft",
        featured: false,
        rating: 0,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    ];

    const matches = filterLocalCatalogByQuery(entries, "AVEN", "movie");
    expect(matches).toHaveLength(1);
    expect(matches[0]?.title).toBe("Avengers Special");
  });
});

describe("hero slideshow timing", () => {
  it("uses exactly 3500ms default interval", () => {
    expect(HERO_SLIDE_INTERVAL_MS).toBe(3500);
  });
});
