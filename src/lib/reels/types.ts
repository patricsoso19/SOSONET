import { z } from "zod";
import type {
  AdminDecisionRecord,
  ConfidenceLevel,
  MovieMatchCandidate,
  ReviewStatus,
  RightsStatus,
  SourcePlatform,
  VerificationStatus,
} from "./discovery/types";

export const rightsStatusSchema = z.enum([
  "authorized_host",
  "official_embed_only",
  "pending_verification",
  "permission_required",
  "rights_expired",
  "unauthorized_blocked",
]);

export const reviewStatusSchema = z.enum([
  "pending_review",
  "approved",
  "published",
  "rejected",
  "unidentified",
  "duplicate",
  "rights_required",
]);

export function buildCanonicalMediaHref(mediaType: "movie" | "tv", movieId: number): string {
  return `/${mediaType}/${movieId}`;
}

export function isSafeInternalMediaHref(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (trimmed.startsWith("//")) return false;
  return /^\/(movie|tv)\/\d+$/.test(trimmed);
}

/**
 * Validates that a Reel's linked media relationship is strictly canonical:
 * - movieId must be a positive integer
 * - href must equal `/${mediaType}/${movieId}`
 * Never falls back to a random movie or guessed slug.
 */
export function hasVerifiedCanonicalMedia(
  linkedMedia: ReelLinkedMedia | null | undefined,
): linkedMedia is ReelLinkedMedia {
  if (!linkedMedia) return false;
  if (linkedMedia.mediaType !== "movie" && linkedMedia.mediaType !== "tv") return false;
  if (!Number.isInteger(linkedMedia.movieId) || linkedMedia.movieId <= 0) return false;
  return linkedMedia.href === buildCanonicalMediaHref(linkedMedia.mediaType, linkedMedia.movieId);
}

export type ReelGenreSlug =
  | "all"
  | "action"
  | "comedy"
  | "romance"
  | "horror"
  | "drama"
  | "thriller"
  | "sci-fi"
  | "animation"
  | "adventure"
  | "fantasy"
  | "documentary";

export interface ReelGenreDef {
  slug: ReelGenreSlug;
  label: string;
  tmdbMovieGenreId: number | null;
  tmdbTvGenreId: number | null;
}

export const REEL_GENRES: ReelGenreDef[] = [
  { slug: "all", label: "ALL", tmdbMovieGenreId: null, tmdbTvGenreId: null },
  { slug: "action", label: "ACTION", tmdbMovieGenreId: 28, tmdbTvGenreId: 10759 },
  { slug: "comedy", label: "COMEDY", tmdbMovieGenreId: 35, tmdbTvGenreId: 35 },
  { slug: "romance", label: "ROMANCE", tmdbMovieGenreId: 10749, tmdbTvGenreId: 10749 },
  { slug: "horror", label: "HORROR", tmdbMovieGenreId: 27, tmdbTvGenreId: 27 },
  { slug: "drama", label: "DRAMA", tmdbMovieGenreId: 18, tmdbTvGenreId: 18 },
  { slug: "thriller", label: "THRILLER", tmdbMovieGenreId: 53, tmdbTvGenreId: 53 },
  { slug: "sci-fi", label: "SCI-FI", tmdbMovieGenreId: 878, tmdbTvGenreId: 10765 },
  { slug: "animation", label: "ANIMATION", tmdbMovieGenreId: 16, tmdbTvGenreId: 16 },
  { slug: "adventure", label: "ADVENTURE", tmdbMovieGenreId: 12, tmdbTvGenreId: 10759 },
  { slug: "fantasy", label: "FANTASY", tmdbMovieGenreId: 14, tmdbTvGenreId: 10765 },
  { slug: "documentary", label: "DOCUMENTARY", tmdbMovieGenreId: 99, tmdbTvGenreId: 99 },
];

export type ReelGenreTag = Exclude<ReelGenreSlug, "all">;

const GENRE_BY_SLUG = new Map<string, ReelGenreDef>(REEL_GENRES.map((g) => [g.slug, g]));

export const reelIdSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_-]{2,80}$/, "Invalid reel identifier.");

export type ReelSourceType =
  | "direct_video"
  | "tiktok_embed"
  | "instagram_embed"
  | "facebook_embed"
  | "youtube_shorts";

const ALLOWED_EMBED_HOSTS = new Set([
  "www.tiktok.com",
  "www.instagram.com",
  "www.facebook.com",
  "www.youtube-nocookie.com",
]);

export function isAllowedSocialEmbedUrl(raw: string | null | undefined): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" && ALLOWED_EMBED_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function isAllowedDirectVideoUrl(raw: string | null | undefined): boolean {
  if (!raw) return false;
  if (raw.startsWith("/") && !raw.startsWith("//")) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export interface ReelLinkedMedia {
  mediaType: "movie" | "tv";
  movieId: number;
  title: string;
  year: string;
  rating: number;
  posterPath: string | null;
  backdropPath: string | null;
  href: string;
  watchNowUrl: string | null;
  downloadUrl: string | null;
}

/**
 * Genuine short-form social video record stored in data/sosonet-reels-videos.json
 * (or PostgreSQL `reel_videos` table in cloud deployments).
 * Never populated from TMDB movie trailers.
 */
export interface StoredShortVideo {
  id: string;
  sourceType: ReelSourceType;
  videoUrl: string | null;
  embedUrl: string | null;
  thumbnailUrl: string | null;
  creatorName: string;
  creatorHandle: string | null;
  creatorAvatarUrl: string | null;
  title: string;
  caption: string;
  hashtags: string[];
  genreSlugs: ReelGenreTag[];
  linkedMedia: ReelLinkedMedia | null;
  durationSeconds: number | null;
  releaseYear?: number | null;
  status: "published" | "draft";
  publishedAt: string;
  createdAt: string;
  // Intelligent Reels Discovery & Governance Metadata (optional for backwards compatibility)
  sourcePlatform?: SourcePlatform;
  sourceVideoId?: string;
  rightsStatus?: RightsStatus;
  rightsBasis?: string;
  rightsExpiresAt?: string | null;
  reviewStatus?: ReviewStatus;
  contentFingerprint?: string;
  perceptualHash?: string | null;
  aiConfidence?: number;
  aiConfidenceLevel?: ConfidenceLevel;
  aiVerificationStatus?: VerificationStatus;
  aiReasoning?: string;
  aiEvidence?: string[];
  aiCandidateMatches?: MovieMatchCandidate[];
  detectedLanguage?: string | null;
  playbackStatus?: "ok" | "unverified" | "failed";
  processingError?: string | null;
  duplicateOfReelId?: string | null;
  adminDecisions?: AdminDecisionRecord[];
  lastAdminActionAt?: string | null;
  viewCount?: number;
  watchNowClicks?: number;
  downloadClicks?: number;
  playbackErrors?: number;
}

export interface ReelItem extends StoredShortVideo {
  likeCount: number;
  commentCount: number;
  likedByUser: boolean;
  savedByUser: boolean;
}

export interface SavedReelSummary {
  id: string;
  movieId: number;
  mediaType: "movie" | "tv";
  title: string;
  year: string;
  rating: number;
  posterPath: string | null;
  backdropPath: string | null;
  href: string;
  savedAt: number;
}

export interface ReelComment {
  id: string;
  reelId: string;
  userId: string;
  authorName: string;
  body: string;
  createdAt: string;
  editedAt?: string | null;
  reportCount?: number;
  canEdit?: boolean;
  canDelete: boolean;
}

const reelGenreTagSchema = z.enum([
  "action",
  "comedy",
  "romance",
  "horror",
  "drama",
  "thriller",
  "sci-fi",
  "animation",
  "adventure",
  "fantasy",
  "documentary",
]);

const optionalSafeUrl = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null));

export const createShortVideoSchema = z
  .object({
    id: reelIdSchema.optional(),
    sourceType: z.enum([
      "direct_video",
      "tiktok_embed",
      "instagram_embed",
      "facebook_embed",
      "youtube_shorts",
    ]),
    videoUrl: optionalSafeUrl,
    embedUrl: optionalSafeUrl,
    thumbnailUrl: optionalSafeUrl,
    creatorName: z.string().trim().min(1).max(80),
    creatorHandle: z
      .string()
      .trim()
      .max(60)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    creatorAvatarUrl: optionalSafeUrl,
    title: z.string().trim().min(1).max(160),
    caption: z.string().trim().max(1000).default(""),
    hashtags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
    genreSlugs: z.array(reelGenreTagSchema).min(1).max(5),
    linkedMedia: z
      .object({
        mediaType: z.enum(["movie", "tv"]),
        movieId: z.number().int().positive(),
        title: z.string().trim().min(1).max(200),
        year: z.string().trim().max(12).default("TBA"),
        rating: z.number().min(0).max(10).default(0),
        posterPath: optionalSafeUrl,
        backdropPath: optionalSafeUrl,
        href: z
          .string()
          .trim()
          .min(1)
          .max(240)
          .refine((val) => isSafeInternalMediaHref(val), {
            message: "Linked media href must point to /movie/{id} or /tv/{id}.",
          }),
        watchNowUrl: optionalSafeUrl,
        downloadUrl: optionalSafeUrl,
      })
      .nullable()
      .optional()
      .default(null),
    durationSeconds: z.number().int().min(1).max(600).nullable().optional().default(null),
    status: z.enum(["published", "draft"]).default("published"),
    publishedAt: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.sourceType === "direct_video") {
      if (!isAllowedDirectVideoUrl(data.videoUrl)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["videoUrl"],
          message: "Direct video reels require a valid https/http or relative videoUrl.",
        });
      }
    } else if (!isAllowedSocialEmbedUrl(data.embedUrl)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["embedUrl"],
        message:
          "Social embed reels require an official HTTPS embedUrl from TikTok, Instagram, Facebook, or YouTube-nocookie.",
      });
    }
  });

export function normalizeReelGenre(raw: string | null | undefined): ReelGenreSlug {
  if (!raw) return "all";
  const lower = raw.trim().toLowerCase();
  if (GENRE_BY_SLUG.has(lower)) {
    return lower as ReelGenreSlug;
  }
  return "all";
}

export function mapGenreIdsToSlugs(genreIds: number[]): ReelGenreTag[] {
  const matched = new Set<ReelGenreTag>();
  for (const def of REEL_GENRES) {
    if (def.slug === "all") continue;
    if (
      (def.tmdbMovieGenreId !== null && genreIds.includes(def.tmdbMovieGenreId)) ||
      (def.tmdbTvGenreId !== null && genreIds.includes(def.tmdbTvGenreId))
    ) {
      matched.add(def.slug);
    }
  }
  return [...matched];
}

/**
 * Pure, deterministic genre filter for short-form Reels.
 * - "all" returns the mixed feed as provided.
 * - Any specific genre returns ONLY short videos tagged with that genre.
 */
export function filterReelsByGenre<T extends { genreSlugs: ReelGenreTag[] }>(
  reels: T[],
  genre: ReelGenreSlug,
): T[] {
  if (genre === "all") return [...reels];
  return reels.filter((reel) => reel.genreSlugs.includes(genre));
}

/**
 * Interleaves short videos across primary genres so the ALL feed stays varied.
 */
export function interleaveMixedReels<
  T extends { id: string; genreSlugs: ReelGenreTag[]; sourcePlatform?: string; sourceType?: string },
>(reels: T[]): T[] {
  const buckets = new Map<string, T[]>();
  const seenIds = new Set<string>();

  for (const reel of reels) {
    if (seenIds.has(reel.id)) continue;
    seenIds.add(reel.id);
    const primaryGenre = reel.genreSlugs[0] ?? "other";
    const source = reel.sourcePlatform ?? reel.sourceType ?? "unknown";
    const bucketKey = `${source}:${primaryGenre}`;
    const list = buckets.get(bucketKey) ?? [];
    list.push(reel);
    buckets.set(bucketKey, list);
  }

  // Round-robin source + genre lanes so one connected platform or genre
  // cannot dominate a long mixed feed when other inventory is available.
  const queues = [...buckets.values()];
  const result: T[] = [];
  let added = true;
  while (added) {
    added = false;
    for (const queue of queues) {
      const next = queue.shift();
      if (next) {
        result.push(next);
        added = true;
      }
    }
  }
  return result;
}

/**
 * Strips HTML/script markup and collapses whitespace for safe comment storage.
 */
export function sanitizeCommentText(input: string): string {
  return input
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const BLOCKED_TERMS = [
  /\b(viagra|casino spam|free crypto giveaway|whatsapp me at \+\d{8,})\b/i,
];

export function checkCommentModeration(
  sanitized: string,
): { ok: true } | { ok: false; reason: string } {
  if (sanitized.length < 2) {
    return { ok: false, reason: "Comment must be at least 2 characters." };
  }
  if (sanitized.length > 500) {
    return { ok: false, reason: "Comment must be 500 characters or fewer." };
  }
  const urlCount = (sanitized.match(/https?:\/\//gi) ?? []).length;
  if (urlCount > 1) {
    return { ok: false, reason: "Comments cannot contain multiple external links." };
  }
  for (const pattern of BLOCKED_TERMS) {
    if (pattern.test(sanitized)) {
      return { ok: false, reason: "Comment did not pass moderation guidelines." };
    }
  }
  return { ok: true };
}
