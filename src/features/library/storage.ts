import type { LibraryRepository, LibraryState } from "./types";

export const LIBRARY_STORAGE_KEY = "sosonet.library.v1";

export const EMPTY_LIBRARY_STATE: LibraryState = {
  version: 1,
  watchlist: [],
  favorites: [],
  history: [],
};

export function createLocalStorageLibraryRepository(): LibraryRepository {
  return {
    load(): LibraryState {
      if (typeof window === "undefined") return EMPTY_LIBRARY_STATE;
      try {
        const raw = window.localStorage.getItem(LIBRARY_STORAGE_KEY);
        if (!raw) return EMPTY_LIBRARY_STATE;
        const parsed = JSON.parse(raw) as Partial<LibraryState>;
        if (parsed.version !== 1) return EMPTY_LIBRARY_STATE;
        return {
          version: 1,
          watchlist: Array.isArray(parsed.watchlist) ? parsed.watchlist : [],
          favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
          history: Array.isArray(parsed.history) ? parsed.history : [],
        };
      } catch {
        return EMPTY_LIBRARY_STATE;
      }
    },

    save(state: LibraryState): void {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore storage quota or private-mode errors gracefully
      }
    },

    clear(): void {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.removeItem(LIBRARY_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    },
  };
}
