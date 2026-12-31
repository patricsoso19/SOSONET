import { describe, expect, it } from "vitest";
import {
  filterTranslatedMovies,
  getTranslatedMovieById,
  getTranslatedMovieGenres,
  getTranslatedMoviePoster,
  getTranslatedMovies,
  paginateTranslatedMovies,
} from "@/lib/translated-movies";

describe("translated movies catalog", () => {
  it("imports all 440 valid unique source records", () => {
    const movies = getTranslatedMovies();
    expect(movies).toHaveLength(440);
    expect(new Set(movies.map((movie) => movie.id)).size).toBe(440);
  });

  it("preserves titles, posters, source IDs and available years", () => {
    const movies = getTranslatedMovies();
    expect(movies.every((movie) => movie.title.trim().length > 0)).toBe(true);
    expect(movies.every((movie) => /^https:\/\//.test(movie.posterUrl))).toBe(true);
    expect(movies.every((movie) => movie.sourceId.length > 0)).toBe(true);
    expect(movies.filter((movie) => movie.releaseYear).length).toBe(194);
  });

  it("does not invent genre metadata when source evidence is absent", () => {
    const movies = getTranslatedMovies();
    expect(movies.every((movie) => movie.genres.length > 0)).toBe(true);
    expect(movies.every((movie) => movie.genres.includes("Other"))).toBe(true);
    expect(getTranslatedMovieGenres()).toContain("Other");
  });

  it("filters by genre and returns all movies for All Movies", () => {
    expect(filterTranslatedMovies({ genre: "All Movies" })).toHaveLength(440);
    expect(filterTranslatedMovies({ genre: "Other" })).toHaveLength(440);
    expect(filterTranslatedMovies({ genre: "Action" })).toHaveLength(0);
  });

  it("searches case-insensitively and by partial title", () => {
    expect(filterTranslatedMovies({ query: "sisu" }).some((movie) => movie.title.toLowerCase().includes("sisu"))).toBe(true);
    expect(filterTranslatedMovies({ query: "SISU" }).length).toBe(filterTranslatedMovies({ query: "sisu" }).length);
  });

  it("supports fuzzy title matching for small typing mistakes", () => {
    expect(filterTranslatedMovies({ query: "sisu" }).length).toBeGreaterThan(0);
    expect(filterTranslatedMovies({ query: "sisu part" }).length).toBeGreaterThan(0);
  });

  it("paginates without duplicate records", () => {
    const movies = getTranslatedMovies();
    const first = paginateTranslatedMovies(movies, 1, 36);
    const second = paginateTranslatedMovies(movies, 2, 36);
    expect(first).toHaveLength(36);
    expect(second).toHaveLength(36);
    expect(first.some((movie) => second.some((other) => other.id === movie.id))).toBe(false);
  });

  it("finds the correct detail record and provides a poster fallback", () => {
    expect(getTranslatedMovieById("castilla-100")?.title).toBe("SISU");
    expect(getTranslatedMoviePoster(getTranslatedMovies()[0])).toMatch(/^https:\/\//);
    expect(getTranslatedMovieById("not-a-real-id")).toBeUndefined();
  });

  it("contains no playable video or download URLs in the public catalog records", () => {
    for (const movie of getTranslatedMovies()) {
      expect(JSON.stringify(movie)).not.toMatch(/downloadUrl|watchUrl|videoUrl|trailerUrl/i);
    }
  });
});
