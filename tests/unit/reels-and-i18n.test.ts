import { describe, expect, it } from "vitest";
import { detectMessageLanguage } from "@/lib/ai/language";
import { MESSAGES, SUPPORTED_LOCALES } from "@/lib/i18n/messages";
import {
  checkCommentModeration,
  createShortVideoSchema,
  filterReelsByGenre,
  interleaveMixedReels,
  isAllowedDirectVideoUrl,
  isAllowedSocialEmbedUrl,
  mapGenreIdsToSlugs,
  normalizeReelGenre,
  REEL_GENRES,
  sanitizeCommentText,
  type ReelItem,
} from "@/lib/reels/types";

function makeReel(overrides: Partial<ReelItem> & { id: string }): ReelItem {
  return {
    sourceType: "direct_video",
    videoUrl: "https://cdn.example.com/short.mp4",
    embedUrl: null,
    thumbnailUrl: null,
    creatorName: "Test Creator",
    creatorHandle: "@creator",
    creatorAvatarUrl: null,
    title: overrides.id,
    caption: "Short social video caption",
    hashtags: ["sosonet"],
    genreSlugs: [],
    linkedMedia: null,
    durationSeconds: 30,
    status: "published",
    publishedAt: "2026-12-25T00:00:00.000Z",
    createdAt: "2026-12-25T00:00:00.000Z",
    likeCount: 0,
    commentCount: 0,
    likedByUser: false,
    savedByUser: false,
    ...overrides,
  };
}

describe("SosoNet short-video Reels genre filtering & validation", () => {
  const sampleReels: ReelItem[] = [
    makeReel({ id: "reel-action-1", title: "Action Short 1", genreSlugs: ["action"] }),
    makeReel({ id: "reel-comedy-1", title: "Comedy Short 1", genreSlugs: ["comedy"] }),
    makeReel({ id: "reel-horror-1", title: "Horror Short 1", genreSlugs: ["horror"] }),
    makeReel({ id: "reel-action-2", title: "Action Short 2", genreSlugs: ["action", "thriller"] }),
    makeReel({ id: "reel-horror-2", title: "Horror Short 2", genreSlugs: ["horror"] }),
    makeReel({ id: "reel-comedy-2", title: "Comedy Short 2", genreSlugs: ["comedy"] }),
  ];

  it("includes all 12 required genre tabs in exact order", () => {
    expect(REEL_GENRES.map((g) => g.label)).toEqual([
      "ALL",
      "ACTION",
      "COMEDY",
      "ROMANCE",
      "HORROR",
      "DRAMA",
      "THRILLER",
      "SCI-FI",
      "ANIMATION",
      "ADVENTURE",
      "FANTASY",
      "DOCUMENTARY",
    ]);
  });

  it("returns mixed feed for ALL and interleaves primary genres", () => {
    const mixed = interleaveMixedReels(sampleReels);
    expect(mixed).toHaveLength(6);
    expect(mixed[0]?.genreSlugs[0]).toBe("action");
    expect(mixed[1]?.genreSlugs[0]).toBe("comedy");
    expect(mixed[2]?.genreSlugs[0]).toBe("horror");

    const allFiltered = filterReelsByGenre(mixed, "all");
    expect(allFiltered).toHaveLength(6);
    expect(allFiltered[0]?.id).toBe(mixed[0]?.id);
  });

  it("round-robins source platforms as well as genres", () => {
    const sourceMixed = [
      makeReel({ id: "yt-1", genreSlugs: ["action"], sourcePlatform: "youtube_shorts_api" }),
      makeReel({ id: "yt-2", genreSlugs: ["action"], sourcePlatform: "youtube_shorts_api" }),
      makeReel({ id: "tt-1", genreSlugs: ["action"], sourcePlatform: "tiktok_official_api" }),
      makeReel({ id: "ig-1", genreSlugs: ["action"], sourcePlatform: "instagram_graph_api" }),
    ];
    const mixed = interleaveMixedReels(sourceMixed);
    expect(mixed.map((reel) => reel.id)).toEqual(["yt-1", "tt-1", "ig-1", "yt-2"]);
  });

  it("filters ALL → ACTION → HORROR → COMEDY → ALL cleanly", () => {
    const action = filterReelsByGenre(sampleReels, "action");
    expect(action.map((r) => r.id)).toEqual(["reel-action-1", "reel-action-2"]);
    expect(action.every((r) => r.genreSlugs.includes("action"))).toBe(true);

    const horror = filterReelsByGenre(sampleReels, "horror");
    expect(horror.map((r) => r.id)).toEqual(["reel-horror-1", "reel-horror-2"]);
    expect(horror.every((r) => r.genreSlugs.includes("horror"))).toBe(true);

    const comedy = filterReelsByGenre(sampleReels, "comedy");
    expect(comedy.map((r) => r.id)).toEqual(["reel-comedy-1", "reel-comedy-2"]);
    expect(comedy.every((r) => r.genreSlugs.includes("comedy"))).toBe(true);

    const backToAll = filterReelsByGenre(sampleReels, "all");
    expect(backToAll).toHaveLength(6);
    expect(backToAll[0]?.id).toBe("reel-action-1");
  });

  it("returns empty array when selected genre has no short videos", () => {
    expect(filterReelsByGenre(sampleReels, "documentary")).toEqual([]);
  });

  it("validates official social embeds and direct video URLs strictly", () => {
    expect(isAllowedSocialEmbedUrl("https://www.tiktok.com/embed/v2/123")).toBe(true);
    expect(isAllowedSocialEmbedUrl("https://www.instagram.com/reel/abc/embed")).toBe(true);
    expect(isAllowedSocialEmbedUrl("https://www.facebook.com/plugins/video.php")).toBe(true);
    expect(isAllowedSocialEmbedUrl("https://evil.example.com/embed")).toBe(false);
    expect(isAllowedSocialEmbedUrl("javascript:alert(1)")).toBe(false);

    expect(isAllowedDirectVideoUrl("https://cdn.example.com/clip.mp4")).toBe(true);
    expect(isAllowedDirectVideoUrl("/videos/short.mp4")).toBe(true);
    expect(isAllowedDirectVideoUrl("//evil.com/clip.mp4")).toBe(false);

    expect(
      createShortVideoSchema.safeParse({
        sourceType: "tiktok_embed",
        embedUrl: "https://evil.example.com/foo",
        creatorName: "Creator",
        title: "Bad embed",
        genreSlugs: ["comedy"],
      }).success,
    ).toBe(false);

    expect(
      createShortVideoSchema.safeParse({
        sourceType: "direct_video",
        videoUrl: "https://cdn.example.com/vertical.mp4",
        creatorName: "Creator",
        title: "Valid short",
        genreSlugs: ["comedy"],
      }).success,
    ).toBe(true);
  });

  it("normalizes unknown genres safely to all", () => {
    expect(normalizeReelGenre("ACTION")).toBe("action");
    expect(normalizeReelGenre("sci-fi")).toBe("sci-fi");
    expect(normalizeReelGenre("unknown-xyz")).toBe("all");
    expect(normalizeReelGenre(undefined)).toBe("all");
  });

  it("maps TMDB genre IDs to reel genre slugs", () => {
    expect(mapGenreIdsToSlugs([28, 878])).toEqual(["action", "sci-fi"]);
    expect(mapGenreIdsToSlugs([99])).toEqual(["documentary"]);
  });
});

describe("Reel comments sanitization & moderation", () => {
  it("strips HTML tags and collapses whitespace", () => {
    expect(sanitizeCommentText("  <b>Great</b>   <script>alert(1)</script>video!  ")).toBe(
      "Great alert(1)video!",
    );
  });

  it("validates length and spam links", () => {
    expect(checkCommentModeration("a").ok).toBe(false);
    expect(checkCommentModeration("Love this short clip!").ok).toBe(true);
    expect(checkCommentModeration("Visit https://a.com and https://b.com now").ok).toBe(false);
  });
});

describe("Multilingual i18n completeness", () => {
  it("contains zero empty or undefined translation keys across all supported locales", () => {
    const enKeys = Object.keys(MESSAGES.en) as (keyof typeof MESSAGES.en)[];
    for (const locale of SUPPORTED_LOCALES) {
      for (const key of enKeys) {
        const value = MESSAGES[locale][key];
        expect(typeof value).toBe("string");
        expect(value.trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe("SosoNet AI language detection", () => {
  it("detects English, Kiswahili, French, Spanish, Portuguese, German, and Arabic", () => {
    expect(detectMessageLanguage("Nataka movie kali za action")).toBe("sw");
    expect(detectMessageLanguage("Je, kuna horror movie mpya?")).toBe("sw");
    expect(detectMessageLanguage("Recommend a great thriller movie for tonight")).toBe("en");
    expect(detectMessageLanguage("Bonjour, je veux un film de comédie")).toBe("fr");
    expect(detectMessageLanguage("Hola, quiero ver películas de terror")).toBe("es");
    expect(detectMessageLanguage("Olá, quero assistir filmes novos")).toBe("pt");
    expect(detectMessageLanguage("Hallo, ich möchte einen Film anschauen")).toBe("de");
    expect(detectMessageLanguage("أريد أفلام أكشن جديدة")).toBe("ar");
  });
});
