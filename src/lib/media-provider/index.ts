import "server-only";
import { TmdbMediaProvider } from "./tmdb/adapter";
import type { MediaProvider } from "./types";

let providerInstance: MediaProvider | null = null;

export function getMediaProvider(): MediaProvider {
  if (!providerInstance) {
    providerInstance = new TmdbMediaProvider();
  }
  return providerInstance;
}

export * from "./types";
