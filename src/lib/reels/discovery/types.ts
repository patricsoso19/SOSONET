import type { ReelGenreTag, ReelLinkedMedia, ReelSourceType } from "../types";

export type RightsStatus =
  | "authorized_host"
  | "official_embed_only"
  | "pending_verification"
  | "permission_required"
  | "rights_expired"
  | "unauthorized_blocked";

export type VerificationStatus = "verified" | "needs_review" | "unidentified";

export type AiProviderStatus = "ok" | "unconfigured" | "rate_limited" | "unavailable";

export type ReviewStatus =
  | "pending_review"
  | "approved"
  | "published"
  | "rejected"
  | "unidentified"
  | "duplicate"
  | "rights_required";

export type ConfidenceLevel = "high" | "medium" | "low" | "none";

export type SourcePlatform =
  | "creator_upload"
  | "admin_curated"
  | "youtube_shorts_api"
  | "tiktok_official_api"
  | "instagram_graph_api"
  | "facebook_video_api"
  | "licensed_provider";

export interface AdminDecisionRecord {
  id: string;
  action:
    | "approve"
    | "reject"
    | "publish"
    | "unpublish"
    | "verify_rights"
    | "update_match"
    | "update_genres"
    | "reidentify"
    | "flag_duplicate";
  note: string | null;
  actor: string;
  timestamp: string;
}

export interface MovieMatchCandidate {
  mediaType: "movie" | "tv";
  tmdbId: number;
  title: string;
  originalTitle: string;
  year: string;
  rating: number;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  originalLanguage: string;
  genreIds: number[];
  genreSlugs: ReelGenreTag[];
  castNames: string[];
  score: number;
  href: string;
}

export interface AiIdentificationResult {
  confidence: number;
  confidenceLevel: ConfidenceLevel;
  verificationStatus: VerificationStatus;
  matched: MovieMatchCandidate | null;
  candidates: MovieMatchCandidate[];
  detectedLanguage: string | null;
  suggestedCaption: string | null;
  suggestedGenres: ReelGenreTag[];
  reasoning: string;
  evidence: string[];
  usedLlm: boolean;
  aiProviderStatus?: AiProviderStatus;
}

export interface DiscoveryCandidate {
  sourcePlatform: SourcePlatform;
  sourceVideoId: string;
  sourceType: ReelSourceType;
  videoUrl: string | null;
  embedUrl: string | null;
  thumbnailUrl: string | null;
  creatorName: string;
  creatorHandle: string | null;
  creatorAvatarUrl: string | null;
  title: string;
  caption: string;
  transcript?: string | null;
  hashtags: string[];
  durationSeconds: number | null;
  rightsStatus: RightsStatus;
  rightsBasis: string;
  rightsExpiresAt?: string | null;
  perceptualHash?: string | null;
  publishedAt?: string;
  explicitGenres?: ReelGenreTag[];
  explicitLinkedMedia?: ReelLinkedMedia | null;
}

export interface IntegrationStatus {
  id: string;
  name: string;
  category: "video_source" | "ai" | "metadata" | "database";
  configured: boolean;
  mode: "live" | "embed_only" | "unconfigured";
  requiredEnvVars: string[];
  missingEnvVars: string[];
  notes: string;
}

export interface DiscoveryJobRecord {
  id: string;
  startedAt: string;
  completedAt: string | null;
  trigger: "manual" | "scheduled" | "retry";
  query: string;
  genreFilter: ReelGenreTag | "all";
  platforms: SourcePlatform[];
  autoPublishEnabled: boolean;
  maxResultsPerPlatform?: number;
  status: "running" | "completed" | "partial" | "failed";
  discoveredCount: number;
  publishedCount: number;
  approvedCount: number;
  pendingReviewCount: number;
  unidentifiedCount: number;
  duplicateCount: number;
  rightsRequiredCount: number;
  rejectedTrailerOrRightsCount: number;
  failedCount: number;
  quotaUsed: number;
  errors: string[];
  retryCount?: number;
  maxRetries?: number;
  retryable?: boolean;
  lastError?: string | null;
  nextRetryAt?: string | null;
  parentJobId?: string | null;
}

export interface ReelsAnalyticsSummary {
  totalDiscovered: number;
  totalApproved: number;
  totalPublished: number;
  totalPendingReview: number;
  totalUnidentified: number;
  totalDuplicates: number;
  totalRightsRequired: number;
  totalRejected: number;
  uniqueMoviesRepresented: number;
  totalViews: number;
  totalLikes: number;
  totalSaves: number;
  totalComments: number;
  totalWatchNowClicks: number;
  totalDownloadClicks: number;
  totalPlaybackErrors: number;
  identificationAccuracyEstimate: number | null;
  topLiked: { id: string; title: string; movieTitle: string | null; count: number }[];
  topWatched: { id: string; title: string; movieTitle: string | null; count: number }[];
  topSaved: { id: string; title: string; movieTitle: string | null; count: number }[];
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  reason: "source_id" | "url_fingerprint" | "perceptual_hash" | "caption_similarity" | null;
  matchedReelId: string | null;
  similarity: number;
}
