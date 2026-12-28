import { describe, expect, it } from "vitest";
import type { MovieDetail } from "@/lib/media-provider/types";
import { auditNollywoodMetadata } from "@/lib/nollywood/metadata-audit";

const record = (overrides: Partial<MovieDetail> = {}): MovieDetail => ({
  id: 1,
  mediaType: "movie",
  title: "Verified Film",
  originalTitle: "Verified Film",
  overview: "A source-verified story about a family facing a difficult choice.",
  posterPath: "/poster.jpg",
  backdropPath: "/backdrop.jpg",
  artworkType: "portrait_poster",
  releaseDate: "2026-01-01",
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
  runtime: 100,
  status: "Released",
  budget: 0,
  revenue: 0,
  homepage: null,
  imdbId: null,
  genres: [{ id: 18, name: "Drama" }],
  productionCompanies: [{ id: 1, name: "Verified Films", logoPath: null }],
  productionCountries: ["Nigeria"],
  collection: null,
  videos: [{ id: "trailer", key: "AAAAAAAAAAA", name: "Official Trailer", site: "YouTube", type: "Trailer", official: true, publishedAt: null }],
  cast: [{ id: 2, name: "Actor", role: "Actor", department: "Acting", profilePath: null }],
  crew: [{ id: 3, name: "Director", role: "Director", department: "Directing", profilePath: null }],
  watchProviders: null,
  recommendations: [],
  similar: [],
  ...overrides,
});

describe("Nollywood metadata audit", () => {
  it("counts complete verified movie fields independently", () => {
    const audit = auditNollywoodMetadata([
      record(),
      record({
        id: 2,
        title: "Needs Enrichment",
        overview: "",
        posterPath: "https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg",
        backdropPath: "https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg",
        artworkType: "landscape_thumbnail",
        releaseDate: null,
        releaseYear: null,
        runtime: null,
        genres: [],
        productionCountries: [],
        cast: [],
        crew: [],
        productionCompanies: [],
        videos: [],
        metadataEnrichmentStatus: "needs_synopsis",
      }),
    ]);

    expect(audit).toMatchObject({
      totalMovies: 2,
      uniqueMovies: 2,
      duplicateRecords: 0,
      verifiedPortraitPosters: 1,
      missingPortraitPosters: 1,
      missingBackdrop: 1,
      verifiedDescriptions: 1,
      awaitingSynopsisEnrichment: 1,
      missingArtwork: 0,
      missingReleaseYear: 1,
      missingRuntime: 1,
      missingGenres: 1,
      missingProductionCountry: 1,
      missingCast: 1,
      missingDirector: 1,
      missingProductionCompany: 1,
      missingOfficialTrailer: 1,
      unresolvedRecords: 1,
    });
    expect(audit.recordsRequiringReview[0]?.missingFields).toContain("fullMovieRuntime");
  });

  it("accepts a separately verified year without a full release date", () => {
    const audit = auditNollywoodMetadata([record({ releaseDate: null, releaseYear: "2026" })]);
    expect(audit.missingReleaseYear).toBe(0);
  });

  it("flags a production-country result that does not verify Nigerian identity", () => {
    const audit = auditNollywoodMetadata([
      record({ id: 3, originCountry: ["US"], productionCountries: ["United States"] }),
    ]);
    expect(audit.wrongProductionCountry).toBe(1);
    expect(audit.recordsRequiringReview[0]?.missingFields).toContain("verifyNigerianProductionIdentity");
  });

  it("reports duplicate stable identifiers", () => {
    const audit = auditNollywoodMetadata([record(), record({ title: "Duplicate row" })]);
    expect(audit).toMatchObject({ totalMovies: 2, uniqueMovies: 1, duplicateRecords: 1 });
  });
});
