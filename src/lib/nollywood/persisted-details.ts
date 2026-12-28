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
  const incomingHasVerifiedTmdbIdentity = incoming.id > 0;
  const incomingBackdropIsVerified = Boolean(
    incoming.backdropPath && !incoming.backdropPath.includes("i.ytimg.com"),
  );
  const hasVerifiedRuntime = (detail: MovieDetail) =>
    Boolean(
      detail.runtime &&
      detail.runtime > 0 &&
      detail.runtimeSourceUrl &&
      !detail.runtimeSourceUrl.includes("youtube.com/watch") &&
      !detail.runtimeSourceUrl.includes("youtu.be/"),
    );
  const incomingHasVerifiedRuntime = hasVerifiedRuntime(incoming);
  const existingHasVerifiedRuntime = hasVerifiedRuntime(existing);
  return {
    ...existing,
    ...incoming,
    id: incomingHasVerifiedTmdbIdentity ? incoming.id : existing.id,
    title: incomingHasVerifiedTmdbIdentity ? incoming.title : existing.title,
    originalTitle: incomingHasVerifiedTmdbIdentity ? incoming.originalTitle : existing.originalTitle,
    releaseDate: incomingHasVerifiedTmdbIdentity
      ? incoming.releaseDate ?? existing.releaseDate
      : existing.releaseDate ?? incoming.releaseDate,
    releaseYear: incomingHasVerifiedTmdbIdentity
      ? incoming.releaseYear ?? existing.releaseYear ?? null
      : existing.releaseYear ?? incoming.releaseYear ?? null,
    releaseDateSourceUrl: incomingHasVerifiedTmdbIdentity
      ? incoming.releaseDateSourceUrl ?? existing.releaseDateSourceUrl
      : existing.releaseDateSourceUrl ?? incoming.releaseDateSourceUrl,
    releaseYearSourceUrl: incomingHasVerifiedTmdbIdentity
      ? incoming.releaseYearSourceUrl ?? existing.releaseYearSourceUrl
      : existing.releaseYearSourceUrl ?? incoming.releaseYearSourceUrl,
    runtime: incomingHasVerifiedRuntime
      ? incoming.runtime
      : existingHasVerifiedRuntime
        ? existing.runtime
        : null,
    runtimeSourceUrl: incomingHasVerifiedRuntime
      ? incoming.runtimeSourceUrl
      : existingHasVerifiedRuntime
        ? existing.runtimeSourceUrl
        : null,
    overview: incoming.overview?.trim() ? incoming.overview : existing.overview,
    posterPath: incoming.artworkType === "portrait_poster" && incoming.posterPath
      ? incoming.posterPath
      : existing.posterPath ?? incoming.posterPath,
    backdropPath: incomingBackdropIsVerified ? incoming.backdropPath : existing.backdropPath ?? incoming.backdropPath,
    artworkType: incoming.artworkType === "portrait_poster" ? incoming.artworkType : existing.artworkType ?? incoming.artworkType,
    originCountry: incoming.originCountry?.length ? incoming.originCountry : existing.originCountry,
    genreIds: incoming.genreIds.length ? incoming.genreIds : existing.genreIds,
    genres: incoming.genres.length ? incoming.genres : existing.genres,
    productionCompanies: incoming.productionCompanies.length ? incoming.productionCompanies : existing.productionCompanies,
    productionCountries: incoming.productionCountries.length ? incoming.productionCountries : existing.productionCountries,
    videos: incoming.videos.length ? incoming.videos : existing.videos,
    cast: incoming.cast.length ? incoming.cast : existing.cast,
    crew: incoming.crew.length ? incoming.crew : existing.crew,
    rating: incomingHasVerifiedTmdbIdentity ? incoming.rating : existing.rating,
    voteCount: incomingHasVerifiedTmdbIdentity ? incoming.voteCount : existing.voteCount,
    popularity: incomingHasVerifiedTmdbIdentity ? incoming.popularity : existing.popularity,
    originalLanguage: incomingHasVerifiedTmdbIdentity ? incoming.originalLanguage : existing.originalLanguage,
    tagline: incoming.tagline ?? existing.tagline,
    status: incomingHasVerifiedTmdbIdentity ? incoming.status : existing.status,
    budget: incoming.budget > 0 ? incoming.budget : existing.budget,
    revenue: incoming.revenue > 0 ? incoming.revenue : existing.revenue,
    homepage: incoming.homepage ?? existing.homepage,
    imdbId: incoming.imdbId ?? existing.imdbId,
    collection: incoming.collection ?? existing.collection,
    metadataEnrichmentStatus: incoming.metadataEnrichmentStatus === "verified"
      ? "verified"
      : existing.metadataEnrichmentStatus,
    synopsisSourceUrl: incoming.synopsisSourceUrl ?? existing.synopsisSourceUrl,
    sourcePublishedAt: incoming.sourcePublishedAt ?? existing.sourcePublishedAt,
  };
}
