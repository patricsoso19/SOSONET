import { describe, expect, it } from "vitest";
import {
  buildImageUrl,
  extractYouTubeKey,
  formatCurrency,
  formatDate,
  formatRating,
  formatRuntime,
  formatYear,
  getCountryName,
  getLanguageName,
  isReleased2026OrLater,
  isTmdbImageUrl,
} from "@/lib/format";
import {
  discoverQuerySchema,
  isSafeExternalUrl,
  isSafeMovieActionUrl,
  parsePositiveInt,
  searchQuerySchema,
} from "@/lib/security";

describe("format utilities", () => {
  it("formats runtime accurately", () => {
    expect(formatRuntime(136)).toBe("2h 16m");
    expect(formatRuntime(60)).toBe("1h");
    expect(formatRuntime(45)).toBe("45m");
    expect(formatRuntime(null)).toBe("");
  });

  it("formats dates, years, ratings, currency, and language labels", () => {
    expect(formatYear("1999-03-31")).toBe("1999");
    expect(formatYear(null)).toBe("");
    expect(formatYear("TBA")).toBe("");
    expect(formatDate("2024-05-01")).toBe("May 1, 2024");
    expect(formatDate(null)).toBe("");
    expect(formatRating(8.24)).toBe("8.2");
    expect(formatRating(0)).toBe("NR");
    expect(formatCurrency(63000000)).toBe("$63,000,000");
    expect(getLanguageName("ja")).toBe("Japanese");
    expect(getCountryName("kr")).toBe("South Korea");
    expect(getCountryName("zz")).toBe("ZZ");
  });

  it("builds TMDB image URLs safely", () => {
    expect(buildImageUrl("/abc.jpg", "w500")).toBe("https://image.tmdb.org/t/p/w500/abc.jpg");
    expect(buildImageUrl(null, "w500")).toBeNull();
    expect(isTmdbImageUrl("https://image.tmdb.org/t/p/w500/abc.jpg")).toBe(true);
    expect(isTmdbImageUrl("/images/poster-fallback.svg")).toBe(true);
    expect(isTmdbImageUrl("https://example.com/poster.jpg")).toBe(false);
  });

  it("enforces 2026+ release date check accurately", () => {
    expect(isReleased2026OrLater("2026-01-01")).toBe(true);
    expect(isReleased2026OrLater("2027-05-14")).toBe(true);
    expect(isReleased2026OrLater("2025-12-31")).toBe(false);
    expect(isReleased2026OrLater("1999-03-31")).toBe(false);
    expect(isReleased2026OrLater(null)).toBe(false);
    expect(isReleased2026OrLater("")).toBe(false);
  });

  it("extracts YouTube video keys from supported formats", () => {
    expect(extractYouTubeKey("vKQi3bBA1y8")).toBe("vKQi3bBA1y8");
    expect(extractYouTubeKey("https://youtu.be/vKQi3bBA1y8")).toBe("vKQi3bBA1y8");
    expect(extractYouTubeKey("https://www.youtube.com/watch?v=vKQi3bBA1y8")).toBe("vKQi3bBA1y8");
    expect(extractYouTubeKey("https://www.youtube-nocookie.com/embed/vKQi3bBA1y8")).toBe("vKQi3bBA1y8");
    expect(extractYouTubeKey("https://vimeo.com/123456")).toBeNull();
    expect(extractYouTubeKey(null)).toBeNull();
  });
});

describe("security helpers", () => {
  it("validates positive integer IDs", () => {
    expect(parsePositiveInt("603")).toBe(603);
    expect(parsePositiveInt("0")).toBeNull();
    expect(parsePositiveInt("-5")).toBeNull();
    expect(parsePositiveInt("603;DROP")).toBeNull();
  });

  it("validates search queries and rejects empty or oversized input", () => {
    expect(searchQuerySchema.safeParse({ q: "Matrix" }).success).toBe(true);
    expect(searchQuerySchema.safeParse({ q: "   " }).success).toBe(false);
    expect(searchQuerySchema.safeParse({ q: "a".repeat(200) }).success).toBe(false);
  });

  it("validates discover filter params including country and date bounds", () => {
    expect(
      discoverQuerySchema.safeParse({
        type: "movie",
        releaseDateGte: "2026-01-01",
        releaseDateLte: "2026-12-31",
        originCountry: "KR",
        voteCountGte: "50",
      }).success,
    ).toBe(true);
    expect(
      discoverQuerySchema.safeParse({
        type: "movie",
        releaseDateGte: "2026/01/01",
      }).success,
    ).toBe(false);
    expect(
      discoverQuerySchema.safeParse({
        type: "tv",
        originCountry: "kor",
      }).success,
    ).toBe(false);
  });

  it("allows only http/https external URLs", () => {
    expect(isSafeExternalUrl("https://www.themoviedb.org")).toBe(true);
    expect(isSafeExternalUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeExternalUrl(null)).toBe(false);
  });

  it("never treats YouTube watch or video CDN URLs as SosoNet playback or direct downloads", () => {
    expect(isSafeMovieActionUrl("https://stream.example.com/movie.mp4")).toBe(true);
    expect(isSafeMovieActionUrl("https://www.youtube.com/watch?v=abcdefghijk")).toBe(false);
    expect(isSafeMovieActionUrl("https://youtu.be/abcdefghijk")).toBe(false);
    expect(isSafeMovieActionUrl("https://www.youtube-nocookie.com/embed/abcdefghijk")).toBe(false);
    expect(isSafeMovieActionUrl("https://rr.googlevideo.com/videoplayback")).toBe(false);
    expect(isSafeMovieActionUrl(null)).toBe(false);
  });
});
