import { describe, expect, it } from "vitest";
import {
  normalizePhoneNumber,
  registerEmailSchema,
  resetPasswordSchema,
  toPublicUserProfile,
  type UserRecord,
} from "@/lib/auth/types";
import {
  editDistance,
  isFuzzyMatch,
  splitTitleForHighlight,
} from "@/lib/search-utils";

describe("smart search highlighting and spelling tolerance", () => {
  it("highlights matching substrings case-insensitively", () => {
    const segments = splitTitleForHighlight("Avengers: Endgame", "aven");
    expect(segments).toEqual([
      { text: "Aven", match: true },
      { text: "gers: Endgame", match: false },
    ]);
  });

  it("handles small typos via bounded edit distance and fuzzy matching", () => {
    expect(editDistance("avngers", "avengers", 2)).toBe(1);
    expect(isFuzzyMatch("Avengers: Infinity War", "avngers")).toBe(true);
    expect(isFuzzyMatch("Avengers: Endgame", "endgmae")).toBe(true);
    expect(isFuzzyMatch("The Matrix", "interstellar")).toBe(false);
  });
});

describe("auth phone normalization (+255 Tanzania & international)", () => {
  it("normalizes Tanzanian local and spaced numbers to E.164", () => {
    expect(normalizePhoneNumber("0712 345 678", "+255")).toBe("+255712345678");
    expect(normalizePhoneNumber("+255 754 111 222", "+255")).toBe("+255754111222");
    expect(normalizePhoneNumber("255682999000", "+255")).toBe("+255682999000");
    expect(normalizePhoneNumber("00255712345678", "+255")).toBe("+255712345678");
  });

  it("accepts valid international E.164 numbers and rejects malformed ones", () => {
    expect(normalizePhoneNumber("+1 415 555 2671", "+255")).toBe("+14155552671");
    expect(normalizePhoneNumber("0712", "+255")).toBeNull();
    expect(normalizePhoneNumber("+25571234", "+255")).toBeNull();
    expect(normalizePhoneNumber("abc-def", "+255")).toBeNull();
  });
});

describe("auth schemas and profile sanitization", () => {
  it("validates email registration password rules and confirmation match", () => {
    expect(
      registerEmailSchema.safeParse({
        fullName: "Amina Juma",
        email: "amina@example.com",
        password: "Password1",
        confirmPassword: "Password1",
      }).success,
    ).toBe(true);

    expect(
      registerEmailSchema.safeParse({
        fullName: "Amina Juma",
        email: "amina@example.com",
        password: "short",
        confirmPassword: "short",
      }).success,
    ).toBe(false);

    expect(
      registerEmailSchema.safeParse({
        fullName: "Amina Juma",
        email: "amina@example.com",
        password: "Password1",
        confirmPassword: "Password2",
      }).success,
    ).toBe(false);

    expect(
      resetPasswordSchema.safeParse({
        token: "abcdefghijklmnop1234",
        password: "NewPassword9",
        confirmPassword: "NewPassword9",
      }).success,
    ).toBe(true);
  });

  it("never leaks passwordHash or private tokens in PublicUserProfile", () => {
    const user: UserRecord = {
      id: "u-123",
      fullName: "Amina Juma",
      email: "amina@example.com",
      emailVerified: true,
      phone: "+255712345678",
      phoneVerified: true,
      passwordHash: "scrypt:16384:salt:secretHash",
      avatarUrl: null,
      linkedProviders: [
        {
          provider: "google",
          providerAccountId: "g-999",
          email: "amina@example.com",
          linkedAt: "2026-12-25T00:00:00Z",
        },
      ],
      watchlist: [],
      favorites: [],
      history: [
        {
          id: 1,
          mediaType: "movie",
          title: "Sample",
          posterPath: null,
          backdropPath: null,
          releaseDate: "2026-05-01",
          rating: 7.5,
          genreIds: [28],
          addedAt: 1000,
          progressPercent: 45,
          completed: false,
        },
      ],
      searchHistory: [],
      preferences: {
        favoriteGenres: [28],
        preferredLanguages: ["en", "sw"],
        preferredCategories: ["movies"],
      },
      createdAt: "2026-12-25T00:00:00Z",
      updatedAt: "2026-12-25T00:00:00Z",
    };

    const pub = toPublicUserProfile(user) as unknown as Record<string, unknown>;
    expect(pub.passwordHash).toBeUndefined();
    expect(pub.hasPassword).toBe(true);
    expect(pub.linkedProviders).toEqual(["google"]);
    expect((pub.counts as { continueWatching: number }).continueWatching).toBe(1);
  });
});
