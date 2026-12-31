import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ unstable_cache: (fn: (...args: unknown[]) => unknown) => fn }));

import {
  getNollywoodDiscoveryAudit,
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
  it("includes full-length uploads from every year on allow-listed film channels and ranks by current engagement", async () => {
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

    expect(results).toHaveLength(12);
    const liveResult = results.find((item) => item.href === "/movie/yt-AAAAAAAAAAA");
    expect(liveResult).toMatchObject({
      title: "THE 2026 HIT",
      releaseDate: null,
      sourcePublishedAt: "2026-12-10T18:00:00Z",
      artworkType: "landscape_thumbnail",
      overview: "",
      releaseYear: null,
      rating: 0,
      runtime: null,
      runtimeSourceUrl: null,
      popularity: 2_500_000,
      href: "/movie/yt-AAAAAAAAAAA",
      badgeLabel: "Nollywood",
    });
    expect(liveResult?.posterPath).toContain("AAAAAAAAAAA");
    expect(liveResult).not.toHaveProperty("originCountry");
    expect(results.every((item) => item.releaseDate == null || Boolean(item.releaseDateSourceUrl && item.releaseYear === item.releaseDate.slice(0, 4)))).toBe(true);
    expect(results.some((item) => item.href === "/movie/yt-BBBBBBBBBBB")).toBe(true);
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
      media: { releaseDate: null, sourcePublishedAt: "2026-12-10T18:00:00Z", artworkType: "landscape_thumbnail", overview: "", runtime: null, runtimeSourceUrl: null, href: "/movie/yt-AAAAAAAAAAA" },
    });
  });

  it("keeps ten curated full-length upload records available when YouTube API requests fail", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "test-server-key");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("quota exceeded", { status: 403 })),
    );

    const results = await getTrendingNollywoodVideos(20);
    expect(results).toHaveLength(10);
    expect(new Set(results.map((item) => item.href)).size).toBe(results.length);
    expect(results.every((item) => item.sourcePublishedAt?.startsWith("2026-") && (item.releaseDate == null || Boolean(item.releaseDateSourceUrl && item.releaseYear === item.releaseDate.slice(0, 4))))).toBe(true);
    expect(results.every((item) => item.href?.startsWith("/movie/yt-"))).toBe(true);
    expect(results.every((item) => item.artworkType === "landscape_thumbnail")).toBe(true);
    expect(results.every((item) => item.posterPath?.startsWith("https://i.ytimg.com/"))).toBe(true);
    expect(results.every((item) => item.metadataEnrichmentStatus === "verified" && Boolean(item.synopsisSourceUrl) && item.overview.trim().length > 100)).toBe(true);
    expect(results.every((item) => item.rating === 0)).toBe(true);
    expect(results.every((item) => item.runtime === null && item.runtimeSourceUrl == null)).toBe(true);
    const okosisi = results.find((item) => item.title === "OKOSISI");
    expect(okosisi?.genreIds).toEqual([18, 10751]);
  });

  it("serves a verified cached detail page if YouTube is temporarily unavailable", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "test-server-key");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("temporarily unavailable", { status: 503 })),
    );

    const detail = await getNollywoodYouTubeDetail("CKkuFOL0LSk");
    expect(detail).toMatchObject({
      videoId: "CKkuFOL0LSk",
      media: { title: "OKOSISI", releaseDate: "2026-12-12", releaseYear: "2026", releaseDateSourceUrl: "https://www.nollywood.com/movies/okosisi-2026", sourcePublishedAt: "2026-12-12", artworkType: "landscape_thumbnail", metadataEnrichmentStatus: "verified", synopsisSourceUrl: "https://www.nollywood.com/movies/okosisi-2026" },
      channelTitle: "Uche Montana TV",
      watchUrl: "https://www.youtube.com/watch?v=CKkuFOL0LSk",
    });
    expect(detail?.media.overview).toContain("traditional title places growing pressure");
  });

  it("follows YouTube continuation tokens until each configured channel is exhausted", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "test-server-key");
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (!url.pathname.endsWith("/search")) return jsonResponse({ items: [] });
      if (url.searchParams.get("channelId") === TRUSTED_CHANNEL && !url.searchParams.has("pageToken")) {
        return jsonResponse({ items: [], nextPageToken: "CONTINUATION_PAGE_2" });
      }
      return jsonResponse({ items: [] });
    });
    vi.stubGlobal("fetch", fetchMock);

    const audit = await getNollywoodDiscoveryAudit();
    const trustedSource = audit.sources.find((source) => source.channelId === TRUSTED_CHANNEL);

    expect(trustedSource).toMatchObject({
      pagesFetched: 2,
      exhausted: true,
      failedPages: 0,
    });
    expect(fetchMock.mock.calls.some(([input]) =>
      new URL(String(input)).searchParams.get("pageToken") === "CONTINUATION_PAGE_2",
    )).toBe(true);
  });

  it("reports live discovery as blocked rather than complete when the YouTube API key is absent", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "");
    const audit = await getNollywoodDiscoveryAudit();

    expect(audit.configured).toBe(false);
    expect(audit.sources).toHaveLength(4);
    expect(audit.sources.every((source) => source.exhausted === false && source.failedPages === 1)).toBe(true);
    expect(audit.rawSearchResultCount).toBe(0);
  });

  it("rejects malformed video IDs before calling YouTube", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "test-server-key");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(getNollywoodYouTubeDetail("not-a-video-id")).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
