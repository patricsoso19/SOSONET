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
  buildCanonicalMediaHref,
  filterReelsByGenre,
  hasVerifiedCanonicalMedia,
  interleaveMixedReels,
  isAllowedDirectVideoUrl,
  isAllowedSocialEmbedUrl,
  type ReelGenreSlug,
  type ReelItem,
  type StoredShortVideo,
} from "./types";
import { listPublishedShortVideos } from "./videos-store";

const MAX_REELS_PER_FEED = 100;

function isPlayableAndVerified(video: StoredShortVideo): boolean {
  if (video.playbackStatus === "failed") return false;

  if (isLikelyTrailerText(video.title, video.caption, video.hashtags).isTrailer) {
    return false;
  }

  if (!hasVerifiedCanonicalMedia(video.linkedMedia)) return false;

  if (video.sourceType === "direct_video") {
    return isAllowedDirectVideoUrl(video.videoUrl);
  }

  return isAllowedSocialEmbedUrl(video.embedUrl);
}

export async function getReelsFeed(
  genre: ReelGenreSlug,
  userId: string | null,
  excludeIdsOrFocusReelId: Set<string> | string | null = new Set<string>(),
): Promise<ReelItem[]> {
  const excludeIds =
    excludeIdsOrFocusReelId instanceof Set
      ? excludeIdsOrFocusReelId
      : new Set<string>();

  const focusReelId =
    typeof excludeIdsOrFocusReelId === "string"
      ? excludeIdsOrFocusReelId
      : null;

  // The published video catalog is required to render Reels. Engagement,
  // analytics, and viewer history are optional enrichments and must not take
  // the entire Server Component route down when their storage is temporarily
  // unavailable. This is resilience hardening, not a confirmed diagnosis of any prior React #441 digest.
  const [videosResult, engagementResult, statsResult, seenResult] = await Promise.allSettled([
    listPublishedShortVideos(),
    getReelEngagementSnapshot(userId),
    getReelStatsMap(),
    getSeenReelIds(userId),
  ]);

  if (videosResult.status === "rejected") {
    console.error("[Reels feed] Published video catalog read failed.", {
      message: videosResult.reason instanceof Error ? videosResult.reason.message : String(videosResult.reason),
    });
    throw videosResult.reason;
  }

  const videos = videosResult.value;
  const engagement: Awaited<ReturnType<typeof getReelEngagementSnapshot>> = engagementResult.status === "fulfilled"
    ? engagementResult.value
    : {
        likeCounts: {},
        likedReelIds: new Set<string>(),
        savedReelIds: new Set<string>(),
        saveCounts: {},
        commentCounts: {},
      };
  const stats: Awaited<ReturnType<typeof getReelStatsMap>> = statsResult.status === "fulfilled" ? statsResult.value : {};
  const seenIds: Set<string> = seenResult.status === "fulfilled" ? seenResult.value : new Set<string>();

  if (engagementResult.status === "rejected") {
    console.error("[Reels feed] Optional engagement data unavailable.", {
      message: engagementResult.reason instanceof Error ? engagementResult.reason.message : String(engagementResult.reason),
    });
  }
  if (statsResult.status === "rejected") {
    console.error("[Reels feed] Optional analytics data unavailable.", {
      message: statsResult.reason instanceof Error ? statsResult.reason.message : String(statsResult.reason),
    });
  }
  if (seenResult.status === "rejected") {
    console.error("[Reels feed] Optional viewer history unavailable.", {
      message: seenResult.reason instanceof Error ? seenResult.reason.message : String(seenResult.reason),
    });
  }

  const playable = videos.filter(isPlayableAndVerified);

  if (playable.length === 0) return [];

  const hydrated: ReelItem[] = playable.map((video) => {
    const st = stats[video.id];
    const resolvedYear =
      video.releaseYear ??
      extractReleaseYear(video.title, video.caption, video.publishedAt);

    const linked = video.linkedMedia!;
    const canonicalHref = buildCanonicalMediaHref(
      linked.mediaType,
      linked.movieId,
    );

    return {
      ...video,
      linkedMedia: {
        ...linked,
        href: canonicalHref,
        watchNowUrl: canonicalHref,
      },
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

  const filtered = filterReelsByGenre(hydrated, genre).filter(
    (reel) => !excludeIds.has(reel.id),
  );

  const rotated = rankReelsForViewer(filtered, seenIds);

  const daySeed = new Date().toISOString().slice(0, 10);

  const rotationScore = (id: string) =>
    createHash("sha256")
      .update(`${userId ?? "guest"}:${daySeed}:${id}`)
      .digest("hex");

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

    return rotationScore(a.id).localeCompare(rotationScore(b.id));
  });

  const ordered = interleaveMixedReels(byRecency);
  const sliced = ordered.slice(0, MAX_REELS_PER_FEED);

  if (focusReelId) {
    const matchIdx = ordered.findIndex((reel) => reel.id === focusReelId);

    if (matchIdx >= 0) {
      const target = ordered[matchIdx]!;
      return [
        target,
        ...sliced.filter((reel) => reel.id !== target.id),
      ].slice(0, MAX_REELS_PER_FEED);
    }
  }

  return sliced;
}

export async function getRelatedReelsForMedia(
  mediaType: "movie" | "tv",
  movieId: number,
  limit = 6,
): Promise<ReelItem[]> {
  if (!Number.isInteger(movieId) || movieId <= 0) return [];

  const [videos, engagement, stats] = await Promise.all([
    listPublishedShortVideos(),
    getReelEngagementSnapshot(null),
    getReelStatsMap(),
  ]);

  return videos
    .filter(
      (video) =>
        isPlayableAndVerified(video) &&
        video.linkedMedia?.mediaType === mediaType &&
        video.linkedMedia?.movieId === movieId,
    )
    .slice(0, limit)
    .map((video) => {
      const st = stats[video.id];
      const linked = video.linkedMedia!;
      const canonicalHref = buildCanonicalMediaHref(
        linked.mediaType,
        linked.movieId,
      );

      return {
        ...video,
        linkedMedia: {
          ...linked,
          href: canonicalHref,
          watchNowUrl: canonicalHref,
        },
        likeCount: engagement.likeCounts[video.id] ?? 0,
        commentCount: engagement.commentCounts[video.id] ?? 0,
        likedByUser: false,
        savedByUser: false,
        viewCount: st?.views ?? 0,
        watchNowClicks: st?.watchNowClicks ?? 0,
        downloadClicks: st?.downloadClicks ?? 0,
        playbackErrors: st?.playbackErrors ?? 0,
      };
    });
}
