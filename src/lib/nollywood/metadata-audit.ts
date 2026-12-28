import type { MovieDetail } from "@/lib/media-provider/types";

export interface NollywoodMetadataAuditRecord {
  id: number;
  title: string;
  missingFields: string[];
}

export interface NollywoodMetadataAudit {
  totalMovies: number;
  uniqueMovies: number;
  duplicateRecords: number;
  verifiedPortraitPosters: number;
  missingPortraitPosters: number;
  verifiedDescriptions: number;
  awaitingSynopsisEnrichment: number;
  missingArtwork: number;
  missingBackdrop: number;
  missingReleaseYear: number;
  missingRuntime: number;
  missingGenres: number;
  missingProductionCountry: number;
  wrongProductionCountry: number;
  missingCast: number;
  missingDirector: number;
  missingProductionCompany: number;
  missingOfficialTrailer: number;
  unresolvedRecords: number;
  recordsRequiringReview: NollywoodMetadataAuditRecord[];
}

/** Audits every movie record supplied by the active discovery/catalog pipeline. */
export function auditNollywoodMetadata(records: MovieDetail[]): NollywoodMetadataAudit {
  const movies = records.filter((record) => record.mediaType === "movie");
  const uniqueIds = new Set(movies.map((record) => record.id));
  const hasVerifiedSynopsis = (record: MovieDetail) =>
    record.metadataEnrichmentStatus === "verified" && Boolean(record.overview?.trim());
  const hasPortraitPoster = (record: MovieDetail) =>
    record.artworkType === "portrait_poster" && Boolean(record.posterPath?.trim());
  const missingFields = (record: MovieDetail) => {
    const missing: string[] = [];
    if (!hasPortraitPoster(record)) missing.push("portraitPoster");
    if (!record.backdropPath?.startsWith("/")) missing.push("verifiedBackdrop");
    if (!(record.releaseDate || record.releaseYear)) missing.push("verifiedReleaseYear");
    if (!(record.runtime && record.runtime > 0)) missing.push("fullMovieRuntime");
    if (!record.genres.length) missing.push("genres");
    if (!record.productionCountries.length) missing.push("productionCountry");
    else if (
      !record.originCountry?.some((country) => country.toUpperCase() === "NG") &&
      !record.productionCountries.some((country) => /nigeria/i.test(country))
    ) missing.push("verifyNigerianProductionIdentity");
    if (!record.cast.length) missing.push("cast");
    if (!record.crew.some((person) => /director/i.test(person.role))) missing.push("director");
    if (!record.productionCompanies.length) missing.push("productionCompany");
    if (!record.videos.some((video) => video.site === "YouTube" && video.official)) missing.push("officialTrailer");
    if (!hasVerifiedSynopsis(record)) missing.push("verifiedSynopsis");
    return missing;
  };
  const recordsRequiringReview = movies.flatMap((record) => {
    const missing = missingFields(record);
    return missing.length
      ? [{ id: record.id, title: record.title, missingFields: missing }]
      : [];
  });
  const verifiedDescriptions = movies.filter(hasVerifiedSynopsis).length;
  const verifiedPortraitPosters = movies.filter(hasPortraitPoster).length;

  return {
    totalMovies: movies.length,
    uniqueMovies: uniqueIds.size,
    duplicateRecords: movies.length - uniqueIds.size,
    verifiedPortraitPosters,
    missingPortraitPosters: movies.length - verifiedPortraitPosters,
    verifiedDescriptions,
    awaitingSynopsisEnrichment: movies.length - verifiedDescriptions,
    missingArtwork: movies.filter((record) => !record.posterPath?.trim()).length,
    missingBackdrop: movies.filter((record) => !record.backdropPath?.startsWith("/")).length,
    missingReleaseYear: movies.filter((record) => !(record.releaseDate || record.releaseYear)).length,
    missingRuntime: movies.filter((record) => !(record.runtime && record.runtime > 0)).length,
    missingGenres: movies.filter((record) => !record.genres.length).length,
    missingProductionCountry: movies.filter((record) => !record.productionCountries.length).length,
    wrongProductionCountry: movies.filter((record) =>
      Boolean(record.productionCountries.length) &&
      !record.originCountry?.some((country) => country.toUpperCase() === "NG") &&
      !record.productionCountries.some((country) => /nigeria/i.test(country)),
    ).length,
    missingCast: movies.filter((record) => !record.cast.length).length,
    missingDirector: movies.filter((record) => !record.crew.some((person) => /director/i.test(person.role))).length,
    missingProductionCompany: movies.filter((record) => !record.productionCompanies.length).length,
    missingOfficialTrailer: movies.filter((record) =>
      !record.videos.some((video) => video.site === "YouTube" && video.official),
    ).length,
    unresolvedRecords: recordsRequiringReview.length,
    recordsRequiringReview,
  };
}
