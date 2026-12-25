import { describe, expect, it } from "vitest";
import { createLocalStorageLibraryRepository, LIBRARY_STORAGE_KEY } from "@/features/library/storage";

describe("localStorage LibraryRepository", () => {
  it("persists, reloads, and clears library state safely", () => {
    window.localStorage.clear();
    const repo = createLocalStorageLibraryRepository();

    expect(repo.load()).toEqual({
      version: 1,
      watchlist: [],
      favorites: [],
      history: [],
    });

    const sample = {
      version: 1 as const,
      watchlist: [
        {
          id: 603,
          mediaType: "movie" as const,
          title: "The Matrix",
          posterPath: "/poster.jpg",
          backdropPath: null,
          releaseDate: "1999-03-31",
          rating: 8.2,
          addedAt: 1000,
        },
      ],
      favorites: [],
      history: [],
    };

    repo.save(sample);
    expect(window.localStorage.getItem(LIBRARY_STORAGE_KEY)).toBeTruthy();
    expect(repo.load().watchlist).toHaveLength(1);
    expect(repo.load().watchlist[0]?.title).toBe("The Matrix");

    repo.clear();
    expect(repo.load().watchlist).toHaveLength(0);
  });

  it("handles corrupted JSON gracefully", () => {
    window.localStorage.setItem(LIBRARY_STORAGE_KEY, "{not-valid-json");
    const repo = createLocalStorageLibraryRepository();
    expect(repo.load().watchlist).toEqual([]);
  });
});
