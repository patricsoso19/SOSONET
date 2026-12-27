import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StoredShortVideo } from "@/lib/reels/types";

const mocks = vi.hoisted(() => ({
  listPublishedShortVideos: vi.fn(),
  getReelEngagementSnapshot: vi.fn(),
  getReelStatsMap: vi.fn(),
  getSeenReelIds: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/reels/videos-store", () => ({
  listPublishedShortVideos: mocks.listPublishedShortVideos,
}));
vi.mock("@/lib/reels/store", () => ({
  getReelEngagementSnapshot: mocks.getReelEngagementSnapshot,
}));
vi.mock("@/lib/reels/discovery/analytics", () => ({
  getReelStatsMap: mocks.getReelStatsMap,
  getSeenReelIds: mocks.getSeenReelIds,
  rankReelsForViewer: (reels: unknown[]) => reels,
}));

import { getReelsFeed } from "@/lib/reels/feed";

const publishedReel = {
  id: "reel-1",
  sourceType: "youtube_shorts",
  sourcePlatform: "youtube",
  videoUrl: null,
  embedUrl: "https://www.youtube-nocookie.com/embed/AAAAAAAAAAA",
  thumbnailUrl: "https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg",
  creatorName: "Verified Creator",
  creatorHandle: null,
  creatorAvatarUrl: null,
  title: "Official movie scene",
  caption: "",
  hashtags: [],
  genreSlugs: ["drama"],
  linkedMedia: {
    mediaType: "movie",
    movieId: 123,
    title: "Verified Movie",
    year: "2026",
    rating: 7,
    posterPath: "/poster.jpg",
    backdropPath: "/backdrop.jpg",
    href: "/movie/123",
    watchNowUrl: "/movie/123",
    downloadUrl: null,
  },
  durationSeconds: 30,
  releaseYear: 2026,
  status: "published",
  publishedAt: "2026-12-01T00:00:00.000Z",
  createdAt: "2026-12-01T00:00:00.000Z",
  rightsStatus: "official_embed_only",
  reviewStatus: "published",
  playbackStatus: "ok",
} as unknown as StoredShortVideo;

describe("Reels feed server-render resilience", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listPublishedShortVideos.mockResolvedValue([publishedReel]);
    mocks.getReelEngagementSnapshot.mockRejectedValue(new Error("engagement storage unavailable"));
    mocks.getReelStatsMap.mockRejectedValue(new Error("analytics storage unavailable"));
    mocks.getSeenReelIds.mockRejectedValue(new Error("viewer history unavailable"));
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("keeps verified videos renderable when optional engagement and analytics storage fails", async () => {
    const reels = await getReelsFeed("all", null);

    expect(reels).toHaveLength(1);
    expect(reels[0]?.id).toBe("reel-1");
    expect(reels[0]?.likeCount).toBe(0);
    expect(reels[0]?.commentCount).toBe(0);
    expect(reels[0]?.likedByUser).toBe(false);
    expect(reels[0]?.savedByUser).toBe(false);
    expect(reels[0]?.viewCount).toBe(0);
    expect(console.error).toHaveBeenCalledTimes(3);
  });

  it("does not hide a failure to read the required published video catalog", async () => {
    mocks.listPublishedShortVideos.mockRejectedValue(new Error("reel catalog unavailable"));

    await expect(getReelsFeed("all", null)).rejects.toThrow("reel catalog unavailable");
    expect(console.error).toHaveBeenCalledWith(
      "[Reels feed] Published video catalog read failed.",
      { message: "reel catalog unavailable" },
    );
  });
});
