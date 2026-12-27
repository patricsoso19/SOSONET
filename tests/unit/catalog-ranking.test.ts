import { describe, expect, it } from "vitest";
import {
  isHollywoodProduction,
  isIndianProduction,
  isMainstreamAnimation,
  rankHollywoodAnimationSpotlight,
  rankYearlyCatalogItems,
} from "@/lib/catalog-ranking";
import type { MediaSummary } from "@/lib/media-provider/types";

function media(overrides: Partial<MediaSummary>): MediaSummary {
  return {
    id: 1, mediaType: "movie", title: "Sample", originalTitle: "Sample",
    overview: "A sample movie overview.", posterPath: "/poster.jpg",
    backdropPath: "/backdrop.jpg", releaseDate: "2026-05-01",
    rating: 8, voteCount: 1000, popularity: 100, originalLanguage: "en",
    originCountry: ["US"], genreIds: [28], adult: false, ...overrides,
  };
}

describe("catalog curation ranking", () => {
  it("recognizes Hollywood, Indian productions, and mainstream animation", () => {
    expect(isHollywoodProduction(media({ originCountry: ["US"], originalLanguage: "en" }))).toBe(true);
    expect(isIndianProduction(media({ originCountry: ["IN"], originalLanguage: "hi" }))).toBe(true);
    expect(isMainstreamAnimation(media({ genreIds: [16], originalLanguage: "en", originCountry: ["US"] }))).toBe(true);
    expect(isMainstreamAnimation(media({ genreIds: [16], originalLanguage: "ja", originCountry: ["JP"] }))).toBe(false);
  });

  it("groups release years newest-first and interleaves Hollywood, animation and other productions", () => {
    const items = [
      media({ id: 1, title: "Hollywood A", releaseDate: "2026-02-01", voteCount: 3000 }),
      media({ id: 2, title: "Animation A", releaseDate: "2026-03-01", genreIds: [16] }),
      media({ id: 3, title: "Other A", releaseDate: "2026-04-01", originalLanguage: "fr", originCountry: ["FR"] }),
      media({ id: 4, title: "India A", releaseDate: "2026-05-01", originalLanguage: "hi", originCountry: ["IN"] }),
      media({ id: 5, title: "Hollywood B", releaseDate: "2026-06-01", voteCount: 100 }),
      media({ id: 6, title: "Older Hollywood", releaseDate: "2025-01-01" }),
    ];
    const ranked = rankYearlyCatalogItems(items, "movie");
    expect(ranked.map((item) => item.id)).toEqual([1, 2, 5, 3, 4, 6]);
  });

  it("prioritizes Hollywood series year by year while retaining Indian series lower down", () => {
    const items = [
      media({ id: 20, mediaType: "tv", title: "Hollywood Series", releaseDate: "2026-02-01", originCountry: ["US"] }),
      media({ id: 21, mediaType: "tv", title: "International Series", releaseDate: "2026-03-01", originalLanguage: "fr", originCountry: ["FR"] }),
      media({ id: 22, mediaType: "tv", title: "Indian Series", releaseDate: "2026-04-01", originalLanguage: "hi", originCountry: ["IN"] }),
      media({ id: 23, mediaType: "tv", title: "Older Series", releaseDate: "2025-01-01", originCountry: ["GB"] }),
    ];
    expect(rankYearlyCatalogItems(items, "tv").map((item) => item.id)).toEqual([20, 21, 22, 23]);
  });

  it("does not mistake English-language Nigerian productions for Hollywood", () => {
    const nollywood = media({ id: 12, originalLanguage: "en", originCountry: ["NG"] });
    expect(isHollywoodProduction(nollywood)).toBe(false);
  });

  it("keeps Indian titles searchable but out of the Hollywood spotlight", () => {
    const india = media({ id: 10, originalLanguage: "hi", originCountry: ["IN"] });
    const hollywood = media({ id: 11, originalLanguage: "en", originCountry: ["US"] });
    expect(rankHollywoodAnimationSpotlight([india, hollywood]).map((item) => item.id)).toEqual([11]);
  });
});
