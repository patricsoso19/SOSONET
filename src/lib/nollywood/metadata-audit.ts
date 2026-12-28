import type { MediaSummary } from "@/lib/media-provider/types";

export interface NollywoodMetadataAudit {
  totalMovies: number;
  verifiedPortraitPosters: number;
  missingPortraitPosters: number;
  verifiedDescriptions: number;
  awaitingSynopsisEnrichment: number;
  missingArtwork: number;
  incorrectMetadata: number;
  awaitingSynopsisTitles: string[];
}

/** Audits only records supplied by the active Nollywood discovery/catalog pipeline. */
export function auditNollywoodMetadata(records: MediaSummary[]): NollywoodMetadataAudit {
  const movies = records.filter((record) => record.mediaType === "movie");
  const hasVerifiedSynopsis = (record: MediaSummary) =>
    record.metadataEnrichmentStatus === "verified" && Boolean(record.overview?.trim());
  const hasPortraitPoster = (record: MediaSummary) =>
    record.artworkType === "portrait_poster" && Boolean(record.posterPath?.trim());
  const hasValidIdentity = (record: MediaSummary) =>
    Boolean(
      record.title.trim() &&
      record.originCountry?.some((country) => country.toUpperCase() === "NG") &&
      !(record.metadataEnrichmentStatus === "verified" && !record.overview.trim()) &&
      !(record.artworkType === "portrait_poster" && !record.posterPath),
    );

  const verifiedDescriptions = movies.filter(hasVerifiedSynopsis).length;
  const verifiedPortraitPosters = movies.filter(hasPortraitPoster).length;

  return {
    totalMovies: movies.length,
    verifiedPortraitPosters,
    missingPortraitPosters: movies.length - verifiedPortraitPosters,
    verifiedDescriptions,
    awaitingSynopsisEnrichment: movies.length - verifiedDescriptions,
    missingArtwork: movies.filter((record) => !record.posterPath?.trim()).length,
    incorrectMetadata: movies.filter((record) => !hasValidIdentity(record)).length,
    awaitingSynopsisTitles: movies
      .filter((record) => !hasVerifiedSynopsis(record))
      .map((record) => record.title),
  };
}
