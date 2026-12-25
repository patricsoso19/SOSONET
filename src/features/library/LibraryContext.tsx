"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useAuth } from "@/features/auth/AuthContext";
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
  const { authenticated, user } = useAuth();
  const localState = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  const [accountState, setAccountState] = useState<LibraryState | null>(null);

  // Sync user-specific library from the server when signed in
  useEffect(() => {
    if (!authenticated || !user?.id) {
      return;
    }
    let cancelled = false;
    void fetch("/api/account/library", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Partial<LibraryState> | null) => {
        if (!cancelled && data) {
          setAccountState({
            version: 1,
            watchlist: Array.isArray(data.watchlist) ? data.watchlist : [],
            favorites: Array.isArray(data.favorites) ? data.favorites : [],
            history: Array.isArray(data.history) ? data.history : [],
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authenticated, user?.id]);

  const effectiveState = authenticated && accountState ? accountState : localState;

  const isInBucket = useCallback(
    (bucket: LibraryBucket, mediaType: MediaType, id: number) =>
      effectiveState[bucket].some((item) => item.mediaType === mediaType && item.id === id),
    [effectiveState],
  );

  const toggleItem = useCallback(
    (bucket: "watchlist" | "favorites", item: Omit<LibraryEntry, "addedAt">) => {
      const withTime: LibraryEntry = { ...item, addedAt: Date.now() };
      if (authenticated) {
        setAccountState((prev) => {
          const base = prev ?? EMPTY_LIBRARY_STATE;
          const exists = base[bucket].some(
            (e) => e.mediaType === item.mediaType && e.id === item.id,
          );
          return {
            ...base,
            [bucket]: exists
              ? base[bucket].filter((e) => !(e.mediaType === item.mediaType && e.id === item.id))
              : [withTime, ...base[bucket]],
          };
        });
        void fetch("/api/account/library", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bucket, item: withTime }),
        }).catch(() => {});
        return;
      }

      emitUpdate((prev) => {
        const list = prev[bucket];
        const exists = list.some((e) => e.mediaType === item.mediaType && e.id === item.id);
        const nextList = exists
          ? list.filter((e) => !(e.mediaType === item.mediaType && e.id === item.id))
          : [withTime, ...list];
        return { ...prev, [bucket]: nextList };
      });
    },
    [authenticated],
  );

  const removeItem = useCallback(
    (bucket: LibraryBucket, mediaType: MediaType, id: number) => {
      if (authenticated) {
        setAccountState((prev) => {
          const base = prev ?? EMPTY_LIBRARY_STATE;
          return {
            ...base,
            [bucket]: base[bucket].filter((e) => !(e.mediaType === mediaType && e.id === id)),
          };
        });
        void fetch("/api/account/library", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bucket, mediaType, id }),
        }).catch(() => {});
        return;
      }

      emitUpdate((prev) => ({
        ...prev,
        [bucket]: prev[bucket].filter((e) => !(e.mediaType === mediaType && e.id === id)),
      }));
    },
    [authenticated],
  );

  const recordView = useCallback(
    (item: Omit<LibraryEntry, "addedAt">) => {
      const withTime: LibraryEntry = { ...item, addedAt: Date.now() };
      if (authenticated) {
        setAccountState((prev) => {
          const base = prev ?? EMPTY_LIBRARY_STATE;
          const filtered = base.history.filter(
            (e) => !(e.mediaType === item.mediaType && e.id === item.id),
          );
          return { ...base, history: [withTime, ...filtered].slice(0, MAX_HISTORY) };
        });
        void fetch("/api/account/history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "media", item: withTime }),
        }).catch(() => {});
        return;
      }

      emitUpdate((prev) => {
        const filtered = prev.history.filter(
          (e) => !(e.mediaType === item.mediaType && e.id === item.id),
        );
        const nextHistory = [withTime, ...filtered].slice(0, MAX_HISTORY);
        return { ...prev, history: nextHistory };
      });
    },
    [authenticated],
  );

  const clearBucket = useCallback(
    (bucket: LibraryBucket) => {
      if (authenticated) {
        setAccountState((prev) => ({
          ...(prev ?? EMPTY_LIBRARY_STATE),
          [bucket]: [],
        }));
        void fetch("/api/account/library", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bucket, clearAll: true }),
        }).catch(() => {});
        return;
      }

      emitUpdate((prev) => ({ ...prev, [bucket]: [] }));
    },
    [authenticated],
  );

  const value = useMemo<LibraryContextValue>(
    () => ({
      hydrated,
      watchlist: effectiveState.watchlist,
      favorites: effectiveState.favorites,
      history: effectiveState.history,
      isInBucket,
      toggleItem,
      removeItem,
      recordView,
      clearBucket,
    }),
    [hydrated, effectiveState, isInBucket, toggleItem, removeItem, recordView, clearBucket],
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
