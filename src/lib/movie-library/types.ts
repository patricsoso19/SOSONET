export type MovieLicenseKind = "public_domain" | "cc0" | "cc_by" | "cc_by_sa" | "cc_by_nd";
export type MovieAssetStatus = "discovered" | "eligible" | "downloading" | "stored" | "failed" | "needs_review";

export interface MovieSourceFile {
  name: string;
  format: string;
  sizeBytes: number;
  durationSeconds: number | null;
  downloadUrl: string;
  mimeType: string;
}

export interface DiscoveredMovie {
  source: "internet_archive";
  sourceId: string;
  sourcePageUrl: string;
  title: string;
  description: string;
  year: number | null;
  runtimeSeconds: number | null;
  creator: string | null;
  country: string | null;
  licenseUrl: string;
  licenseKind: MovieLicenseKind;
  files: MovieSourceFile[];
}

export interface StoredMovieAsset {
  id: string;
  source: "internet_archive";
  sourceId: string;
  title: string;
  sourcePageUrl: string;
  licenseUrl: string;
  licenseKind: MovieLicenseKind;
  sourceFileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  storageBucket: string;
  storagePath: string;
  playbackUrl: string;
  downloadUrl: string;
  status: "stored";
  verifiedAt: string;
}

export interface IngestionReport {
  discovered: number;
  eligible: number;
  acquired: number;
  verified: number;
  failed: number;
  skippedDuplicates: number;
  errors: Array<{ sourceId: string; reason: string }>;
}
