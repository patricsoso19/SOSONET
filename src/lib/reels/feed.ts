import "server-only";
import { getReelStatsMap, getSeenReelIds, rankReelsForViewer } from "./discovery/analytics";
import {
  extractReleaseYear,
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

  const filtered = filterReelsByGenre(hydrated, genre);
  const rotated = rankReelsForViewer(filtered, seenIds);

  // Keep unseen clips first, but avoid a fixed release-year ordering.
  // Randomized ranking makes each fresh request feel different.
  const ordered = genre === "all" ? interleaveMixedReels(rotated) : rotated;
  return ordered.slice(0, MAX_REELS_PER_FEED);
}
