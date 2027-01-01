import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
const mediaCard = read("src/components/media/MediaCard.tsx");
const carousel = read("src/components/media/MediaCarousel.tsx");
const cleanCardBranch = mediaCard.split("if (cleanPresentation) {")[1]?.split("\n  }\n\n  return (")[0] ?? "";
const movieRoute = read("src/app/movie/[id]/page.tsx");
const trailer = read("src/features/details/InlineTrailerSection.tsx");
const actions = read("src/features/details/TitleActions.tsx");

describe("universal movie presentation", () => {
  it("renders homepage and carousel cards with poster, title and release year only", () => {
    expect(mediaCard).toContain("buildImageUrl(media.posterPath");
    expect(cleanCardBranch).toContain("src={posterUrl}");
    expect(cleanCardBranch).toContain("{media.title}");
    expect(cleanCardBranch).toContain("formatYear(media.releaseDate)");
    for (const forbidden of [
      "RatingBadge",
      "LibraryActionButtons",
      "media.overview",
      "media.popularity",
      "channelTitle",
      "badgeText",
      "isComingSoon",
    ]) {
      expect(cleanCardBranch).not.toContain(forbidden);
    }
    expect(carousel).toContain("cleanPresentation={cleanCards}");
    expect(carousel).toContain("subtitle && !hideSubtitle");
  });

  it("routes YouTube-discovered movies through the standard TMDB-backed detail pipeline", () => {
    expect(read("src/app/page.tsx").match(/cleanCards/g)?.length).toBe(6);
    expect(read("src/app/page.tsx").match(/hideSubtitle/g)?.length).toBe(6);
    expect(movieRoute).toContain("normalizeNollywoodYouTubeMovie");
    expect(movieRoute).not.toContain("YouTubeNollywoodMovieDetail");
    expect(read("src/lib/nollywood/standard-detail.ts")).toContain("provider.searchByType(\"movie\", media.title");
    expect(read("src/lib/nollywood/standard-detail.ts")).toContain("provider.getMovieDetail(match.id");
    expect(movieRoute).not.toContain("YouTubeNollywoodMovieDetail");
    expect(movieRoute).not.toContain("Watch Now on YouTube");
    expect(movieRoute).not.toContain("video.channelTitle");
    expect(movieRoute).not.toContain("video.media.overview");
  });

  it("uses the same trailer, watch/download, cast and recommendation components", () => {
    expect(movieRoute).toContain("<InlineTrailerSection");
    expect(movieRoute).toContain("<TitleActions");
    expect(movieRoute).toContain("<CastGrid");
    expect(movieRoute).toContain("<MediaCarousel title={t.similarMoviesTitle}");
    expect(movieRoute).toContain("<MediaCarousel title={t.recommendedTitle}");
    expect(movieRoute).toContain("pickPrimaryOfficialTrailer(movie.videos");
  });

  it("shows an explicit unavailable state instead of an empty or broken trailer player", () => {
    expect(trailer).toContain("trailerUnavailableTitle");
    expect(trailer).not.toContain("trailerUnavailableDesc");
    expect(trailer).toContain("t.trailerUnavailableTitle");
    expect(trailer).toContain("{hasTrailer ? (");
    expect(actions).toContain("watchNowUrl: string | null");
    expect(actions).toContain("downloadUrl: string | null");
    expect(actions).toContain("isSafeMovieActionUrl");
  });


  it("applies clean cards and hidden subtitles to every homepage carousel", () => {
    const homepage = read("src/app/page.tsx");
    const carouselCalls = [...homepage.matchAll(/<MediaCarousel([\s\S]*?)\/>/g)];
    expect(carouselCalls).toHaveLength(6);
    for (const [, props] of carouselCalls) {
      expect(props).toContain("cleanCards");
      expect(props).toContain("hideSubtitle");
    }
  });

  it("normalizes YouTube-discovered movies before the shared detail layout and blocks YouTube action URLs", () => {
    expect(movieRoute).toContain("normalizeNollywoodYouTubeMovie(youtubeVideo, provider, tmdbLanguage)");
    expect(movieRoute).toContain("<InlineTrailerSection");
    expect(movieRoute).toContain("<TitleActions");
    expect(actions).toContain("isSafeMovieActionUrl");
    expect(read("src/lib/security.ts")).toContain("youtube-nocookie.com");
    expect(read("src/lib/security.ts")).toContain("googlevideo.com");
  });

  it("does not use a full YouTube movie as its trailer or as a direct download", () => {
    expect(read("src/lib/nollywood/standard-detail.ts")).toContain("videos: []");
    expect(read("src/lib/nollywood/standard-detail.ts")).toContain("watchProviders: null");
    expect(movieRoute).toContain("watchNowUrl={override?.watchNowUrl ?? movie.watchProviders?.link ?? null}");
    expect(movieRoute).toContain("downloadUrl={override?.downloadUrl ?? null}");
  });
});
