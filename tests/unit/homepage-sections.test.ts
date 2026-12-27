import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const homepageSource = readFileSync(
  resolve(process.cwd(), "src/app/page.tsx"),
  "utf8",
);

describe("homepage section architecture", () => {
  it("permanently removes the old Hollywood and Animation homepage shelf", () => {
    expect(homepageSource).not.toContain("Hollywood & Animation");
    expect(homepageSource).not.toContain("rankHollywoodAnimationSpotlight");
    expect(homepageSource).not.toContain("hollywoodSpotlight");
  });

  it("keeps existing shelves and places Trending Nollywood immediately before Trending TV Shows", () => {
    const requiredSections = [
      "title={t.homeComingSoonTitle}",
      "title={t.homeTrendingMoviesTitle}",
      "title={t.homeTrendingSeriesTitle}",
      "title={t.homeTrendingKDramaTitle}",
      'title="Trending Nollywood"',
      "title={t.homeTrendingTvShowsTitle}",
    ];
    const positions = requiredSections.map((section) => homepageSource.indexOf(section));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it("connects the Nollywood shelf to the live YouTube source and 2026-only TMDB fallback", () => {
    expect(homepageSource).toContain("getTrendingNollywoodVideos(20)");
    expect(homepageSource).toContain("releaseDateGte: MIN_HOMEPAGE_MOVIE_DATE");
    expect(homepageSource).toContain("originCountry: \"NG\"");
    expect(homepageSource).toContain("youtubeNollywoodMovies.length > 0");
  });
});
