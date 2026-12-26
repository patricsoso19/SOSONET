import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { z } from "zod";
import { canPublishWithRights } from "./discovery/rights";
import type {
  AdminDecisionRecord,
  ConfidenceLevel,
  MovieMatchCandidate,
  ReviewStatus,
  RightsStatus,
  VerificationStatus,
} from "./discovery/types";
import type {
  createShortVideoSchema,
  ReelGenreTag,
  ReelLinkedMedia,
  StoredShortVideo,
} from "./types";

interface ReelsVideosFile {
  version: 1;
  videos: StoredShortVideo[];
}

function getVideosFilePath(): string {
  const baseDir = process.env.SOSONET_DATA_DIR?.trim() || path.join(process.cwd(), "data");
  return path.join(baseDir, "sosonet-reels-videos.json");
}

/** Reports why the feed has no records without exposing server filesystem paths. */
export async function getShortVideoStorageDiagnostics(): Promise<import("./types").ReelStorageDiagnostics> {
  const fileName = "sosonet-reels-videos.json";
  try {
    const raw = await readFile(getVideosFilePath(), "utf8");
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { state: "invalid", fileName, totalVideos: 0, publishedVideos: 0, message: "The Reels data file exists but contains invalid JSON. Repair or restore it before adding videos." };
    }
    if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as { videos?: unknown }).videos)) {
      return { state: "invalid", fileName, totalVideos: 0, publishedVideos: 0, message: "The Reels data file has an unsupported format. It must contain a videos array." };
    }
    const videos = (parsed as { videos: unknown[] }).videos;
    const publishedVideos = videos.filter((item) => item && typeof item === "object" && (item as { status?: unknown }).status === "published").length;
    return {
      state: "ready",
      fileName,
      totalVideos: videos.length,
      publishedVideos,
      message: videos.length === 0
        ? "Reels storage is ready, but no video records have been added yet. Add authorized clips in Admin → Reels or run discovery with a configured source."
        : publishedVideos === 0
          ? "Video records exist, but none are published. Review rights and moderation status in Admin → Reels."
          : `${publishedVideos} published video record(s) are available in storage.`,
    };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      return { state: "missing", fileName, totalVideos: 0, publishedVideos: 0, message: "Reels storage file is missing. Add an authorized clip through Admin → Reels or configure a discovery source; the feed cannot invent video content." };
    }
    return { state: "unreadable", fileName, totalVideos: 0, publishedVideos: 0, message: "Reels storage could not be read. Check the server data directory permissions and deployment logs." };
  }
}

async function ensureVideosStorageWritable(): Promise<void> {
  const status = await getShortVideoStorageDiagnostics();
  if (status.state === "invalid") throw new Error("REELS_STORAGE_INVALID");
  if (status.state === "unreadable") throw new Error("REELS_STORAGE_UNREADABLE");
}

async function readVideosFile(): Promise<ReelsVideosFile> {
  try {
    const raw = await readFile(getVideosFilePath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<ReelsVideosFile>;
    return {
      version: 1,
      videos: Array.isArray(parsed.videos) ? parsed.videos : [],
    };
  } catch {
    return { version: 1, videos: [] };
  }
}

async function writeVideosFile(data: ReelsVideosFile): Promise<void> {
  const filePath = getVideosFilePath();
  await mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${randomUUID()}.tmp`;
  await writeFile(tempPath, JSON.stringify(data, null, 2), "utf8");
  await rename(tempPath, filePath);
}

let writeLock: Promise<unknown> = Promise.resolve();
function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeLock.then(fn, fn);
  writeLock = run.catch(() => {});
  return run;
}

export async function listAllShortVideos(): Promise<StoredShortVideo[]> {
  const file = await readVideosFile();
  return [...file.videos].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export async function getShortVideoById(id: string): Promise<StoredShortVideo | null> {
  const file = await readVideosFile();
  return file.videos.find((v) => v.id === id) ?? null;
}

export async function listPublishedShortVideos(): Promise<StoredShortVideo[]> {
  const all = await listAllShortVideos();
  const now = new Date();
  return all.filter((video) => {
    if (video.status !== "published") return false;
    if (video.reviewStatus && video.reviewStatus !== "published") return false;
    if (!canPublishWithRights(video.rightsStatus, video.rightsExpiresAt, now)) {
      return false;
    }
    return true;
  });
}

export async function saveDiscoveredShortVideo(record: StoredShortVideo): Promise<StoredShortVideo> {
  return withWriteLock(async () => {
    await ensureVideosStorageWritable();
    const file = await readVideosFile();
    file.videos.unshift(record);
    await writeVideosFile(file);
    return record;
  });
}

export async function createShortVideo(
  input: z.infer<typeof createShortVideoSchema>,
): Promise<StoredShortVideo> {
  return withWriteLock(async () => {
    await ensureVideosStorageWritable();
    const file = await readVideosFile();
    const now = new Date().toISOString();
    const id = input.id ?? `reel-${randomUUID().slice(0, 12)}`;

    if (file.videos.some((v) => v.id === id)) {
      throw new Error("DUPLICATE_REEL_ID");
    }

    const record: StoredShortVideo = {
      id,
      sourceType: input.sourceType,
      videoUrl: input.videoUrl ?? null,
      embedUrl: input.embedUrl ?? null,
      thumbnailUrl: input.thumbnailUrl ?? null,
      creatorName: input.creatorName,
      creatorHandle: input.creatorHandle ?? null,
      creatorAvatarUrl: input.creatorAvatarUrl ?? null,
      title: input.title,
      caption: input.caption ?? "",
      hashtags: input.hashtags ?? [],
      genreSlugs: input.genreSlugs,
      linkedMedia: input.linkedMedia ?? null,
      durationSeconds: input.durationSeconds ?? null,
      status: input.status,
      publishedAt: input.publishedAt || now,
      createdAt: now,
      sourcePlatform: input.sourceType === "direct_video" ? "creator_upload" : "admin_curated",
      rightsStatus: input.sourceType === "direct_video" ? "pending_verification" : "official_embed_only",
      reviewStatus: input.status === "published" && input.sourceType !== "direct_video" ? "published" : "rights_required",
      playbackStatus: "ok",
    };

    if (record.reviewStatus !== "published") {
      record.status = "draft";
    }

    file.videos.unshift(record);
    await writeVideosFile(file);
    return record;
  });
}

export async function updateShortVideo(
  id: string,
  patch: {
    reviewStatus?: ReviewStatus;
    rightsStatus?: RightsStatus;
    rightsBasis?: string;
    rightsExpiresAt?: string | null;
    genreSlugs?: ReelGenreTag[];
    linkedMedia?: ReelLinkedMedia | null;
    status?: "published" | "draft";
    caption?: string;
    title?: string;
    aiConfidence?: number;
    aiConfidenceLevel?: ConfidenceLevel;
    aiVerificationStatus?: VerificationStatus;
    aiReasoning?: string;
    aiEvidence?: string[];
    aiCandidateMatches?: MovieMatchCandidate[];
    detectedLanguage?: string | null;
    adminAction?: {
      action: AdminDecisionRecord["action"];
      actor?: string;
      note?: string | null;
    };
  },
): Promise<StoredShortVideo | null> {
  return withWriteLock(async () => {
    await ensureVideosStorageWritable();
    const file = await readVideosFile();
    const idx = file.videos.findIndex((v) => v.id === id);
    if (idx === -1) return null;

    const current = file.videos[idx]!;
    const nextReview = patch.reviewStatus ?? current.reviewStatus;
    const nextRights = patch.rightsStatus ?? current.rightsStatus;
    const nextRightsExpires =
      patch.rightsExpiresAt !== undefined ? patch.rightsExpiresAt : current.rightsExpiresAt;

    // Enforce governance: never allow publishing unauthorized/unverified/expired/duplicate/rejected videos
    let nextStatus = patch.status ?? current.status;
    if (nextReview === "published" || patch.status === "published") {
      if (!canPublishWithRights(nextRights, nextRightsExpires)) {
        throw new Error("RIGHTS_REQUIRED_BEFORE_PUBLISH");
      }
      nextStatus = "published";
    } else if (
      nextReview === "rejected" ||
      nextReview === "duplicate" ||
      nextReview === "unidentified" ||
      nextReview === "rights_required" ||
      nextReview === "pending_review" ||
      nextReview === "approved"
    ) {
      nextStatus = "draft";
    }

    const { adminAction, ...fieldPatch } = patch;
    const now = new Date().toISOString();
    const existingDecisions = Array.isArray(current.adminDecisions)
      ? current.adminDecisions
      : [];
    const nextDecisions = adminAction
      ? [
          {
            id: `dec-${randomUUID().slice(0, 8)}`,
            action: adminAction.action,
            actor: adminAction.actor ?? "admin",
            note: adminAction.note ?? null,
            timestamp: now,
          },
          ...existingDecisions,
        ].slice(0, 50)
      : existingDecisions;

    const updated: StoredShortVideo = {
      ...current,
      ...fieldPatch,
      status: nextStatus,
      reviewStatus: nextReview,
      rightsStatus: nextRights,
      rightsExpiresAt: nextRightsExpires ?? null,
      adminDecisions: nextDecisions,
      lastAdminActionAt: adminAction ? now : current.lastAdminActionAt,
    };

    file.videos[idx] = updated;
    await writeVideosFile(file);
    return updated;
  });
}

export async function deleteShortVideo(id: string): Promise<boolean> {
  return withWriteLock(async () => {
    await ensureVideosStorageWritable();
    const file = await readVideosFile();
    const before = file.videos.length;
    file.videos = file.videos.filter((v) => v.id !== id);
    if (file.videos.length === before) return false;
    await writeVideosFile(file);
    return true;
  });
}
