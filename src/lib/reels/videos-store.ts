import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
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

interface SupabaseReelRow {
  id: string;
  source_platform: StoredShortVideo["sourcePlatform"];
  source_video_id: string | null;
  source_type: StoredShortVideo["sourceType"];
  video_url: string | null;
  embed_url: string | null;
  thumbnail_url: string | null;
  creator_name: string;
  creator_handle: string | null;
  creator_avatar_url: string | null;
  title: string;
  caption: string;
  hashtags: string[];
  genre_slugs: ReelGenreTag[];
  linked_media: ReelLinkedMedia | null;
  duration_seconds: number | null;
  release_year: number | null;
  status: StoredShortVideo["status"];
  rights_status: StoredShortVideo["rightsStatus"];
  rights_basis: string | null;
  rights_expires_at: string | null;
  review_status: StoredShortVideo["reviewStatus"];
  content_fingerprint: string | null;
  perceptual_hash: string | null;
  duplicate_of_reel_id: string | null;
  ai_confidence: number | string | null;
  ai_confidence_level: StoredShortVideo["aiConfidenceLevel"];
  ai_verification_status: StoredShortVideo["aiVerificationStatus"];
  ai_reasoning: string | null;
  ai_evidence: string[] | null;
  ai_candidate_matches: MovieMatchCandidate[] | null;
  detected_language: string | null;
  playback_status: StoredShortVideo["playbackStatus"];
  processing_error: string | null;
  admin_decisions: AdminDecisionRecord[] | null;
  last_admin_action_at: string | null;
  view_count: number;
  watch_now_clicks: number;
  download_clicks: number;
  playback_errors: number;
  published_at: string;
  created_at: string;
}

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") return null;
    return { url: parsed.toString().replace(/\/$/, ""), key };
  } catch {
    return null;
  }
}

function rowToShortVideo(row: SupabaseReelRow): StoredShortVideo {
  return {
    id: row.id,
    sourcePlatform: row.source_platform ?? "admin_curated",
    sourceVideoId: row.source_video_id ?? undefined,
    sourceType: row.source_type,
    videoUrl: row.video_url,
    embedUrl: row.embed_url,
    thumbnailUrl: row.thumbnail_url,
    creatorName: row.creator_name,
    creatorHandle: row.creator_handle,
    creatorAvatarUrl: row.creator_avatar_url,
    title: row.title,
    caption: row.caption ?? "",
    hashtags: Array.isArray(row.hashtags) ? row.hashtags : [],
    genreSlugs: Array.isArray(row.genre_slugs) ? row.genre_slugs : ["drama"],
    linkedMedia: row.linked_media ?? null,
    durationSeconds: row.duration_seconds,
    releaseYear: row.release_year,
    status: row.status,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    rightsStatus: row.rights_status,
    rightsBasis: row.rights_basis ?? undefined,
    rightsExpiresAt: row.rights_expires_at,
    reviewStatus: row.review_status,
    contentFingerprint: row.content_fingerprint ?? undefined,
    perceptualHash: row.perceptual_hash,
    duplicateOfReelId: row.duplicate_of_reel_id,
    aiConfidence: row.ai_confidence === null ? undefined : Number(row.ai_confidence),
    aiConfidenceLevel: row.ai_confidence_level,
    aiVerificationStatus: row.ai_verification_status,
    aiReasoning: row.ai_reasoning ?? undefined,
    aiEvidence: row.ai_evidence ?? [],
    aiCandidateMatches: row.ai_candidate_matches ?? [],
    detectedLanguage: row.detected_language,
    playbackStatus: row.playback_status,
    processingError: row.processing_error,
    adminDecisions: row.admin_decisions ?? [],
    lastAdminActionAt: row.last_admin_action_at,
    viewCount: row.view_count ?? 0,
    watchNowClicks: row.watch_now_clicks ?? 0,
    downloadClicks: row.download_clicks ?? 0,
    playbackErrors: row.playback_errors ?? 0,
  };
}

function shortVideoToRow(video: StoredShortVideo): Record<string, unknown> {
  return {
    id: video.id,
    source_platform: video.sourcePlatform ?? "admin_curated",
    source_video_id: video.sourceVideoId ?? null,
    source_type: video.sourceType,
    video_url: video.videoUrl,
    embed_url: video.embedUrl,
    thumbnail_url: video.thumbnailUrl,
    creator_name: video.creatorName,
    creator_handle: video.creatorHandle,
    creator_avatar_url: video.creatorAvatarUrl,
    title: video.title,
    caption: video.caption,
    hashtags: video.hashtags,
    genre_slugs: video.genreSlugs,
    linked_media: video.linkedMedia,
    duration_seconds: video.durationSeconds,
    release_year: video.releaseYear ?? null,
    status: video.status,
    rights_status: video.rightsStatus ?? "pending_verification",
    rights_basis: video.rightsBasis ?? null,
    rights_expires_at: video.rightsExpiresAt ?? null,
    review_status: video.reviewStatus ?? "pending_review",
    content_fingerprint: video.contentFingerprint ?? null,
    perceptual_hash: video.perceptualHash ?? null,
    duplicate_of_reel_id: video.duplicateOfReelId ?? null,
    ai_confidence: video.aiConfidence ?? null,
    ai_confidence_level: video.aiConfidenceLevel ?? null,
    ai_verification_status: video.aiVerificationStatus ?? null,
    ai_reasoning: video.aiReasoning ?? null,
    ai_evidence: video.aiEvidence ?? [],
    ai_candidate_matches: video.aiCandidateMatches ?? [],
    detected_language: video.detectedLanguage ?? null,
    playback_status: video.playbackStatus ?? "unverified",
    processing_error: video.processingError ?? null,
    admin_decisions: video.adminDecisions ?? [],
    last_admin_action_at: video.lastAdminActionAt ?? null,
    view_count: video.viewCount ?? 0,
    watch_now_clicks: video.watchNowClicks ?? 0,
    download_clicks: video.downloadClicks ?? 0,
    playback_errors: video.playbackErrors ?? 0,
    published_at: video.publishedAt,
    created_at: video.createdAt,
  };
}

async function supabaseRequest(pathname: string, init?: RequestInit): Promise<Response> {
  const config = getSupabaseConfig();
  if (!config) throw new Error("SUPABASE_STORAGE_NOT_CONFIGURED");
  const response = await fetch(`${config.url}/rest/v1/${pathname}`, {
    ...init,
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`SUPABASE_REELS_STORAGE_HTTP_${response.status}: ${detail.slice(0, 300)}`);
  }
  return response;
}

async function readVideosFile(): Promise<ReelsVideosFile> {
  if (getSupabaseConfig()) {
    const response = await supabaseRequest("reel_videos?select=*&order=published_at.desc");
    const rows = (await response.json()) as SupabaseReelRow[];
    return { version: 1, videos: rows.map(rowToShortVideo) };
  }
  try {
    const raw = await readFile(getVideosFilePath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<ReelsVideosFile>;
    return {
      version: 1,
      videos: Array.isArray(parsed.videos) ? parsed.videos : [],
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { version: 1, videos: [] };
    }
    throw error;
  }
}

async function writeVideosFile(data: ReelsVideosFile): Promise<void> {
  if (getSupabaseConfig()) {
    if (data.videos.length === 0) return;
    await supabaseRequest("reel_videos?on_conflict=id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(data.videos.map(shortVideoToRow)),
    });
    return;
  }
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
    const file = await readVideosFile();
    const before = file.videos.length;
    file.videos = file.videos.filter((v) => v.id !== id);
    if (file.videos.length === before) return false;
    if (getSupabaseConfig()) {
      await supabaseRequest(`reel_videos?id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { Prefer: "return=minimal" },
      });
      return true;
    }
    await writeVideosFile(file);
    return true;
  });
}


export async function getShortVideoStorageDiagnostics(): Promise<{
  state: "missing" | "available" | "unreadable";
  fileName: string;
  totalVideos: number;
  message: string;
}> {
  if (getSupabaseConfig()) {
    try {
      const file = await readVideosFile();
      return {
        state: "available",
        fileName: "Supabase reel_videos table",
        totalVideos: file.videos.length,
        message: "Reels catalog is connected to durable Supabase storage.",
      };
    } catch {
      return {
        state: "unreadable",
        fileName: "Supabase reel_videos table",
        totalVideos: 0,
        message: "Supabase Reels storage could not be read. Check table migration and server credentials.",
      };
    }
  }
  const filePath = getVideosFilePath();
  const fileName = path.basename(filePath);
  try {
    await stat(filePath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return {
        state: "missing",
        fileName,
        totalVideos: 0,
        message: "Reels catalog file is missing. Add authorized clips through Admin → Reels or configure a discovery source.",
      };
    }
    return {
      state: "unreadable",
      fileName,
      totalVideos: 0,
      message: "Reels catalog could not be accessed. Check server storage permissions.",
    };
  }

  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<ReelsVideosFile>;
    if (!Array.isArray(parsed.videos)) throw new Error("INVALID_REELS_CATALOG");
    return {
      state: "available",
      fileName,
      totalVideos: parsed.videos.length,
      message: parsed.videos.length
        ? "Reels catalog is available."
        : "Reels catalog exists but contains no clips.",
    };
  } catch {
    return {
      state: "unreadable",
      fileName,
      totalVideos: 0,
      message: "Reels catalog is not valid JSON or could not be read.",
    };
  }
}
