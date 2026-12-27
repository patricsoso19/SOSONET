import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ReelItem } from "@/lib/reels/types";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) =>
    React.createElement("a", { href, ...props }, children),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/features/auth/AuthContext", () => ({
  useAuth: () => ({ authenticated: false }),
}));
vi.mock("@/features/i18n/I18nContext", () => ({
  useI18n: () => ({
    t: new Proxy({}, { get: (_target, key) => String(key) }),
  }),
}));
vi.mock("@/components/reels/ReelCommentsDrawer", () => ({
  ReelCommentsDrawer: () => null,
}));

import { ReelsFeed } from "@/components/reels/ReelsFeed";

function makeReel(id: string, videoId: string, title: string): ReelItem {
  return {
    id,
    sourceType: "youtube_shorts",
    sourcePlatform: "youtube_shorts_api",
    videoUrl: null,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    creatorName: "Verified Creator",
    creatorHandle: null,
    creatorAvatarUrl: null,
    title,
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
    likeCount: 0,
    commentCount: 0,
    likedByUser: false,
    savedByUser: false,
  };
}

describe("Reels server-render regression", () => {
  it("server-renders multiple verified video records without throwing", () => {
    const reels = [
      makeReel("reel-one", "AAAAAAAAAAA", "First movie scene"),
      makeReel("reel-two", "BBBBBBBBBBB", "Second movie scene"),
      makeReel("reel-three", "CCCCCCCCCCC", "Third movie scene"),
    ];

    const html = renderToString(
      React.createElement(ReelsFeed, { initialGenre: "all", initialReels: reels }),
    );

    expect(html).toContain('data-testid="reels-feed"');
    expect(html).toContain("First movie scene");
    expect(html).toContain("Second movie scene");
    expect(html).toContain("data-reel-id=\\\"reel-three\\\"");
    expect(html).toContain("youtube-nocookie.com/embed/AAAAAAAAAAA");
    expect(html).toContain("youtube-nocookie.com/embed/BBBBBBBBBBB");
  });

  it("server-renders the genuine empty-feed state without throwing", () => {
    const html = renderToString(
      React.createElement(ReelsFeed, { initialGenre: "all", initialReels: [] }),
    );
    expect(html).toContain('data-testid="reels-empty-state"');
  });

  it("preserves the supplied initial-load failure for diagnostics instead of crashing the component", () => {
    const html = renderToString(
      React.createElement(ReelsFeed, {
        initialGenre: "all",
        initialReels: [],
        initialLoadError: "Published catalog storage is unavailable.",
      }),
    );
    expect(html).toContain("Published catalog storage is unavailable.");
  });
});
