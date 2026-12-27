// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import {
  getSourceEnabledMap,
  isSourceEnabled,
  setSourceEnabled,
} from "@/lib/reels/discovery/sources-config";
import {
  addReelComment,
  deleteReelComment,
  editReelComment,
  getUserSavedReels,
  listReelComments,
  reportReelComment,
  toggleReelLike,
  toggleSavedReel,
} from "@/lib/reels/store";
import {
  buildCanonicalMediaHref,
  hasVerifiedCanonicalMedia,
  isSafeInternalMediaHref,
  type StoredShortVideo,
} from "@/lib/reels/types";

describe("Reel engagement persistence (likes, favorites, comments, edit, report)", () => {
  let tempDir = "";
  const prevDataDir = process.env.SOSONET_DATA_DIR;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "sosonet-engagement-test-"));
    process.env.SOSONET_DATA_DIR = tempDir;
  });

  afterEach(async () => {
    if (prevDataDir === undefined) delete process.env.SOSONET_DATA_DIR;
    else process.env.SOSONET_DATA_DIR = prevDataDir;
    if (tempDir) await rm(tempDir, { recursive: true, force: true });
  });

  it("persists likes, prevents duplicates, and toggles cleanly", async () => {
    const first = await toggleReelLike("reel-1", "user-a", true);
    expect(first).toEqual({ liked: true, likeCount: 1 });

    // Force-like again must NOT duplicate
    const dup = await toggleReelLike("reel-1", "user-a", true);
    expect(dup).toEqual({ liked: true, likeCount: 1 });

    const secondUser = await toggleReelLike("reel-1", "user-b", false);
    expect(secondUser).toEqual({ liked: true, likeCount: 2 });

    const unliked = await toggleReelLike("reel-1", "user-a", false);
    expect(unliked).toEqual({ liked: false, likeCount: 1 });
  });

  it("persists favorites/saved Reels and prevents duplicates", async () => {
    const summary = {
      id: "reel-1",
      movieId: 945961,
      mediaType: "movie" as const,
      title: "Alien: Romulus",
      year: "2024",
      rating: 7.2,
      posterPath: "/poster.jpg",
      backdropPath: "/backdrop.jpg",
      href: "/movie/945961",
    };

    const added = await toggleSavedReel("user-a", summary);
    expect(added.saved).toBe(true);
    expect(await getUserSavedReels("user-a")).toHaveLength(1);

    const removed = await toggleSavedReel("user-a", summary);
    expect(removed.saved).toBe(false);
    expect(await getUserSavedReels("user-a")).toHaveLength(0);
  });

  it("supports creating, editing own, reporting, and deleting own comments with ownership enforcement", async () => {
    const created = await addReelComment({
      reelId: "reel-1",
      userId: "user-a",
      authorName: "Alice",
      body: "Incredible cinematography!",
    });
    expect(created.canEdit).toBe(true);
    expect(created.canDelete).toBe(true);

    // Other user CANNOT edit or delete Alice's comment
    const forbiddenEdit = await editReelComment({
      reelId: "reel-1",
      commentId: created.id,
      userId: "user-b",
      body: "Hacked!",
    });
    expect(forbiddenEdit.status).toBe("forbidden");

    const forbiddenDelete = await deleteReelComment({
      reelId: "reel-1",
      commentId: created.id,
      userId: "user-b",
    });
    expect(forbiddenDelete).toBe("forbidden");

    // Alice edits her own comment
    const updated = await editReelComment({
      reelId: "reel-1",
      commentId: created.id,
      userId: "user-a",
      body: "Absolutely incredible cinematography!",
    });
    expect(updated.status).toBe("updated");
    if (updated.status === "updated") {
      expect(updated.comment.body).toBe("Absolutely incredible cinematography!");
      expect(updated.comment.editedAt).toBeTruthy();
    }

    // Bob reports the comment; duplicate report is prevented
    expect(
      await reportReelComment({
        reelId: "reel-1",
        commentId: created.id,
        reporterId: "user-b",
        reason: "Spam",
      }),
    ).toBe("reported");
    expect(
      await reportReelComment({
        reelId: "reel-1",
        commentId: created.id,
        reporterId: "user-b",
        reason: "Spam",
      }),
    ).toBe("already_reported");

    const listedForBob = await listReelComments("reel-1", "user-b");
    expect(listedForBob[0]?.reportCount).toBe(1);
    expect(listedForBob[0]?.canEdit).toBe(false);
    expect(listedForBob[0]?.canDelete).toBe(false);

    // Alice deletes her own comment
    expect(
      await deleteReelComment({
        reelId: "reel-1",
        commentId: created.id,
        userId: "user-a",
      }),
    ).toBe("deleted");
    expect(await listReelComments("reel-1", "user-a")).toHaveLength(0);
  });

  it("persists admin source enable/disable toggles", async () => {
    expect(await isSourceEnabled("youtube_shorts_api")).toBe(true);
    await setSourceEnabled("youtube_shorts_api", false);
    expect(await isSourceEnabled("youtube_shorts_api")).toBe(false);
    const map = await getSourceEnabledMap();
    expect(map.youtube_shorts_api).toBe(false);
    await setSourceEnabled("youtube_shorts_api", true);
    expect(await isSourceEnabled("youtube_shorts_api")).toBe(true);
  });
});

describe("Canonical Reel-to-Movie relationship validation", () => {
  it("rejects protocol-relative URLs, mismatched IDs, and unverified links", () => {
    expect(isSafeInternalMediaHref("//evil.com/movie/1")).toBe(false);
    expect(isSafeInternalMediaHref("/movie/1061474")).toBe(true);
    expect(isSafeInternalMediaHref("/tv/1399")).toBe(true);

    expect(
      hasVerifiedCanonicalMedia({
        mediaType: "movie",
        movieId: 1061474,
        title: "Superman",
        year: "2025",
        rating: 7.3,
        posterPath: null,
        backdropPath: null,
        href: "/movie/1061474",
        watchNowUrl: "/movie/1061474",
        downloadUrl: null,
      }),
    ).toBe(true);

    // Mismatched href must fail
    expect(
      hasVerifiedCanonicalMedia({
        mediaType: "movie",
        movieId: 1061474,
        title: "Superman",
        year: "2025",
        rating: 7.3,
        posterPath: null,
        backdropPath: null,
        href: "/movie/999999",
        watchNowUrl: "/movie/999999",
        downloadUrl: null,
      }),
    ).toBe(false);

    expect(hasVerifiedCanonicalMedia(null)).toBe(false);
  });

  it("verifies multiple published Reel fixtures map to exact canonical movie pages", () => {
    // Deterministic CI fixtures replace the ignored local production data file.
    const published = [
      {
        id: "yt-rqV6AAqUlc0",
        status: "published",
        aiVerificationStatus: "verified",
        linkedMedia: {
          mediaType: "movie",
          movieId: 1160018,
          title: "KILL",
          year: "2024",
          rating: 7.2,
          posterPath: "/kill-poster.jpg",
          backdropPath: "/kill-backdrop.jpg",
          href: "/movie/1160018",
          watchNowUrl: "/movie/1160018",
          downloadUrl: null,
        },
      },
      {
        id: "yt-reel-second",
        status: "published",
        aiVerificationStatus: "verified",
        linkedMedia: {
          mediaType: "movie",
          movieId: 12345,
          title: "Second verified movie",
          year: "2026",
          rating: 6.8,
          posterPath: "/second-poster.jpg",
          backdropPath: null,
          href: "/movie/12345",
          watchNowUrl: "/movie/12345",
          downloadUrl: null,
        },
      },
    ] as unknown as StoredShortVideo[];

    expect(published.length).toBeGreaterThan(1);
    for (const reel of published) {
      expect(hasVerifiedCanonicalMedia(reel.linkedMedia)).toBe(true);
      expect(reel.linkedMedia?.href).toBe(
        buildCanonicalMediaHref(reel.linkedMedia!.mediaType, reel.linkedMedia!.movieId),
      );
      expect(reel.aiVerificationStatus).toBe("verified");
    }

    // KILL (2024) must map to the Lakshya film #1160018, not Scottish thriller #716309.
    const killReel = published.find((v) => v.id === "yt-rqV6AAqUlc0");
    expect(killReel?.linkedMedia?.movieId).toBe(1160018);
    expect(killReel?.linkedMedia?.href).toBe("/movie/1160018");
  });
});
