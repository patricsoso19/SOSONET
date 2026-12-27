import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  getNollywoodYouTubeDetail,
  getTrendingNollywoodVideos,
} from "@/lib/nollywood/youtube-discovery";

const TRUSTED_CHANNEL = "UCbvdwZvZgdl-pPyomEmaEfg";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("verified Nollywood YouTube discovery", () => {
  it("keeps only full-length 2026 movies from allow-listed Nigerian film channels and ranks real views", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "test-server-key");

    const searchItems = [
      {
        id: { videoId: "AAAAAAAAAAA" },
        snippet: {
          title: "THE 2026 HIT (Full Movie) | Nigerian Movies 2026 Latest Full Movies",
          publishedAt: "2026-12-10T18:00:00Z",
          channelId: TRUSTED_CHANNEL,
          channelTitle: "Omoni Oboli TV",
          thumbnails: { high: { url: "https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg" } },
        },
      },
      {
        id: { videoId: "BBBBBBBBBBB" },
        snippet: {
          title: "OLDER FILM (Full Movie) | Nigerian Movies 2025",
          publishedAt: "2025-12-10T18:00:00Z",
          channelId: TRUSTED_CHANNEL,
          channelTitle: "Omoni Oboli TV",
          thumbnails: { high: { url: "https://i.ytimg.com/vi/BBBBBBBBBBB/hqdefault.jpg" } },
        },
      },
      {
        id: { videoId: "CCCCCCCCCCC" },
        snippet: {
          title: "SHORT PROMO (Full Movie)",
          publishedAt: "2026-12-10T18:00:00Z",
          channelId: TRUSTED_CHANNEL,
          channelTitle: "Omoni Oboli TV",
          thumbnails: { high: { url: "https://i.ytimg.com/vi/CCCCCCCCCCC/hqdefault.jpg" } },
        },
      },
      {
        id: { videoId: "DDDDDDDDDDD" },
        snippet: {
          title: "UNTRUSTED UPLOAD (Full Movie)",
          publishedAt: "2026-12-10T18:00:00Z",
          channelId: "UC0000000000000000000000",
          channelTitle: "Random Movies",
          thumbnails: { high: { url: "https://i.ytimg.com/vi/DDDDDDDDDDD/hqdefault.jpg" } },
        },
      },
    ];

    const videoItems = [
      {
        id: "AAAAAAAAAAA",
        snippet: {
          title: "THE 2026 HIT (Full Movie) | Nigerian Movies 2026 Latest Full Movies",
          description: "A verified Nigerian feature film story.",
          publishedAt: "2026-12-10T18:00:00Z",
          channelId: TRUSTED_CHANNEL,
          channelTitle: "Omoni Oboli TV",
          thumbnails: { high: { url: "https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg" } },
        },
        statistics: { viewCount: "2500000", likeCount: "45000", commentCount: "2300" },
        contentDetails: { duration: "PT2H10M" },
      },
      {
        id: "BBBBBBBBBBB",
        snippet: {
          title: "OLDER FILM (Full Movie)",
          description: "An old upload.",
          publishedAt: "2025-12-10T18:00:00Z",
          channelId: TRUSTED_CHANNEL,
          channelTitle: "Omoni Oboli TV",
          thumbnails: { high: { url: "https://i.ytimg.com/vi/BBBBBBBBBBB/hqdefault.jpg" } },
        },
        statistics: { viewCount: "9000000", likeCount: "100000", commentCount: "5000" },
        contentDetails: { duration: "PT2H" },
      },
      {
        id: "CCCCCCCCCCC",
        snippet: {
          title: "SHORT PROMO (Full Movie)",
          description: "Short promotional clip.",
          publishedAt: "2026-12-10T18:00:00Z",
          channelId: TRUSTED_CHANNEL,
          channelTitle: "Omoni Oboli TV",
          thumbnails: { high: { url: "https://i.ytimg.com/vi/CCCCCCCCCCC/hqdefault.jpg" } },
        },
        statistics: { viewCount: "8000000", likeCount: "50000", commentCount: "1000" },
        contentDetails: { duration: "PT15M" },
      },
      {
        id: "DDDDDDDDDDD",
        snippet: {
          title: "UNTRUSTED UPLOAD (Full Movie)",
          description: "Not from an approved channel.",
          publishedAt: "2026-12-10T18:00:00Z",
          channelId: "UC0000000000000000000000",
          channelTitle: "Random Movies",
          thumbnails: { high: { url: "https://i.ytimg.com/vi/DDDDDDDDDDD/hqdefault.jpg" } },
        },
        statistics: { viewCount: "7000000", likeCount: "40000", commentCount: "800" },
        contentDetails: { duration: "PT2H" },
      },
    ];

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith("/search")) return jsonResponse({ items: searchItems });
      return jsonResponse({ items: videoItems });
    });
    vi.stubGlobal("fetch", fetchMock);

    const results = await getTrendingNollywoodVideos(20);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      title: "THE 2026 HIT",
      releaseDate: "2026-12-10",
      originCountry: ["NG"],
      rating: 0,
      popularity: 2_500_000,
      href: "/movie/yt-AAAAAAAAAAA",
      badgeLabel: "Nollywood",
    });
    expect(results[0]?.posterPath).toContain("AAAAAAAAAAA");
    expect(fetchMock).toHaveBeenCalled();
  });

  it("returns verified video metadata for the SosoNet movie detail route", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "test-server-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          items: [
            {
              id: "AAAAAAAAAAA",
              snippet: {
                title: "THE 2026 HIT (Full Movie)",
                description: "Feature film synopsis.",
                publishedAt: "2026-12-10T18:00:00Z",
                channelId: TRUSTED_CHANNEL,
                channelTitle: "Omoni Oboli TV",
                thumbnails: { high: { url: "https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg" } },
              },
              statistics: { viewCount: "2500000", likeCount: "45000", commentCount: "2300" },
              contentDetails: { duration: "PT2H10M" },
            },
          ],
        }),
      ),
    );

    const detail = await getNollywoodYouTubeDetail("AAAAAAAAAAA");
    expect(detail).toMatchObject({
      videoId: "AAAAAAAAAAA",
      channelTitle: "Omoni Oboli TV",
      views: 2_500_000,
      likes: 45_000,
      durationMinutes: 130,
      watchUrl: "https://www.youtube.com/watch?v=AAAAAAAAAAA",
      media: { releaseDate: "2026-12-10", href: "/movie/yt-AAAAAAAAAAA" },
    });
  });

  it("rejects malformed video IDs before calling YouTube", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "test-server-key");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(getNollywoodYouTubeDetail("not-a-video-id")).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
