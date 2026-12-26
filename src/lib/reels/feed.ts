import "server-only";
import { createHash } from "node:crypto";
import { getReelStatsMap, getSeenReelIds, rankReelsForViewer } from "./discovery/analytics";
import {
  extractReleaseYear,
  getReleaseYearPriority,
  isLikelyTrailerText,
} from "./discovery/rights";
import { getReelEngagementSnapshot } from "./store";
import {
  filterReelsByGenre,
  interleaveMixedReels,
  isAllowedDirectVideoUrl,
  isAllowedSocialEmbedUrl,
  type ReelGenreSlug,
  type ReelItem,
} from "./types";
import { listPublishedShortVideos } from "./videos-store";

const MAX_REELS_PER_FEED = 100;

/**
 * Loads ONLY authorized, verified, playable movie scene video clips.
 * - NEVER returns trailers, teasers, static images, posters, or broken playback entries.
 * - Prioritizes 2024–2026 clips first, then 2022–2023, then interleaves genres evenly.
 * - Places unseen clips ahead of already-seen clips for each viewer.
 */
export async function getReelsFeed(
  genre: ReelGenreSlug,
  userId: string | null,
  excludeIds: Set<string> = new Set(),
): Promise<ReelItem[]> {
  const [videos, engagement, stats, seenIds] = await Promise.all([
    listPublishedShortVideos(),
    getReelEngagementSnapshot(userId),
    getReelStatsMap(),
    getSeenReelIds(userId),
  ]);

  const playable = videos.filter((video) => {
    if (video.playbackStatus === "failed") return false;
    if (isLikelyTrailerText(video.title, video.caption, video.hashtags).isTrailer) return false;
    if (video.sourceType === "direct_video") {
      return isAllowedDirectVideoUrl(video.videoUrl);
    }
    return isAllowedSocialEmbedUrl(video.embedUrl);
  });

  if (playable.length === 0) {
    return [];
  }

  const hydrated: ReelItem[] = playable.map((video) => {
    const st = stats[video.id];
    const resolvedYear =
      video.releaseYear ?? extractReleaseYear(video.title, video.caption, video.publishedAt);
    return {
      ...video,
      releaseYear: resolvedYear,
      likeCount: engagement.likeCounts[video.id] ?? 0,
      commentCount: engagement.commentCounts[video.id] ?? 0,
      likedByUser: engagement.likedReelIds.has(video.id),
      savedByUser: engagement.savedReelIds.has(video.id),
      viewCount: st?.views ?? 0,
      watchNowClicks: st?.watchNowClicks ?? 0,
      downloadClicks: st?.downloadClicks ?? 0,
      playbackErrors: st?.playbackErrors ?? 0,
    };
  });

  const filtered = filterReelsByGenre(hydrated, genre).filter((reel) => !excludeIds.has(reel.id));
  const rotated = rankReelsForViewer(filtered, seenIds);

  // Prioritize 2024–2026 (tier 0) before 2022–2023 (tier 1) before others
  const daySeed = new Date().toISOString().slice(0, 10);
  const rotationScore = (id: string) =>
    createHash("sha256").update(`${userId ?? "guest"}:${daySeed}:${id}`).digest("hex");

  const byRecency = [...rotated].sort((a, b) => {
    const aSeen = seenIds.has(a.id) ? 1 : 0;
    const bSeen = seenIds.has(b.id) ? 1 : 0;
    if (aSeen !== bSeen) return aSeen - bSeen;
    const aTier = getReleaseYearPriority(a.releaseYear);
    const bTier = getReleaseYearPriority(b.releaseYear);
    if (aTier !== bTier) return aTier - bTier;
    if ((b.releaseYear ?? 0) !== (a.releaseYear ?? 0)) {
      return (b.releaseYear ?? 0) - (a.releaseYear ?? 0);
    }
    // Stable per-viewer daily rotation changes the order each day without
    // reshuffling during pagination or repeatedly showing one fixed sequence.
    return rotationScore(a.id).localeCompare(rotationScore(b.id));
  });

  const ordered = genre === "all" ? interleaveMixedReels(byRecency) : byRecency;
  return ordered.slice(0, MAX_REELS_PER_FEED);
}
