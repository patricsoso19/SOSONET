export type MediaClassification =
  | "FULL_MOVIE"
  | "FULL_EPISODE"
  | "TRAILER"
  | "TEASER"
  | "CLIP"
  | "PREVIEW"
  | "UNAVAILABLE"
  | "UNKNOWN";

export type RightsStatus =
  | "pending_review"
  | "verified_download"
  | "verified_stream_only"
  | "permission_required"
  | "public_domain_verified"
  | "rejected"
  | "expired";

export interface MediaRightsEvidence {
  status: RightsStatus;
  permitsDownload: boolean;
  permitsHosting: boolean;
  permitsRedistribution: boolean;
  evidenceUrl: string | null;
  reviewedAt: string | null;
  validUntil: string | null;
}

export interface MediaFileVerification {
  classification: MediaClassification;
  integrityStatus: "not_checked" | "passed" | "failed";
  fileSizeBytes: number | null;
  durationSeconds: number | null;
  hasVideo: boolean | null;
  checksumSha256: string | null;
}

export interface MediaStorageVerification {
  status: "pending" | "uploading" | "stored" | "verified" | "quarantined" | "deleted" | "failed";
  provider: string;
  objectKey: string;
}

export interface DownloadEligibilityInput {
  rights: MediaRightsEvidence;
  verification: MediaFileVerification;
  storage: MediaStorageVerification;
  now?: Date;
}

/**
 * Fail-closed policy: a public source URL, a free-to-watch claim, or a trailer
 * is never sufficient to expose a direct download action.
 */
export function getDownloadEligibility(input: DownloadEligibilityInput): {
  eligible: boolean;
  reason:
    | "eligible"
    | "rights_not_verified"
    | "rights_evidence_missing"
    | "rights_expired"
    | "not_full_length"
    | "file_not_verified"
    | "storage_not_verified";
} {
  const { rights, verification, storage } = input;
  const now = input.now ?? new Date();

  if (
    !rights.evidenceUrl ||
    !rights.reviewedAt ||
    !["verified_download", "public_domain_verified"].includes(rights.status) ||
    !rights.permitsDownload ||
    !rights.permitsHosting ||
    !rights.permitsRedistribution
  ) {
    return { eligible: false, reason: rights.evidenceUrl ? "rights_not_verified" : "rights_evidence_missing" };
  }

  if (rights.validUntil && Date.parse(rights.validUntil) <= now.getTime()) {
    return { eligible: false, reason: "rights_expired" };
  }

  if (verification.classification !== "FULL_MOVIE" && verification.classification !== "FULL_EPISODE") {
    return { eligible: false, reason: "not_full_length" };
  }

  if (
    verification.integrityStatus !== "passed" ||
    !verification.fileSizeBytes ||
    verification.fileSizeBytes <= 0 ||
    !verification.durationSeconds ||
    verification.durationSeconds <= 0 ||
    verification.hasVideo !== true ||
    !verification.checksumSha256 ||
    !/^[a-f0-9]{64}$/i.test(verification.checksumSha256)
  ) {
    return { eligible: false, reason: "file_not_verified" };
  }

  if (storage.status !== "verified" || !storage.provider || !storage.objectKey) {
    return { eligible: false, reason: "storage_not_verified" };
  }

  return { eligible: true, reason: "eligible" };
}

export interface CatalogIdentity {
  title: string;
  releaseYear: number | null;
  runtimeSeconds?: number | null;
  externalId?: string | null;
}

export interface CandidateIdentity {
  title: string;
  releaseYear: number | null;
  runtimeSeconds?: number | null;
  externalId?: string | null;
}

/** Exact identity gate. Similar titles alone must never be auto-attached. */
export function assessCatalogMatch(
  catalog: CatalogIdentity,
  candidate: CandidateIdentity,
): { confidence: number; automatic: boolean; reasons: string[] } {
  const normalize = (value: string) =>
    value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const reasons: string[] = [];
  const exactExternalId = Boolean(catalog.externalId && candidate.externalId && catalog.externalId === candidate.externalId);
  const exactTitle = normalize(catalog.title) === normalize(candidate.title);
  const sameYear = catalog.releaseYear !== null && candidate.releaseYear !== null && catalog.releaseYear === candidate.releaseYear;
  const runtimeClose =
    typeof catalog.runtimeSeconds === "number" &&
    typeof candidate.runtimeSeconds === "number" &&
    Math.abs(catalog.runtimeSeconds - candidate.runtimeSeconds) <= Math.max(120, catalog.runtimeSeconds * 0.03);

  if (exactExternalId) reasons.push("external_id_exact");
  if (exactTitle) reasons.push("title_exact");
  if (sameYear) reasons.push("release_year_exact");
  if (runtimeClose) reasons.push("runtime_within_tolerance");

  const confidence = exactExternalId ? 1 : exactTitle && sameYear ? (runtimeClose ? 0.995 : 0.98) : 0;
  return { confidence, automatic: exactExternalId || (exactTitle && sameYear && runtimeClose), reasons };
}
