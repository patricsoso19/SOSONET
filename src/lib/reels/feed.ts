import "server-only";
import { getReelStatsMap, getSeenReelIds, rankReelsForViewer } from "./discovery/analytics";
import { extractReleaseYear, isLikelyTrailerText } from "./discovery/rights";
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

/** Fisher–Yates shuffle: the feed order is freshly randomized on each request. */
function shuffleReels<T>(items: T[]): T[] {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  return shuffled;
}

/**
 * Loads published, playable short-form movie-scene clips.
 * - Excludes trailers, teasers, static images, and failed playback entries.
 * - Keeps unseen clips ahead of previously seen clips, but randomizes within both groups.
 * - Mixes genres for the ALL feed and returns a larger discovery batch.
 *
 * Social-platform embeds remain official embeds. Only clips supplied as authorized
 * direct video files can be presented as native SosoNet video without platform UI.
 */
export async function getReelsFeed(
  genre: ReelGenreSlug,
  userId: string | null,
  excludeIds: ReadonlySet<string> = new Set(),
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

  if (playable.length === 0) return [];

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
  const ranked = rankReelsForViewer(filtered, seenIds);

  // Preserve the useful unseen-first rule without exposing a predictable next-reel sequence.
  const unseen = shuffleReels(ranked.filter((reel) => !seenIds.has(reel.id)));
  const seen = shuffleReels(ranked.filter((reel) => seenIds.has(reel.id)));
  const randomized = [...unseen, ...seen];

  // Interleave randomly ordered genre queues so ALL remains varied without a fixed rotation.
  const ordered =
    genre === "all" ? interleaveMixedReels(randomized) : randomized;

  return ordered.slice(0, MAX_REELS_PER_FEED);
}
