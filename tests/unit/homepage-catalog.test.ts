import { describe, expect, it } from "vitest";
import {
  classifyHomepageSections,
  computeCurationScore,
  isAnimeItem,
  isGeneralTvSeriesItem,
  isKDramaItem,
  isTheatricalWithoutDigital,
  isTvShowItem,
  pickPrimaryOfficialTrailer,
} from "@/lib/homepage-catalog";
import type { MediaSummary, VideoItem } from "@/lib/media-provider/types";

function makeMedia(overrides: Partial<MediaSummary>): MediaSummary {
  return {
    id: 1,
    mediaType: "movie",
    title: "Sample Title",
    originalTitle: "Sample Title",
    overview:
      "A compelling cinematic story with verified metadata and strong audience interest.",
    posterPath: "/poster.jpg",
    backdropPath: "/backdrop.jpg",
    releaseDate: "2026-05-01",
    rating: 7.5,
    voteCount: 100,
    popularity: 50,
    originalLanguage: "en",
    originCountry: ["US"],
    genreIds: [28],
    adult: false,
    ...overrides,
  };
}

describe("anime exclusion vs mainstream animation", () => {
  it("excludes Japanese anime movies and series while keeping mainstream Western animation", () => {
    const jpAnimeMovie = makeMedia({
      id: 1,
      mediaType: "movie",
      originalLanguage: "ja",
      originCountry: ["JP"],
      genreIds: [16, 14],
      title: "Japanese Anime Film",
    });
    const jpAnimeSeries = makeMedia({
      id: 2,
      mediaType: "tv",
      originalLanguage: "ja",
      originCountry: ["JP"],
      genreIds: [16, 10759],
      title: "Japanese Anime Series",
    });
    const westernAnimation = makeMedia({
      id: 3,
      mediaType: "movie",
      originalLanguage: "en",
      originCountry: ["US"],
      genreIds: [16, 10751, 35],
      title: "Mainstream Animated Feature",
    });
    const liveActionJp = makeMedia({
      id: 4,
      mediaType: "movie",
      originalLanguage: "ja",
      originCountry: ["JP"],
      genreIds: [18, 53],
      title: "Japanese Live-Action Drama",
    });

    expect(isAnimeItem(jpAnimeMovie)).toBe(true);
    expect(isAnimeItem(jpAnimeSeries)).toBe(true);
    expect(isAnimeItem(westernAnimation)).toBe(false);
    expect(isAnimeItem(liveActionJp)).toBe(false);

    const sections = classifyHomepageSections({
      todayIso: "2026-12-25",
      movieCandidates: [jpAnimeMovie, westernAnimation, liveActionJp],
      upcomingCandidates: [],
      tvSeriesCandidates: [jpAnimeSeries],
      kDramaCandidates: [],
      tvShowCandidates: [],
    });

    expect(sections.trendingMovies.map((i) => i.id)).toContain(3);
    expect(sections.trendingMovies.map((i) => i.id)).toContain(4);
    expect(sections.trendingMovies.map((i) => i.id)).not.toContain(1);
    expect(sections.trendingSeries).toHaveLength(0);
  });
});

describe("Coming Soon 60-day window & theatrical-only detection", () => {
  const todayIso = "2026-12-25";

  it("includes near-term releases & theatrical-only movies, excludes distant future unless exceptionally anticipated", () => {
    const nearTerm = makeMedia({
      id: 10,
      releaseDate: "2027-01-20", // 26 days out
      popularity: 60,
      title: "Near-Term Premiere",
    });
    const distantOrdinary = makeMedia({
      id: 11,
      releaseDate: "2027-03-20", // 85 days out
      popularity: 40,
      title: "Distant Ordinary Release",
    });
    const distantBlockbuster = makeMedia({
      id: 12,
      releaseDate: "2027-03-25",
      popularity: 260,
      title: "Exceptionally Anticipated Tentpole",
    });
    const theatricalOnly = makeMedia({
      id: 13,
      releaseDate: "2026-12-10",
      title: "In Cinemas Only",
    });

    expect(
      isTheatricalWithoutDigital({
        hasTheatricalRelease: true,
        hasDigitalRelease: false,
        hasPhysicalRelease: false,
        earliestTheatricalDate: "2026-12-10",
        earliestDigitalDate: null,
      }),
    ).toBe(true);
    expect(
      isTheatricalWithoutDigital({
        hasTheatricalRelease: true,
        hasDigitalRelease: true,
        hasPhysicalRelease: false,
        earliestTheatricalDate: "2026-12-10",
        earliestDigitalDate: "2026-12-24",
      }),
    ).toBe(false);

    const sections = classifyHomepageSections({
      todayIso,
      windowDays: 60,
      theatricalOnlyMovies: [theatricalOnly],
      upcomingCandidates: [nearTerm, distantOrdinary, distantBlockbuster],
      movieCandidates: [theatricalOnly],
      tvSeriesCandidates: [],
      kDramaCandidates: [],
      tvShowCandidates: [],
    });

    const ids = sections.comingSoon.map((i) => i.id);
    expect(ids).toContain(10);
    expect(ids).toContain(12);
    expect(ids).toContain(13);
    expect(ids).not.toContain(11);
    // Theatrical-only movie stays in Coming Soon and does not duplicate into Trending Movies
    expect(sections.trendingMovies.map((i) => i.id)).not.toContain(13);
  });
});

describe("homepage strict 5-section classification & curation ranking", () => {
  const todayIso = "2026-12-25";

  it("strictly enforces 2026+ release year and excludes items missing posters", () => {
    const sections = classifyHomepageSections({
      todayIso,
      upcomingCandidates: [makeMedia({ id: 10, releaseDate: "2027-01-15", title: "Future Movie" })],
      movieCandidates: [
        makeMedia({ id: 1, releaseDate: "2025-12-31", title: "Old 2025 Movie" }),
        makeMedia({ id: 2, releaseDate: "2026-06-15", title: "Valid 2026 Movie", rating: 8.2 }),
        makeMedia({ id: 3, releaseDate: "2026-06-15", posterPath: null, title: "No Poster Movie" }),
      ],
      tvSeriesCandidates: [
        makeMedia({ id: 20, mediaType: "tv", genreIds: [18], releaseDate: "2024-01-01", title: "Old Series" }),
        makeMedia({ id: 21, mediaType: "tv", genreIds: [18], releaseDate: "2026-02-01", title: "Valid 2026 Series" }),
      ],
      kDramaCandidates: [
        makeMedia({ id: 30, mediaType: "tv", originalLanguage: "ko", originCountry: ["KR"], genreIds: [18], releaseDate: "2023-05-01", title: "Old K-Drama" }),
        makeMedia({ id: 31, mediaType: "tv", originalLanguage: "ko", originCountry: ["KR"], genreIds: [18], releaseDate: "2026-03-10", title: "2026 K-Drama" }),
      ],
      tvShowCandidates: [
        makeMedia({ id: 40, mediaType: "tv", genreIds: [10764], releaseDate: "2025-07-01", title: "Old Reality Show" }),
        makeMedia({ id: 41, mediaType: "tv", genreIds: [10764], releaseDate: "2026-04-01", title: "2026 Reality Show" }),
      ],
    });

    expect(sections.comingSoon.map((i) => i.id)).toEqual([10]);
    expect(sections.trendingMovies.map((i) => i.id)).toEqual([2]);
    expect(sections.trendingSeries.map((i) => i.id)).toEqual([21]);
    expect(sections.trendingKDrama.map((i) => i.id)).toEqual([31]);
    expect(sections.trendingTvShows.map((i) => i.id)).toEqual([41]);
  });

  it("isolates K-Drama, TV Shows, Series, and Movies with zero cross-contamination", () => {
    const kDrama = makeMedia({
      id: 100,
      mediaType: "tv",
      originalLanguage: "ko",
      originCountry: ["KR"],
      genreIds: [18, 10764],
      title: "Korean Variety Drama",
    });
    const realityShow = makeMedia({ id: 101, mediaType: "tv", genreIds: [10764], title: "Top Reality Show" });
    const scriptedSeries = makeMedia({ id: 102, mediaType: "tv", genreIds: [18, 80], title: "Crime Drama Series" });
    const ambiguousTv = makeMedia({ id: 103, mediaType: "tv", genreIds: [], title: "Unclassified TV" });
    const movie = makeMedia({ id: 104, mediaType: "movie", genreIds: [28], title: "Action Movie" });

    expect(isKDramaItem(kDrama)).toBe(true);
    expect(isTvShowItem(kDrama)).toBe(false);
    expect(isGeneralTvSeriesItem(kDrama)).toBe(false);
    expect(isTvShowItem(realityShow)).toBe(true);
    expect(isGeneralTvSeriesItem(scriptedSeries)).toBe(true);
    expect(isGeneralTvSeriesItem(ambiguousTv)).toBe(false);

    const sections = classifyHomepageSections({
      todayIso,
      upcomingCandidates: [],
      movieCandidates: [movie, scriptedSeries],
      tvSeriesCandidates: [kDrama, realityShow, scriptedSeries, ambiguousTv, movie],
      kDramaCandidates: [kDrama],
      tvShowCandidates: [realityShow, kDrama],
    });

    expect(sections.trendingMovies.map((i) => i.id)).toEqual([104]);
    expect(sections.trendingKDrama.map((i) => i.id)).toEqual([100]);
    expect(sections.trendingTvShows.map((i) => i.id)).toEqual([101]);
    expect(sections.trendingSeries.map((i) => i.id)).toEqual([102]);
  });

  it("balances rating, vote confidence, popularity, and artwork quality in curation scoring", () => {
    const lowVoteOutlier = makeMedia({
      id: 1,
      rating: 9.5,
      voteCount: 2,
      popularity: 3,
      backdropPath: null,
      overview: "",
    });
    const strongCinematicHit = makeMedia({
      id: 2,
      rating: 8.1,
      voteCount: 2400,
      popularity: 180,
      backdropPath: "/epic.jpg",
    });

    expect(computeCurationScore(strongCinematicHit, { isTrending: true })).toBeGreaterThan(
      computeCurationScore(lowVoteOutlier),
    );
  });
});

describe("single official trailer selector", () => {
  const sampleVideos: VideoItem[] = [
    {
      id: "1",
      key: "abcdefghijk",
      name: "Teaser Clip",
      site: "YouTube",
      type: "Teaser",
      official: true,
      publishedAt: "2026-04-01T00:00:00Z",
    },
    {
      id: "2",
      key: "12345678901",
      name: "Official Trailer Reaction & Review",
      site: "YouTube",
      type: "Trailer",
      official: true,
      publishedAt: "2026-04-05T00:00:00Z",
    },
    {
      id: "3",
      key: "vKQi3bBA1y8",
      name: "Official Theatrical Trailer",
      site: "YouTube",
      type: "Trailer",
      official: true,
      publishedAt: "2026-03-01T00:00:00Z",
    },
    {
      id: "4",
      key: "zzzzzzzzzzz",
      name: "Fan Made Trailer",
      site: "YouTube",
      type: "Trailer",
      official: false,
      publishedAt: "2026-04-06T00:00:00Z",
    },
  ];

  it("prefers official theatrical trailers and rejects reactions, reviews, and fan-made trailers", () => {
    const picked = pickPrimaryOfficialTrailer(sampleVideos);
    expect(picked.youtubeKey).toBe("vKQi3bBA1y8");
    expect(picked.source).toBe("tmdb_official");
  });

  it("returns null rather than falling back to teasers, reviews, or fan trailers", () => {
    const picked = pickPrimaryOfficialTrailer([sampleVideos[0]!, sampleVideos[1]!, sampleVideos[3]!]);
    expect(picked.youtubeKey).toBeNull();
    expect(picked.directVideoUrl).toBeNull();
    expect(picked.source).toBe("none");
  });

  it("preserves verified manual override trailer URLs", () => {
    const picked = pickPrimaryOfficialTrailer(sampleVideos, "https://youtu.be/dQw4w9WgXcQ");
    expect(picked.youtubeKey).toBe("dQw4w9WgXcQ");
    expect(picked.source).toBe("manual_override");
  });
});


describe("official trailer selection safety", () => {
  it("rejects full-length movie uploads even if an upstream provider labels them as trailers", () => {
    const fullMovie: VideoItem = {
      id: "full-movie",
      key: "abcdefghijk",
      name: "The Full Movie (Full Movie)",
      site: "YouTube",
      type: "Trailer",
      official: true,
      publishedAt: "2026-06-01T00:00:00Z",
    };
    const realTrailer: VideoItem = {
      ...fullMovie,
      id: "official-trailer",
      key: "lmnopqrstuv",
      name: "Official Trailer",
    };

    expect(pickPrimaryOfficialTrailer([fullMovie]).youtubeKey).toBeNull();
    expect(pickPrimaryOfficialTrailer([realTrailer]).youtubeKey).toBe("lmnopqrstuv");
  });
});
