import type { MediaType } from "@/lib/media-provider/types";

export type LibraryBucket = "watchlist" | "favorites" | "history";

export interface LibraryEntry {
  id: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  rating: number;
  addedAt: number;
}

export interface LibraryState {
  version: 1;
  watchlist: LibraryEntry[];
  favorites: LibraryEntry[];
  history: LibraryEntry[];
}

export interface LibraryRepository {
  load(): LibraryState;
  save(state: LibraryState): void;
  clear(): void;
}
