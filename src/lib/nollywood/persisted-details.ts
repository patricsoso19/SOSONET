import "server-only";

import type { MovieDetail } from "@/lib/media-provider/types";
import { readReelsDocument } from "@/lib/reels/storage-adapter";

export interface PersistedNollywoodDetail {
  videoId: string;
  detail: MovieDetail;
  lastAuditedAt: string;
  identityConfidence: "high" | "unverified";
  fieldSources: Record<string, string | null>;
}

export interface PersistedNollywoodDetailsDocument {
  version: 1;
  updatedAt: string;
  records: PersistedNollywoodDetail[];
}

export async function readPersistedNollywoodDetails(): Promise<PersistedNollywoodDetail[]> {
  try {
    const document = await readReelsDocument<PersistedNollywoodDetailsDocument>("nollywood-enriched-details-v1");
    return Array.isArray(document?.records) ? document.records : [];
  } catch (error) {
    console.error("[Nollywood details] Could not read durable enriched details.", error);
    return [];
  }
}

export async function getPersistedNollywoodMovieDetail(videoId: string): Promise<MovieDetail | null> {
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
  const records = await readPersistedNollywoodDetails();
  return records.find((record) => record.videoId === videoId)?.detail ?? null;
}

/** Preserve existing verified fields when a later provider refresh is weaker or unavailable. */
export function mergeVerifiedMovieDetail(existing: MovieDetail | undefined, incoming: MovieDetail): MovieDetail {
  if (!existing) return incoming;
  return {
    ...existing,
    ...incoming,
    releaseDate: incoming.releaseDate ?? existing.releaseDate,
    releaseYear: incoming.releaseYear ?? existing.releaseYear ?? null,
    runtime: incoming.runtime && incoming.runtime > 0 ? incoming.runtime : existing.runtime,
    overview: incoming.overview?.trim() ? incoming.overview : existing.overview,
    posterPath: incoming.artworkType === "portrait_poster" && incoming.posterPath
      ? incoming.posterPath
      : existing.posterPath ?? incoming.posterPath,
    backdropPath: incoming.backdropPath ?? existing.backdropPath,
    artworkType: incoming.artworkType === "portrait_poster" ? incoming.artworkType : existing.artworkType ?? incoming.artworkType,
    originCountry: incoming.originCountry?.length ? incoming.originCountry : existing.originCountry,
    genres: incoming.genres.length ? incoming.genres : existing.genres,
    productionCompanies: incoming.productionCompanies.length ? incoming.productionCompanies : existing.productionCompanies,
    productionCountries: incoming.productionCountries.length ? incoming.productionCountries : existing.productionCountries,
    videos: incoming.videos.length ? incoming.videos : existing.videos,
    cast: incoming.cast.length ? incoming.cast : existing.cast,
    crew: incoming.crew.length ? incoming.crew : existing.crew,
    metadataEnrichmentStatus: incoming.metadataEnrichmentStatus === "verified"
      ? "verified"
      : existing.metadataEnrichmentStatus,
    synopsisSourceUrl: incoming.synopsisSourceUrl ?? existing.synopsisSourceUrl,
    sourcePublishedAt: incoming.sourcePublishedAt ?? existing.sourcePublishedAt,
  };
}
