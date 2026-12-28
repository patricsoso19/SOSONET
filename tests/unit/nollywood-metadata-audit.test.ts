import { describe, expect, it } from "vitest";
import type { MediaSummary } from "@/lib/media-provider/types";
import { auditNollywoodMetadata } from "@/lib/nollywood/metadata-audit";

const record = (overrides: Partial<MediaSummary> = {}): MediaSummary => ({
  id: 1,
  mediaType: "movie",
  title: "Verified Film",
  originalTitle: "Verified Film",
  overview: "A source-verified story about a family facing a difficult choice.",
  posterPath: "/poster.jpg",
  backdropPath: "/backdrop.jpg",
  artworkType: "portrait_poster",
  releaseDate: "2026-01-01",
  rating: 0,
  voteCount: 0,
  popularity: 1,
  originalLanguage: "en",
  originCountry: ["NG"],
  genreIds: [],
  adult: false,
  metadataEnrichmentStatus: "verified",
  ...overrides,
});

describe("Nollywood metadata audit", () => {
  it("counts verified poster and synopsis metadata separately", () => {
    const audit = auditNollywoodMetadata([
      record(),
      record({
        id: 2,
        title: "Needs Enrichment",
        overview: "",
        posterPath: "https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg",
        artworkType: "landscape_thumbnail",
        metadataEnrichmentStatus: "needs_synopsis",
      }),
    ]);

    expect(audit).toMatchObject({
      totalMovies: 2,
      verifiedPortraitPosters: 1,
      missingPortraitPosters: 1,
      verifiedDescriptions: 1,
      awaitingSynopsisEnrichment: 1,
      missingArtwork: 0,
      incorrectMetadata: 0,
      awaitingSynopsisTitles: ["Needs Enrichment"],
    });
  });

  it("flags invalid country identity and false verified-synopsis claims", () => {
    const audit = auditNollywoodMetadata([
      record({ id: 3, originCountry: ["US"] }),
      record({ id: 4, metadataEnrichmentStatus: "verified", overview: "" }),
    ]);

    expect(audit.incorrectMetadata).toBe(2);
    expect(audit.verifiedDescriptions).toBe(1);
    expect(audit.awaitingSynopsisEnrichment).toBe(1);
  });
});
