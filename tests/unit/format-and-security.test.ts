import { describe, expect, it } from "vitest";
import {
  buildImageUrl,
  formatCurrency,
  formatDate,
  formatRating,
  formatRuntime,
  formatYear,
  getLanguageName,
} from "@/lib/format";
import { isSafeExternalUrl, parsePositiveInt, searchQuerySchema } from "@/lib/security";

describe("format utilities", () => {
  it("formats runtime accurately", () => {
    expect(formatRuntime(136)).toBe("2h 16m");
    expect(formatRuntime(60)).toBe("1h");
    expect(formatRuntime(45)).toBe("45m");
    expect(formatRuntime(null)).toBe("—");
  });

  it("formats dates, years, ratings, currency, and language labels", () => {
    expect(formatYear("1999-03-31")).toBe("1999");
    expect(formatYear(null)).toBe("TBA");
    expect(formatDate("2024-05-01")).toBe("May 1, 2024");
    expect(formatRating(8.24)).toBe("8.2");
    expect(formatRating(0)).toBe("NR");
    expect(formatCurrency(63000000)).toBe("$63,000,000");
    expect(getLanguageName("ja")).toBe("Japanese");
  });

  it("builds TMDB image URLs safely", () => {
    expect(buildImageUrl("/abc.jpg", "w500")).toBe("https://image.tmdb.org/t/p/w500/abc.jpg");
    expect(buildImageUrl(null, "w500")).toBeNull();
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

  it("allows only http/https external URLs", () => {
    expect(isSafeExternalUrl("https://www.themoviedb.org")).toBe(true);
    expect(isSafeExternalUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeExternalUrl(null)).toBe(false);
  });
});
