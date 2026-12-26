import "server-only";
import { randomUUID } from "node:crypto";
import { readReelsDocument, writeReelsDocument } from "../storage-adapter";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { findOverrideByTmdb } from "@/lib/catalog/store";
import {
  buildCanonicalMediaHref,
  isAllowedDirectVideoUrl,
  isAllowedSocialEmbedUrl,
  type ReelGenreTag,
  type ReelLinkedMedia,
  type StoredShortVideo,
} from "../types";
import {
  getShortVideoById,
  listAllShortVideos,
  saveDiscoveredShortVideo,
  updateShortVideo,
} from "../videos-store";
import { checkDuplicateReel, computeContentFingerprint } from "./dedupe";
import { identifyMovieForClip } from "./identifier";
import { evaluatePublishingRule, extractReleaseYear, isLikelyTrailerText } from "./rights";
import { discoverCandidatesFromPlatforms } from "./sources";
import type { DiscoveryCandidate, DiscoveryJobRecord, SourcePlatform } from "./types";

interface JobsFile {
  version: 1;
  jobs: DiscoveryJobRecord[];
}

const DEFAULT_MAX_RETRIES = 3;

function getJobsPath(): string {
  const baseDir = process.env.SOSONET_DATA_DIR?.trim() || path.join(process.cwd(), "data");
  return path.join(baseDir, "sosonet-reels-jobs.json");
}

async function readJobs(): Promise<JobsFile> {
  const remote = await readReelsDocument<JobsFile>("discovery_jobs");
  if (remote && Array.isArray(remote.jobs)) {
    return { version: 1, jobs: remote.jobs };
  }
  try {
    const raw = await readFile(getJobsPath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<JobsFile>;
    return {
      version: 1,
      jobs: Array.isArray(parsed.jobs) ? parsed.jobs : [],
    };
  } catch {
    return { version: 1, jobs: [] };
  }
}

async function writeJobs(data: JobsFile): Promise<void> {
  if (await writeReelsDocument("discovery_jobs", data)) return;
  const filePath = getJobsPath();
  await mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${randomUUID()}.tmp`;
  await writeFile(tempPath, JSON.stringify(data, null, 2), "utf8");
  await rename(tempPath, filePath);
}

let jobWriteLock: Promise<unknown> = Promise.resolve();
function withJobLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = jobWriteLock.then(fn, fn);
  jobWriteLock = run.catch(() => {});
  return run;
}

export async function listDiscoveryJobs(limit = 20): Promise<DiscoveryJobRecord[]> {
  const file = await readJobs();
  return [...file.jobs].slice(0, limit);
}

export async function getDiscoveryJobById(jobId: string): Promise<DiscoveryJobRecord | null> {
  const file = await readJobs();
  return file.jobs.find((j) => j.id === jobId) ?? null;
}

/**
 * Processes ONE candidate through the complete governance pipeline:
 * 1. Idempotency check (same sourcePlatform + sourceVideoId returns existing record safely)
 * 2. Trailer filter
 * 3. Duplicate detection (source ID, canonical URL fingerprint, perceptual hash, caption overlap)
 * 4. Playback URL / embed allowlist health check
 * 5. AI Movie Identification + TMDB grounding
 * 6. Catalog override lookup for verified Watch Now / Download Movie URLs
 * 7. Rights, expiry & confidence publishing gate
 * 8. Persist record to curated Reels store
 */
export async function processDiscoveryCandidate(
  candidate: DiscoveryCandidate,
  options: {
    autoPublishEnabled: boolean;
    existingVideos?: StoredShortVideo[];
    skipIdempotentReturn?: boolean;
  },
): Promise<{ video: StoredShortVideo; outcome: StoredShortVideo["reviewStatus"]; skippedExisting?: boolean }> {
  const existing = options.existingVideos ?? (await listAllShortVideos());

  // True idempotency: repeated pipeline runs for the same exact source video
  // must NOT create endless duplicate rows in the store.
  if (!options.skipIdempotentReturn && candidate.sourceVideoId) {
    const exactExisting = existing.find(
      (item) =>
        item.sourcePlatform === candidate.sourcePlatform &&
        item.sourceVideoId === candidate.sourceVideoId,
    );
    if (exactExisting) {
      return {
        video: exactExisting,
        outcome: "duplicate",
        skippedExisting: true,
      };
    }
  }

  const trailerCheck = isLikelyTrailerText(candidate.title, candidate.caption, candidate.hashtags);
  const dupCheck = checkDuplicateReel(candidate, existing);
  const playbackHealthy =
    candidate.sourceType === "direct_video"
      ? isAllowedDirectVideoUrl(candidate.videoUrl)
      : isAllowedSocialEmbedUrl(candidate.embedUrl);

  const ai = await identifyMovieForClip(candidate);

  // Check catalog overrides for verified watch/download links (never invent links)
  let linkedMedia: ReelLinkedMedia | null = candidate.explicitLinkedMedia ?? null;
  if (ai.matched) {
    const canonicalHref = buildCanonicalMediaHref(ai.matched.mediaType, ai.matched.tmdbId);
    const override = await findOverrideByTmdb(ai.matched.mediaType, ai.matched.tmdbId).catch(
      () => null,
    );
    const validOverride = override && override.availabilityStatus !== "draft" ? override : null;
    linkedMedia = {
      mediaType: ai.matched.mediaType,
      movieId: ai.matched.tmdbId,
      title: ai.matched.title,
      year: ai.matched.year,
      rating: ai.matched.rating,
      posterPath: validOverride?.posterUrl ?? ai.matched.posterPath,
      backdropPath: validOverride?.backdropUrl ?? ai.matched.backdropPath,
      href: canonicalHref,
      watchNowUrl: canonicalHref,
      downloadUrl: validOverride?.downloadUrl ?? candidate.explicitLinkedMedia?.downloadUrl ?? null,
    };
  }

  const decision = evaluatePublishingRule({
    rightsStatus: candidate.rightsStatus,
    rightsExpiresAt: candidate.rightsExpiresAt,
    confidenceLevel: ai.confidenceLevel,
    isDuplicate: dupCheck.isDuplicate,
    isTrailer: trailerCheck.isTrailer,
    playbackHealthy,
    autoPublishEnabled: options.autoPublishEnabled,
  });

  const resolvedGenres: ReelGenreTag[] =
    candidate.explicitGenres && candidate.explicitGenres.length > 0
      ? candidate.explicitGenres
      : ai.suggestedGenres.length > 0
        ? ai.suggestedGenres
        : ["drama"];

  const now = new Date().toISOString();
  const safeId = `reel-${randomUUID().slice(0, 12)}`;
  const record: StoredShortVideo = {
    id: safeId,
    sourcePlatform: candidate.sourcePlatform,
    sourceVideoId: candidate.sourceVideoId,
    sourceType: candidate.sourceType,
    videoUrl: candidate.videoUrl,
    embedUrl: candidate.embedUrl,
    thumbnailUrl: candidate.thumbnailUrl ?? linkedMedia?.posterPath ?? null,
    creatorName: candidate.creatorName,
    creatorHandle: candidate.creatorHandle,
    creatorAvatarUrl: candidate.creatorAvatarUrl,
    title: candidate.title,
    caption: ai.suggestedCaption || candidate.caption,
    hashtags: candidate.hashtags,
    genreSlugs: resolvedGenres,
    linkedMedia,
    durationSeconds: candidate.durationSeconds,
    releaseYear: extractReleaseYear(candidate.title, candidate.caption, candidate.publishedAt),
    status: decision.shouldPublish ? "published" : "draft",
    publishedAt: candidate.publishedAt || now,
    createdAt: now,
    rightsStatus: candidate.rightsStatus,
    rightsBasis: candidate.rightsBasis,
    rightsExpiresAt: candidate.rightsExpiresAt ?? null,
    reviewStatus: decision.reviewStatus,
    contentFingerprint: computeContentFingerprint(candidate.videoUrl, candidate.embedUrl),
    perceptualHash: candidate.perceptualHash ?? null,
    aiConfidence: ai.confidence,
    aiConfidenceLevel: ai.confidenceLevel,
    aiVerificationStatus: ai.verificationStatus,
    aiReasoning: `${ai.reasoning} | Gate: ${decision.reason}`,
    aiEvidence: ai.evidence,
    aiCandidateMatches: ai.candidates,
    detectedLanguage: ai.detectedLanguage,
    playbackStatus: playbackHealthy ? "ok" : "failed",
    processingError: playbackHealthy ? null : "Playback URL/embed failed allowlist check.",
    duplicateOfReelId: dupCheck.matchedReelId,
  };

  await saveDiscoveredShortVideo(record);
  return { video: record, outcome: decision.reviewStatus, skippedExisting: false };
}

/**
 * Re-runs AI movie identification and publishing gates for an existing Reel record.
 */
export async function reidentifyReelById(
  reelId: string,
  actor = "admin",
): Promise<StoredShortVideo | null> {
  const existing = await getShortVideoById(reelId);
  if (!existing) return null;

  const ai = await identifyMovieForClip({
    sourcePlatform: existing.sourcePlatform ?? "admin_curated",
    sourceVideoId: existing.sourceVideoId ?? existing.id,
    sourceType: existing.sourceType,
    videoUrl: existing.videoUrl,
    embedUrl: existing.embedUrl,
    thumbnailUrl: existing.thumbnailUrl,
    creatorName: existing.creatorName,
    creatorHandle: existing.creatorHandle,
    creatorAvatarUrl: existing.creatorAvatarUrl,
    title: existing.title,
    caption: existing.caption,
    hashtags: existing.hashtags,
    durationSeconds: existing.durationSeconds,
    rightsStatus: existing.rightsStatus ?? "pending_verification",
    rightsBasis: existing.rightsBasis ?? "Existing record re-identification.",
    rightsExpiresAt: existing.rightsExpiresAt ?? null,
    explicitGenres: existing.genreSlugs,
  });

  let nextLinked = existing.linkedMedia;
  if (ai.matched) {
    const canonicalHref = buildCanonicalMediaHref(ai.matched.mediaType, ai.matched.tmdbId);
    const override = await findOverrideByTmdb(ai.matched.mediaType, ai.matched.tmdbId).catch(
      () => null,
    );
    const validOverride = override && override.availabilityStatus !== "draft" ? override : null;
    nextLinked = {
      mediaType: ai.matched.mediaType,
      movieId: ai.matched.tmdbId,
      title: ai.matched.title,
      year: ai.matched.year,
      rating: ai.matched.rating,
      posterPath: validOverride?.posterUrl ?? ai.matched.posterPath,
      backdropPath: validOverride?.backdropUrl ?? ai.matched.backdropPath,
      href: canonicalHref,
      watchNowUrl: canonicalHref,
      downloadUrl: validOverride?.downloadUrl ?? existing.linkedMedia?.downloadUrl ?? null,
    };
  }

  const nextReview =
    existing.reviewStatus === "published"
      ? "published"
      : ai.confidenceLevel === "high"
        ? "pending_review"
        : ai.confidenceLevel === "medium"
          ? "pending_review"
          : "unidentified";

  return updateShortVideo(reelId, {
    linkedMedia: nextLinked,
    reviewStatus: nextReview,
    aiConfidence: ai.confidence,
    aiConfidenceLevel: ai.confidenceLevel,
    aiVerificationStatus: ai.verificationStatus,
    aiReasoning: ai.reasoning,
    aiEvidence: ai.evidence,
    aiCandidateMatches: ai.candidates,
    detectedLanguage: ai.detectedLanguage,
    adminAction: {
      action: "reidentify",
      actor,
      note: `Re-ran AI identification: ${ai.confidenceLevel} (${ai.confidence.toFixed(2)})`,
    },
  });
}

function computeNextRetryIso(retryCount: number): string {
  const minutes = Math.min(60, 5 * Math.pow(2, retryCount));
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

export async function runDiscoveryPipeline(input: {
  trigger: "manual" | "scheduled" | "retry";
  query: string;
  genreFilter?: ReelGenreTag | "all";
  platforms: SourcePlatform[];
  autoPublishEnabled?: boolean;
  maxResultsPerPlatform?: number;
  parentJobId?: string | null;
  retryCount?: number;
}): Promise<DiscoveryJobRecord> {
  const retryCount = input.retryCount ?? 0;
  const job: DiscoveryJobRecord = {
    id: `job-${randomUUID().slice(0, 10)}`,
    startedAt: new Date().toISOString(),
    completedAt: null,
    trigger: input.trigger,
    query: input.query,
    genreFilter: input.genreFilter ?? "all",
    platforms: input.platforms,
    autoPublishEnabled: Boolean(input.autoPublishEnabled),
    maxResultsPerPlatform: input.maxResultsPerPlatform ?? 8,
    status: "running",
    discoveredCount: 0,
    publishedCount: 0,
    approvedCount: 0,
    pendingReviewCount: 0,
    unidentifiedCount: 0,
    duplicateCount: 0,
    rightsRequiredCount: 0,
    rejectedTrailerOrRightsCount: 0,
    failedCount: 0,
    quotaUsed: 0,
    errors: [],
    retryCount,
    maxRetries: DEFAULT_MAX_RETRIES,
    retryable: false,
    lastError: null,
    nextRetryAt: null,
    parentJobId: input.parentJobId ?? null,
  };

  try {
    const discovery = await discoverCandidatesFromPlatforms({
      platforms: input.platforms,
      query: input.query,
      genre: input.genreFilter ?? "all",
      maxResultsPerPlatform: input.maxResultsPerPlatform ?? 8,
    });
    job.discoveredCount = discovery.candidates.length;
    job.quotaUsed = discovery.quotaUsed;
    job.errors.push(...discovery.errors);
    job.retryable = discovery.retryable && retryCount < DEFAULT_MAX_RETRIES;

    const existing = await listAllShortVideos();
    const candidateSourceKeys = new Set(
      existing
        .filter((video) => video.sourcePlatform && video.sourceVideoId)
        .map((video) => `${video.sourcePlatform}:${video.sourceVideoId}`),
    );
    const candidateFingerprints = new Set(
      existing.map((video) =>
        video.contentFingerprint || computeContentFingerprint(video.videoUrl, video.embedUrl),
      ),
    );
    const uniqueCandidates: DiscoveryCandidate[] = [];
    for (const candidate of discovery.candidates) {
      const sourceKey = `${candidate.sourcePlatform}:${candidate.sourceVideoId}`;
      const fingerprint = computeContentFingerprint(candidate.videoUrl, candidate.embedUrl);
      if (candidateSourceKeys.has(sourceKey) || (fingerprint && candidateFingerprints.has(fingerprint))) {
        job.duplicateCount += 1;
        continue;
      }
      candidateSourceKeys.add(sourceKey);
      if (fingerprint) candidateFingerprints.add(fingerprint);
      uniqueCandidates.push(candidate);
    }

    // Keep AI/metadata work bounded while processing several independent clips
    // concurrently. Each completed batch is added to the comparison catalog
    // before the next batch begins.
    const processingConcurrency = 3;
    for (let offset = 0; offset < uniqueCandidates.length; offset += processingConcurrency) {
      const batch = uniqueCandidates.slice(offset, offset + processingConcurrency);
      const results = await Promise.all(
        batch.map(async (candidate) => {
          try {
            return {
              candidate,
              result: await processDiscoveryCandidate(candidate, {
                autoPublishEnabled: job.autoPublishEnabled,
                existingVideos: existing,
              }),
              error: null as string | null,
            };
          } catch (err) {
            return {
              candidate,
              result: null,
              error: (err as Error).message,
            };
          }
        }),
      );

      for (const item of results) {
        if (!item.result) {
          job.failedCount += 1;
          job.retryable = retryCount < DEFAULT_MAX_RETRIES;
          job.errors.push(`Candidate "${item.candidate.title}": ${item.error ?? "processing failed"}`);
          continue;
        }

        if (!item.result.skippedExisting) existing.unshift(item.result.video);
        switch (item.result.outcome) {
          case "published":
            job.publishedCount += 1;
            break;
          case "approved":
            job.approvedCount += 1;
            break;
          case "pending_review":
            job.pendingReviewCount += 1;
            break;
          case "unidentified":
            job.unidentifiedCount += 1;
            break;
          case "duplicate":
            job.duplicateCount += 1;
            break;
          case "rights_required":
            job.rightsRequiredCount += 1;
            break;
          case "rejected":
            job.rejectedTrailerOrRightsCount += 1;
            break;
        }
      }
    }

    job.lastError = job.errors[job.errors.length - 1] ?? null;
    if (job.errors.length === 0) {
      job.status = "completed";
      job.retryable = false;
    } else if (job.discoveredCount > 0 && job.failedCount < job.discoveredCount) {
      job.status = "partial";
    } else {
      job.status = "failed";
    }

    if (job.retryable && job.status !== "completed") {
      job.nextRetryAt = computeNextRetryIso(retryCount);
    }
  } catch (err) {
    const msg = (err as Error).message;
    job.status = "failed";
    job.errors.push(msg);
    job.lastError = msg;
    job.retryable = retryCount < DEFAULT_MAX_RETRIES;
    if (job.retryable) {
      job.nextRetryAt = computeNextRetryIso(retryCount);
    }
  } finally {
    job.completedAt = new Date().toISOString();
    await withJobLock(async () => {
      const file = await readJobs();
      file.jobs.unshift(job);
      file.jobs = file.jobs.slice(0, 100);
      await writeJobs(file);
    });
  }

  return job;
}

/**
 * Safely retries a failed or partial discovery job without creating duplicate records.
 */
export async function retryDiscoveryJob(
  jobId: string,
): Promise<{ ok: true; job: DiscoveryJobRecord } | { ok: false; reason: "not_found" | "not_failed" | "max_retries" }> {
  const existing = await getDiscoveryJobById(jobId);
  if (!existing) return { ok: false, reason: "not_found" };
  if (existing.status !== "failed" && existing.status !== "partial") {
    return { ok: false, reason: "not_failed" };
  }
  const nextRetry = (existing.retryCount ?? 0) + 1;
  const maxRetries = existing.maxRetries ?? DEFAULT_MAX_RETRIES;
  if (nextRetry > maxRetries) {
    return { ok: false, reason: "max_retries" };
  }

  const job = await runDiscoveryPipeline({
    trigger: "retry",
    query: existing.query,
    genreFilter: existing.genreFilter,
    platforms: existing.platforms,
    autoPublishEnabled: existing.autoPublishEnabled,
    maxResultsPerPlatform: existing.maxResultsPerPlatform ?? 8,
    parentJobId: existing.id,
    retryCount: nextRetry,
  });

  return { ok: true, job };
}
