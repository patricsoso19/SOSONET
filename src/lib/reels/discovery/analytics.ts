import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ReelItem, StoredShortVideo } from "../types";
import type { ReelsAnalyticsSummary } from "./types";

interface ReelAnalyticsFile {
  version: 1;
  impressionsByViewer: Record<string, string[]>;
  stats: Record<
    string,
    {
      views: number;
      watchNowClicks: number;
      downloadClicks: number;
      playbackErrors: number;
    }
  >;
}

const EMPTY_FILE: ReelAnalyticsFile = {
  version: 1,
  impressionsByViewer: {},
  stats: {},
};

function getAnalyticsPath(): string {
  const baseDir = process.env.SOSONET_DATA_DIR?.trim() || path.join(process.cwd(), "data");
  return path.join(baseDir, "sosonet-reels-analytics.json");
}

async function readAnalytics(): Promise<ReelAnalyticsFile> {
  try {
    const raw = await readFile(getAnalyticsPath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<ReelAnalyticsFile>;
    return {
      version: 1,
      impressionsByViewer:
        parsed.impressionsByViewer && typeof parsed.impressionsByViewer === "object"
          ? parsed.impressionsByViewer
          : {},
      stats: parsed.stats && typeof parsed.stats === "object" ? parsed.stats : {},
    };
  } catch {
    return { ...EMPTY_FILE, impressionsByViewer: {}, stats: {} };
  }
}

async function writeAnalytics(data: ReelAnalyticsFile): Promise<void> {
  const filePath = getAnalyticsPath();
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

export type ReelEventType = "view" | "watch_now_click" | "download_click" | "playback_error";

export async function recordReelAnalyticsEvent(input: {
  reelId: string;
  event: ReelEventType;
  viewerId: string | null;
}): Promise<void> {
  await withWriteLock(async () => {
    const db = await readAnalytics();
    const cur = db.stats[input.reelId] ?? {
      views: 0,
      watchNowClicks: 0,
      downloadClicks: 0,
      playbackErrors: 0,
    };

    if (input.event === "view") {
      cur.views += 1;
      if (input.viewerId) {
        const viewerKey = createHash("sha256").update(input.viewerId).digest("hex");
        const seen = Array.isArray(db.impressionsByViewer[viewerKey])
          ? db.impressionsByViewer[viewerKey]!
          : [];
        if (!seen.includes(input.reelId)) {
          seen.unshift(input.reelId);
          db.impressionsByViewer[viewerKey] = seen.slice(0, 400);
        }
      }
    } else if (input.event === "watch_now_click") {
      cur.watchNowClicks += 1;
    } else if (input.event === "download_click") {
      cur.downloadClicks += 1;
    } else if (input.event === "playback_error") {
      cur.playbackErrors += 1;
    }

    db.stats[input.reelId] = cur;
    await writeAnalytics(db);
  });
}

export async function getSeenReelIds(viewerId: string | null): Promise<Set<string>> {
  if (!viewerId) return new Set();
  const db = await readAnalytics();
  const viewerKey = createHash("sha256").update(viewerId).digest("hex");
  const seen = db.impressionsByViewer[viewerKey];
  return Array.isArray(seen) ? new Set(seen) : new Set();
}

export async function getReelStatsMap(): Promise<ReelAnalyticsFile["stats"]> {
  const db = await readAnalytics();
  return db.stats;
}

/**
 * Pure intelligent rotation ranker:
 * - Unseen Reels come BEFORE already-seen Reels for this viewer
 * - Balances freshness (publishedAt), engagement (likes/saves/comments), and movie diversity
 */
export function rankReelsForViewer(reels: ReelItem[], seenIds: Set<string>): ReelItem[] {
  // Randomize on every feed request so the next clip is not predictable.
  // Seen clips are strongly deprioritized, while engagement/freshness only add
  // a small weighted preference instead of forcing the same fixed sequence.
  return [...reels]
    .map((reel) => {
      const seenPenalty = seenIds.has(reel.id) ? 1_000_000 : 0;
      const engagement =
        reel.likeCount * 2 + reel.commentCount * 3 + Math.log1p(reel.viewCount ?? 0);
      const freshness = Math.max(
        0,
        Math.min(30, (Date.now() - new Date(reel.publishedAt).getTime()) / 86_400_000),
      );
      const randomVariation = Math.random() * 100;
      return {
        reel,
        score: seenPenalty + engagement * 0.15 + freshness * 0.05 + randomVariation,
      };
    })
    .sort((a, b) => a.score - b.score)
    .map(({ reel }) => reel);
}

export function buildReelsAnalyticsSummary(input: {
  allVideos: StoredShortVideo[];
  likeCounts: Record<string, number>;
  commentCounts: Record<string, number>;
  saveCounts: Record<string, number>;
  stats: ReelAnalyticsFile["stats"];
}): ReelsAnalyticsSummary {
  const uniqueMovies = new Set<string>();
  let totalApproved = 0;
  let totalPublished = 0;
  let totalPendingReview = 0;
  let totalUnidentified = 0;
  let totalDuplicates = 0;
  let totalRightsRequired = 0;
  let totalRejected = 0;
  let highConfidenceCount = 0;
  let totalWithAiCheck = 0;

  let totalViews = 0;
  let totalLikes = 0;
  let totalSaves = 0;
  let totalComments = 0;
  let totalWatchNowClicks = 0;
  let totalDownloadClicks = 0;
  let totalPlaybackErrors = 0;

  const likedRows: { id: string; title: string; movieTitle: string | null; count: number }[] = [];
  const watchedRows: { id: string; title: string; movieTitle: string | null; count: number }[] = [];
  const savedRows: { id: string; title: string; movieTitle: string | null; count: number }[] = [];

  for (const v of input.allVideos) {
    const rs = v.reviewStatus ?? (v.status === "published" ? "published" : "pending_review");
    if (rs === "approved") totalApproved += 1;
    else if (rs === "published") totalPublished += 1;
    else if (rs === "pending_review") totalPendingReview += 1;
    else if (rs === "unidentified") totalUnidentified += 1;
    else if (rs === "duplicate") totalDuplicates += 1;
    else if (rs === "rights_required") totalRightsRequired += 1;
    else if (rs === "rejected") totalRejected += 1;

    if (v.linkedMedia && v.linkedMedia.movieId > 0) {
      uniqueMovies.add(`${v.linkedMedia.mediaType}-${v.linkedMedia.movieId}`);
    }

    if (v.aiConfidenceLevel) {
      totalWithAiCheck += 1;
      if (v.aiConfidenceLevel === "high") highConfidenceCount += 1;
    }

    const st = input.stats[v.id] ?? {
      views: v.viewCount ?? 0,
      watchNowClicks: v.watchNowClicks ?? 0,
      downloadClicks: v.downloadClicks ?? 0,
      playbackErrors: v.playbackErrors ?? 0,
    };
    const likes = input.likeCounts[v.id] ?? 0;
    const comments = input.commentCounts[v.id] ?? 0;
    const saves = input.saveCounts[v.id] ?? 0;

    totalViews += st.views;
    totalLikes += likes;
    totalComments += comments;
    totalSaves += saves;
    totalWatchNowClicks += st.watchNowClicks;
    totalDownloadClicks += st.downloadClicks;
    totalPlaybackErrors += st.playbackErrors;

    likedRows.push({ id: v.id, title: v.title, movieTitle: v.linkedMedia?.title ?? null, count: likes });
    watchedRows.push({ id: v.id, title: v.title, movieTitle: v.linkedMedia?.title ?? null, count: st.views });
    savedRows.push({ id: v.id, title: v.title, movieTitle: v.linkedMedia?.title ?? null, count: saves });
  }

  return {
    totalDiscovered: input.allVideos.length,
    totalApproved,
    totalPublished,
    totalPendingReview,
    totalUnidentified,
    totalDuplicates,
    totalRightsRequired,
    totalRejected,
    uniqueMoviesRepresented: uniqueMovies.size,
    totalViews,
    totalLikes,
    totalSaves,
    totalComments,
    totalWatchNowClicks,
    totalDownloadClicks,
    totalPlaybackErrors,
    identificationAccuracyEstimate:
      totalWithAiCheck > 0 ? Number((highConfidenceCount / totalWithAiCheck).toFixed(2)) : null,
    topLiked: likedRows.sort((a, b) => b.count - a.count).slice(0, 5),
    topWatched: watchedRows.sort((a, b) => b.count - a.count).slice(0, 5),
    topSaved: savedRows.sort((a, b) => b.count - a.count).slice(0, 5),
  };
}
