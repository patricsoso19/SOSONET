"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { MediaSummary, MediaType } from "@/lib/media-provider/types";
import {
  createLocalStorageLibraryRepository,
  EMPTY_LIBRARY_STATE,
  LIBRARY_STORAGE_KEY,
} from "./storage";
import type { LibraryBucket, LibraryEntry, LibraryState } from "./types";

const MAX_HISTORY = 30;
const repository = createLocalStorageLibraryRepository();
const listeners = new Set<() => void>();
let cachedState: LibraryState | null = null;

function getClientSnapshot(): LibraryState {
  if (!cachedState) {
    cachedState = repository.load();
  }
  return cachedState;
}

function getServerSnapshot(): LibraryState {
  return EMPTY_LIBRARY_STATE;
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key === LIBRARY_STORAGE_KEY) {
      cachedState = repository.load();
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function emitUpdate(updater: (prev: LibraryState) => LibraryState) {
  const next = updater(getClientSnapshot());
  cachedState = next;
  repository.save(next);
  for (const listener of listeners) listener();
}

const subscribeHydration = () => () => {};

interface LibraryContextValue {
  hydrated: boolean;
  watchlist: LibraryEntry[];
  favorites: LibraryEntry[];
  history: LibraryEntry[];
  isInBucket: (bucket: LibraryBucket, mediaType: MediaType, id: number) => boolean;
  toggleItem: (bucket: "watchlist" | "favorites", item: Omit<LibraryEntry, "addedAt">) => void;
  removeItem: (bucket: LibraryBucket, mediaType: MediaType, id: number) => void;
  recordView: (item: Omit<LibraryEntry, "addedAt">) => void;
  clearBucket: (bucket: LibraryBucket) => void;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function toLibraryEntryInput(
  media: Pick<
    MediaSummary,
    "id" | "mediaType" | "title" | "posterPath" | "backdropPath" | "releaseDate" | "rating"
  >,
): Omit<LibraryEntry, "addedAt"> {
  return {
    id: media.id,
    mediaType: media.mediaType,
    title: media.title,
    posterPath: media.posterPath,
    backdropPath: media.backdropPath,
    releaseDate: media.releaseDate,
    rating: media.rating,
  };
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  const isInBucket = useCallback(
    (bucket: LibraryBucket, mediaType: MediaType, id: number) =>
      state[bucket].some((item) => item.mediaType === mediaType && item.id === id),
    [state],
  );

  const toggleItem = useCallback(
    (bucket: "watchlist" | "favorites", item: Omit<LibraryEntry, "addedAt">) => {
      emitUpdate((prev) => {
        const list = prev[bucket];
        const exists = list.some((e) => e.mediaType === item.mediaType && e.id === item.id);
        const nextList = exists
          ? list.filter((e) => !(e.mediaType === item.mediaType && e.id === item.id))
          : [{ ...item, addedAt: Date.now() }, ...list];
        return { ...prev, [bucket]: nextList };
      });
    },
    [],
  );

  const removeItem = useCallback((bucket: LibraryBucket, mediaType: MediaType, id: number) => {
    emitUpdate((prev) => ({
      ...prev,
      [bucket]: prev[bucket].filter((e) => !(e.mediaType === mediaType && e.id === id)),
    }));
  }, []);

  const recordView = useCallback((item: Omit<LibraryEntry, "addedAt">) => {
    emitUpdate((prev) => {
      const filtered = prev.history.filter(
        (e) => !(e.mediaType === item.mediaType && e.id === item.id),
      );
      const nextHistory = [{ ...item, addedAt: Date.now() }, ...filtered].slice(0, MAX_HISTORY);
      return { ...prev, history: nextHistory };
    });
  }, []);

  const clearBucket = useCallback((bucket: LibraryBucket) => {
    emitUpdate((prev) => ({ ...prev, [bucket]: [] }));
  }, []);

  const value = useMemo<LibraryContextValue>(
    () => ({
      hydrated,
      watchlist: state.watchlist,
      favorites: state.favorites,
      history: state.history,
      isInBucket,
      toggleItem,
      removeItem,
      recordView,
      clearBucket,
    }),
    [hydrated, state, isInBucket, toggleItem, removeItem, recordView, clearBucket],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error("useLibrary must be used inside a LibraryProvider");
  }
  return ctx;
}
