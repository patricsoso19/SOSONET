// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import {
  buildReelsAnalyticsSummary,
  rankReelsForViewer,
} from "@/lib/reels/discovery/analytics";
import {
  checkDuplicateReel,
  computeContentFingerprint,
  normalizeMediaUrl,
  perceptualHashDistance,
} from "@/lib/reels/discovery/dedupe";
import {
  identifyMovieForClip,
  scoreConfidenceLevel,
  verificationStatusFromConfidence,
} from "@/lib/reels/discovery/identifier";
import {
  listDiscoveryJobs,
  processDiscoveryCandidate,
  retryDiscoveryJob,
  runDiscoveryPipeline,
} from "@/lib/reels/discovery/pipeline";
import {
  canPublishWithRights,
  classifyDefaultRights,
  evaluatePublishingRule,
  isLikelyTrailerText,
  isRightsExpired,
} from "@/lib/reels/discovery/rights";
import {
  discoverFromFacebookPageApi,
  discoverFromInstagramGraphApi,
  discoverFromTikTokDisplayApi,
  getIntegrationStatuses,
  parseIsoDurationSeconds,
} from "@/lib/reels/discovery/sources";
import { isSafeInternalMediaHref, type ReelItem, type StoredShortVideo } from "@/lib/reels/types";
import { listPublishedShortVideos, updateShortVideo } from "@/lib/reels/videos-store";

describe("Reels rights verification & trailer rejection", () => {
  it("detects and rejects official trailers and teasers", () => {
    expect(isLikelyTrailerText("Dune 2 Official Trailer (2024)").isTrailer).toBe(true);
    expect(isLikelyTrailerText("Action clip", "Watch the #teasertrailer now").isTrailer).toBe(true);
    expect(isLikelyTrailerText("Unbelievable rooftop chase scene", "Classic action moment").isTrailer).toBe(
      false,
    );
  });

  it("classifies default rights conservatively without assuming host rights", () => {
    expect(classifyDefaultRights("youtube_shorts_api").rightsStatus).toBe("official_embed_only");
    expect(classifyDefaultRights("tiktok_official_api").rightsStatus).toBe("official_embed_only");
    expect(classifyDefaultRights("creator_upload", false).rightsStatus).toBe("pending_verification");
    expect(classifyDefaultRights("creator_upload", true).rightsStatus).toBe("authorized_host");
    expect(classifyDefaultRights("licensed_provider", false).rightsStatus).toBe("pending_verification");
  });

  it("blocks pending, permission_required, rights_expired, and unauthorized content from publishing", () => {
    expect(canPublishWithRights("authorized_host")).toBe(true);
    expect(canPublishWithRights("official_embed_only")).toBe(true);
    expect(canPublishWithRights("pending_verification")).toBe(false);
    expect(canPublishWithRights("permission_required")).toBe(false);
    expect(canPublishWithRights("rights_expired")).toBe(false);
    expect(canPublishWithRights("unauthorized_blocked")).toBe(false);
    expect(canPublishWithRights("authorized_host", "2020-01-01T00:00:00.000Z")).toBe(false);
    expect(isRightsExpired("2020-01-01T00:00:00.000Z")).toBe(true);
    expect(isRightsExpired("2099-01-01T00:00:00.000Z")).toBe(false);

    expect(
      evaluatePublishingRule({
        rightsStatus: "permission_required",
        confidenceLevel: "high",
        isDuplicate: false,
        isTrailer: false,
        playbackHealthy: true,
        autoPublishEnabled: true,
      }),
    ).toMatchObject({ reviewStatus: "rights_required", shouldPublish: false });

    expect(
      evaluatePublishingRule({
        rightsStatus: "authorized_host",
        rightsExpiresAt: "2020-01-01T00:00:00.000Z",
        confidenceLevel: "high",
        isDuplicate: false,
        isTrailer: false,
        playbackHealthy: true,
        autoPublishEnabled: true,
      }),
    ).toMatchObject({ reviewStatus: "rights_required", shouldPublish: false });
  });

  it("routes low-confidence matches to unidentified and medium to pending_review", () => {
    expect(
      evaluatePublishingRule({
        rightsStatus: "official_embed_only",
        confidenceLevel: "low",
        isDuplicate: false,
        isTrailer: false,
        playbackHealthy: true,
        autoPublishEnabled: true,
      }),
    ).toMatchObject({ reviewStatus: "unidentified", shouldPublish: false });

    expect(
      evaluatePublishingRule({
        rightsStatus: "official_embed_only",
        confidenceLevel: "medium",
        isDuplicate: false,
        isTrailer: false,
        playbackHealthy: true,
        autoPublishEnabled: true,
      }),
    ).toMatchObject({ reviewStatus: "pending_review", shouldPublish: false });

    expect(
      evaluatePublishingRule({
        rightsStatus: "official_embed_only",
        confidenceLevel: "high",
        isDuplicate: false,
        isTrailer: false,
        playbackHealthy: true,
        autoPublishEnabled: true,
      }),
    ).toMatchObject({ reviewStatus: "published", shouldPublish: true });
  });
});

describe("Reels duplicate detection", () => {
  const baseExisting: StoredShortVideo = {
    id: "reel-existing-1",
    sourcePlatform: "youtube_shorts_api",
    sourceVideoId: "abcDEF12345",
    sourceType: "youtube_shorts",
    videoUrl: null,
    embedUrl: "https://www.youtube-nocookie.com/embed/abcDEF12345?rel=0&playsinline=1",
    thumbnailUrl: null,
    creatorName: "Scene Creator",
    creatorHandle: "@scenes",
    creatorAvatarUrl: null,
    title: "Unforgettable highway pursuit sequence",
    caption: "Incredible stunts in the desert chase",
    hashtags: ["action"],
    genreSlugs: ["action"],
    linkedMedia: null,
    durationSeconds: 45,
    status: "published",
    publishedAt: "2026-12-20T00:00:00.000Z",
    createdAt: "2026-12-20T00:00:00.000Z",
    contentFingerprint: computeContentFingerprint(
      null,
      "https://www.youtube-nocookie.com/embed/abcDEF12345",
    ),
    perceptualHash: "a1b2c3d4e5f60708",
  };

  it("canonicalizes YouTube URL formats into a single fingerprint", () => {
    expect(normalizeMediaUrl("https://youtu.be/abcDEF12345?si=xyz")).toBe(
      normalizeMediaUrl("https://www.youtube-nocookie.com/embed/abcDEF12345?rel=0&autoplay=1"),
    );
    expect(normalizeMediaUrl("https://www.youtube.com/shorts/abcDEF12345")).toBe(
      normalizeMediaUrl("https://m.youtube.com/watch?v=abcDEF12345&utm_source=test"),
    );
  });

  it("canonicalizes TikTok, Instagram, and Facebook share/embed URLs", () => {
    expect(normalizeMediaUrl("https://www.tiktok.com/@creator/video/7345678901234567890")).toBe(
      normalizeMediaUrl("https://www.tiktok.com/player/v1/7345678901234567890"),
    );
    expect(normalizeMediaUrl("https://www.instagram.com/reel/AbC123xyz/")).toBe(
      normalizeMediaUrl("https://www.instagram.com/reel/AbC123xyz/embed/"),
    );
    expect(normalizeMediaUrl("https://www.facebook.com/sosonet/videos/123456789/")).toBe(
      normalizeMediaUrl(
        "https://www.facebook.com/plugins/video.php?href=https%3A%2F%2Fwww.facebook.com%2Fsosonet%2Fvideos%2F123456789%2F",
      ),
    );
  });

  it("detects source ID, URL fingerprint, perceptual hash, and caption similarity duplicates", () => {
    expect(
      checkDuplicateReel(
        {
          sourcePlatform: "youtube_shorts_api",
          sourceVideoId: "abcDEF12345",
          videoUrl: null,
          embedUrl: "https://www.youtube-nocookie.com/embed/OTHER123456",
          title: "Different title",
          caption: "Different caption",
        },
        [baseExisting],
      ),
    ).toMatchObject({ isDuplicate: true, reason: "source_id", matchedReelId: "reel-existing-1" });

    expect(
      checkDuplicateReel(
        {
          sourcePlatform: "admin_curated",
          sourceVideoId: "new-id",
          videoUrl: null,
          embedUrl: "https://youtu.be/abcDEF12345",
          title: "Renamed clip",
          caption: "Different text",
        },
        [baseExisting],
      ),
    ).toMatchObject({ isDuplicate: true, reason: "url_fingerprint" });

    expect(perceptualHashDistance("a1b2c3d4e5f60708", "a1b2c3d4e5f60709")).toBe(1);
    expect(
      checkDuplicateReel(
        {
          sourcePlatform: "admin_curated",
          sourceVideoId: "hash-dup",
          videoUrl: "https://cdn.example.com/reencoded.mp4",
          embedUrl: null,
          perceptualHash: "a1b2c3d4e5f60709",
          title: "Re-encoded clip",
          caption: "Uploaded elsewhere",
        },
        [baseExisting],
      ),
    ).toMatchObject({ isDuplicate: true, reason: "perceptual_hash" });

    expect(
      checkDuplicateReel(
        {
          sourcePlatform: "admin_curated",
          sourceVideoId: "text-dup",
          videoUrl: "https://cdn.example.com/unique-url.mp4",
          embedUrl: null,
          title: "Unforgettable highway pursuit sequence",
          caption: "Incredible stunts in the desert chase",
        },
        [baseExisting],
      ),
    ).toMatchObject({ isDuplicate: true, reason: "caption_similarity" });
  });
});

describe("AI movie identification helpers & safe Watch Now links", () => {
  it("maps confidence thresholds honestly", () => {
    expect(scoreConfidenceLevel(0.85)).toBe("high");
    expect(scoreConfidenceLevel(0.6)).toBe("medium");
    expect(scoreConfidenceLevel(0.2)).toBe("low");
    expect(scoreConfidenceLevel(0)).toBe("none");

    expect(verificationStatusFromConfidence("high")).toBe("verified");
    expect(verificationStatusFromConfidence("medium")).toBe("needs_review");
    expect(verificationStatusFromConfidence("low")).toBe("unidentified");
  });

  it("honors explicit verified TMDB link and rejects invented hrefs", async () => {
    expect(isSafeInternalMediaHref("/movie/603")).toBe(true);
    expect(isSafeInternalMediaHref("/tv/1399")).toBe(true);
    expect(isSafeInternalMediaHref("https://evil.example.com/movie/603")).toBe(false);
    expect(isSafeInternalMediaHref("/reels")).toBe(false);

    const result = await identifyMovieForClip({
      sourcePlatform: "admin_curated",
      sourceVideoId: "verified-1",
      sourceType: "youtube_shorts",
      videoUrl: null,
      embedUrl: "https://www.youtube-nocookie.com/embed/abcDEF12345",
      thumbnailUrl: null,
      creatorName: "Curator",
      creatorHandle: null,
      creatorAvatarUrl: null,
      title: "Iconic scene",
      caption: "Great moment",
      hashtags: ["cinema"],
      durationSeconds: 40,
      rightsStatus: "official_embed_only",
      rightsBasis: "Verified embed",
      explicitGenres: ["sci-fi"],
      explicitLinkedMedia: {
        mediaType: "movie",
        movieId: 603,
        title: "The Matrix",
        year: "1999",
        rating: 8.2,
        posterPath: "/poster.jpg",
        backdropPath: "/backdrop.jpg",
        href: "/movie/603",
        watchNowUrl: "/movie/603",
        downloadUrl: null,
      },
    });
    expect(result.confidenceLevel).toBe("high");
    expect(result.verificationStatus).toBe("verified");
    expect(result.matched?.tmdbId).toBe(603);
    expect(result.evidence.length).toBeGreaterThan(0);
  });

  it("returns unidentified when metadata is insufficient and never invents a movie match", async () => {
    const result = await identifyMovieForClip({
      sourcePlatform: "creator_upload",
      sourceVideoId: "unknown-1",
      sourceType: "direct_video",
      videoUrl: "https://cdn.example.com/unknown.mp4",
      embedUrl: null,
      thumbnailUrl: null,
      creatorName: "User",
      creatorHandle: null,
      creatorAvatarUrl: null,
      title: "Best movie scene clip viral fyp",
      caption: "Watch now #movie #shorts",
      hashtags: ["movie", "shorts"],
      durationSeconds: 20,
      rightsStatus: "pending_verification",
      rightsBasis: "Awaiting verification",
    });
    expect(result.matched).toBeNull();
    expect(result.verificationStatus).toBe("unidentified");
  });

  it("maps authorized TikTok, Instagram, and Facebook account videos into official embeds", async () => {
    const previous = {
      tiktok: process.env.TIKTOK_ACCESS_TOKEN,
      instagramToken: process.env.INSTAGRAM_GRAPH_ACCESS_TOKEN,
      instagramId: process.env.INSTAGRAM_IG_USER_ID,
      instagramDiscovery: process.env.INSTAGRAM_DISCOVERY_USERNAMES,
      facebookToken: process.env.FACEBOOK_PAGE_ACCESS_TOKEN,
      facebookId: process.env.FACEBOOK_PAGE_ID,
    };
    process.env.TIKTOK_ACCESS_TOKEN = "test-tiktok-token";
    process.env.INSTAGRAM_GRAPH_ACCESS_TOKEN = "test-instagram-token";
    process.env.INSTAGRAM_IG_USER_ID = "ig-user-1";
    process.env.INSTAGRAM_DISCOVERY_USERNAMES = "public_creator";
    process.env.FACEBOOK_PAGE_ACCESS_TOKEN = "test-facebook-token";
    process.env.FACEBOOK_PAGE_ID = "page-1";
    const originalFetch = globalThis.fetch;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("open.tiktokapis.com")) {
        return new Response(JSON.stringify({
          data: {
            videos: [{
              id: "7345678901234567890",
              title: "Short action scene",
              video_description: "A permitted creator clip",
              duration: 42,
              embed_link: "https://www.tiktok.com/player/v1/7345678901234567890",
              create_time: 1766000000,
            }],
            has_more: false,
          },
          error: { code: "ok" },
        }), { status: 200 });
      }
      if (url.includes("/ig-user-1/media")) {
        return new Response(JSON.stringify({
          data: [{
            id: "instagram-media-1",
            caption: "A dramatic moment",
            media_type: "VIDEO",
            media_product_type: "REELS",
            permalink: "https://www.instagram.com/reel/AbC123xyz/",
            username: "sosonet_creator",
            timestamp: "2026-12-20T12:00:00+0000",
          }],
        }), { status: 200 });
      }
      if (url.includes("/ig-user-1?")) {
        return new Response(JSON.stringify({
          business_discovery: {
            username: "public_creator",
            media: {
              data: [{
                id: "instagram-discovery-1",
                caption: "A public creator Reel",
                media_type: "VIDEO",
                media_product_type: "REELS",
                permalink: "https://www.instagram.com/reel/Public123/",
                timestamp: "2026-12-21T12:00:00+0000",
              }],
            },
          },
        }), { status: 200 });
      }
      return new Response(JSON.stringify({
        data: [{
          id: "page-post-1",
          message: "A short Page video",
          permalink_url: "https://www.facebook.com/sosonet/videos/123456789/",
          attachments: { data: [{ media_type: "video", type: "video_inline", target: { id: "123456789" } }] },
        }],
      }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    try {
      const [tiktok, instagram, facebook] = await Promise.all([
        discoverFromTikTokDisplayApi({ maxResults: 5 }),
        discoverFromInstagramGraphApi({ maxResults: 5 }),
        discoverFromFacebookPageApi({ maxResults: 5 }),
      ]);
      expect(tiktok.candidates[0]).toMatchObject({
        sourcePlatform: "tiktok_official_api",
        sourceType: "tiktok_embed",
        sourceVideoId: "7345678901234567890",
        embedUrl: "https://www.tiktok.com/player/v1/7345678901234567890",
      });
      expect(instagram.candidates[0]).toMatchObject({
        sourcePlatform: "instagram_graph_api",
        sourceType: "instagram_embed",
        embedUrl: "https://www.instagram.com/reel/AbC123xyz/embed/",
      });
      expect(instagram.candidates.some((candidate) =>
        candidate.sourceVideoId === "instagram-discovery-1" &&
        candidate.creatorHandle === "@public_creator",
      )).toBe(true);
      expect(facebook.candidates[0]).toMatchObject({
        sourcePlatform: "facebook_video_api",
        sourceType: "facebook_embed",
        sourceVideoId: "123456789",
      });
    } finally {
      vi.stubGlobal("fetch", originalFetch);
      if (previous.tiktok === undefined) delete process.env.TIKTOK_ACCESS_TOKEN;
      else process.env.TIKTOK_ACCESS_TOKEN = previous.tiktok;
      if (previous.instagramToken === undefined) delete process.env.INSTAGRAM_GRAPH_ACCESS_TOKEN;
      else process.env.INSTAGRAM_GRAPH_ACCESS_TOKEN = previous.instagramToken;
      if (previous.instagramId === undefined) delete process.env.INSTAGRAM_IG_USER_ID;
      else process.env.INSTAGRAM_IG_USER_ID = previous.instagramId;
      if (previous.instagramDiscovery === undefined) delete process.env.INSTAGRAM_DISCOVERY_USERNAMES;
      else process.env.INSTAGRAM_DISCOVERY_USERNAMES = previous.instagramDiscovery;
      if (previous.facebookToken === undefined) delete process.env.FACEBOOK_PAGE_ACCESS_TOKEN;
      else process.env.FACEBOOK_PAGE_ACCESS_TOKEN = previous.facebookToken;
      if (previous.facebookId === undefined) delete process.env.FACEBOOK_PAGE_ID;
      else process.env.FACEBOOK_PAGE_ID = previous.facebookId;
    }
  });

  it("parses ISO-8601 durations and reports truthful integration statuses", () => {
    expect(parseIsoDurationSeconds("PT1M15S")).toBe(75);
    expect(parseIsoDurationSeconds("PT45S")).toBe(45);
    expect(parseIsoDurationSeconds("invalid")).toBeNull();

    const statuses = getIntegrationStatuses();
    expect(statuses.some((s) => s.id === "youtube_shorts_api")).toBe(true);
    expect(statuses.some((s) => s.id === "licensed_provider")).toBe(true);
    expect(statuses.some((s) => s.id === "database")).toBe(true);
  });
});

describe("Discovery pipeline idempotency, governance, retry, and analytics", () => {
  let tempDir = "";
  const prevDataDir = process.env.SOSONET_DATA_DIR;
  const prevYtKey = process.env.YOUTUBE_API_KEY;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "sosonet-reels-test-"));
    process.env.SOSONET_DATA_DIR = tempDir;
    delete process.env.YOUTUBE_API_KEY;
  });

  afterEach(async () => {
    if (prevDataDir === undefined) delete process.env.SOSONET_DATA_DIR;
    else process.env.SOSONET_DATA_DIR = prevDataDir;
    if (prevYtKey === undefined) delete process.env.YOUTUBE_API_KEY;
    else process.env.YOUTUBE_API_KEY = prevYtKey;
    if (tempDir) await rm(tempDir, { recursive: true, force: true });
  });

  it("stays idempotent on repeated processing, blocks unverified publish, and computes analytics", async () => {
    const first = await processDiscoveryCandidate(
      {
        sourcePlatform: "creator_upload",
        sourceVideoId: "clip-101",
        sourceType: "direct_video",
        videoUrl: "https://cdn.example.com/clip-101.mp4",
        embedUrl: null,
        thumbnailUrl: null,
        creatorName: "Creator A",
        creatorHandle: "@creatorA",
        creatorAvatarUrl: null,
        title: "Rooftop jump",
        caption: "Awesome stunt",
        hashtags: ["action"],
        durationSeconds: 30,
        rightsStatus: "pending_verification",
        rightsBasis: "Awaiting creator license",
        explicitGenres: ["action"],
        explicitLinkedMedia: {
          mediaType: "movie",
          movieId: 603,
          title: "The Matrix",
          year: "1999",
          rating: 8.2,
          posterPath: null,
          backdropPath: null,
          href: "/movie/603",
          watchNowUrl: "/movie/603",
          downloadUrl: null,
        },
      },
      { autoPublishEnabled: true },
    );

    expect(first.outcome).toBe("rights_required");
    expect(await listPublishedShortVideos()).toHaveLength(0);

    // Repeating same sourceVideoId returns existing safely without adding a duplicate row
    const second = await processDiscoveryCandidate(
      {
        sourcePlatform: "creator_upload",
        sourceVideoId: "clip-101",
        sourceType: "direct_video",
        videoUrl: "https://cdn.example.com/clip-101.mp4",
        embedUrl: null,
        thumbnailUrl: null,
        creatorName: "Creator A",
        creatorHandle: "@creatorA",
        creatorAvatarUrl: null,
        title: "Rooftop jump",
        caption: "Awesome stunt",
        hashtags: ["action"],
        durationSeconds: 30,
        rightsStatus: "pending_verification",
        rightsBasis: "Awaiting creator license",
      },
      { autoPublishEnabled: true },
    );
    expect(second.skippedExisting).toBe(true);
    expect(second.outcome).toBe("duplicate");
    expect(second.video.id).toBe(first.video.id);

    // Admin CANNOT publish before verifying rights
    await expect(
      updateShortVideo(first.video.id, { reviewStatus: "published", status: "published" }),
    ).rejects.toThrow("RIGHTS_REQUIRED_BEFORE_PUBLISH");

    // Once rights verified, admin CAN publish and it appears in feed
    const published = await updateShortVideo(first.video.id, {
      rightsStatus: "authorized_host",
      reviewStatus: "published",
      status: "published",
      adminAction: { action: "publish", actor: "admin", note: "License verified" },
    });
    expect(published?.status).toBe("published");
    expect(published?.adminDecisions?.[0]?.action).toBe("publish");
    expect(await listPublishedShortVideos()).toHaveLength(1);

    // Analytics & unseen-first ranking
    const summary = buildReelsAnalyticsSummary({
      allVideos: [published!],
      likeCounts: { [published!.id]: 5 },
      commentCounts: { [published!.id]: 2 },
      saveCounts: { [published!.id]: 3 },
      stats: { [published!.id]: { views: 25, watchNowClicks: 4, downloadClicks: 0, playbackErrors: 0 } },
    });
    expect(summary.totalPublished).toBe(1);
    expect(summary.totalLikes).toBe(5);
    expect(summary.totalWatchNowClicks).toBe(4);
    expect(summary.uniqueMoviesRepresented).toBe(1);

    const a: ReelItem = {
      ...published!,
      id: "seen-reel",
      likeCount: 100,
      commentCount: 10,
      likedByUser: false,
      savedByUser: false,
    };
    const b: ReelItem = {
      ...published!,
      id: "unseen-reel",
      likeCount: 1,
      commentCount: 0,
      likedByUser: false,
      savedByUser: false,
    };
    expect(rankReelsForViewer([a, b], new Set(["seen-reel"]))[0]?.id).toBe("unseen-reel");
  });

  it("records unconfigured source errors honestly and supports retrying failed jobs", async () => {
    const job = await runDiscoveryPipeline({
      trigger: "manual",
      query: "classic scene",
      platforms: ["youtube_shorts_api"],
      autoPublishEnabled: false,
    });
    expect(job.status).toBe("failed");
    expect(job.errors[0]).toContain("YOUTUBE_API_KEY");

    const retry = await retryDiscoveryJob(job.id);
    expect(retry.ok).toBe(true);
    if (retry.ok) {
      expect(retry.job.trigger).toBe("retry");
      expect(retry.job.parentJobId).toBe(job.id);
      expect(retry.job.retryCount).toBe(1);
    }

    const jobs = await listDiscoveryJobs(10);
    expect(jobs.length).toBe(2);
  });
});
