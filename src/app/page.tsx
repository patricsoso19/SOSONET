import { HeroBanner, type HeroSlide } from "@/components/media/HeroBanner";
import { MediaCarousel } from "@/components/media/MediaCarousel";
import { EmptyState, SetupNotice } from "@/components/ui/States";
import { listPublishedManagedTitles } from "@/lib/catalog/store";
import { managedTitleToSummary } from "@/lib/catalog/types";
import { extractYouTubeKey, MIN_HOMEPAGE_MOVIE_DATE } from "@/lib/format";
import { getTrendingNollywoodVideos } from "@/lib/nollywood/youtube-discovery";
import { enrichNollywoodYouTubeSummary } from "@/lib/nollywood/standard-detail";
import {
  addDaysToIso,
  classifyHomepageSections,
  COMING_SOON_WINDOW_DAYS,
  computeCurationScore,
  diversifyByPrimaryGenre,
  getMediaKey,
  isAnimeItem,
  isEligibleManagedForHomepage,
  isTheatricalWithoutDigital,
  pickPrimaryOfficialTrailer,
  TV_SHOW_GENRE_PARAM,
  type HomepageSections,
} from "@/lib/homepage-catalog";
import { getServerI18n } from "@/lib/i18n/server";
import {
  getMediaProvider,
  type MediaSummary,
  type PaginatedResult,
} from "@/lib/media-provider";

export const dynamic = "force-dynamic";

const MAX_HERO_SLIDES = 15;
const MAX_THEATRICAL_AVAILABILITY_CHECKS = 10;

function unwrapResults(
  settled: PromiseSettledResult<PaginatedResult<MediaSummary>>,
): MediaSummary[] {
  return settled.status === "fulfilled" ? settled.value.results : [];
}

function getDateIso(offsetDays = 0): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

interface HomeFeedsSuccess {
  ok: true;
  heroSlides: HeroSlide[];
  sections: HomepageSections;
  trendingNollywoodMovies: MediaSummary[];
  todayIso: string;
  tomorrowIso: string;
  comingSoonMaxIso: string;
}

type HomeFeedsResult = HomeFeedsSuccess | { ok: false; message: string };

async function loadHomeFeeds(tmdbLanguage: string): Promise<HomeFeedsResult> {
  const provider = getMediaProvider();
  const todayIso = getDateIso(0);
  const tomorrowIso = getDateIso(1);
  const comingSoonMaxIso = addDaysToIso(todayIso, COMING_SOON_WINDOW_DAYS);

  const [
    managedTitlesRes,
    nowPlayingRes,
    upcomingNearMoviesP1,
    upcomingNearMoviesP2,
    upcomingNearTvP1,
    trendingMoviesRes,
    moviesTopRatedRes,
    moviesPopP1,
    moviesPopP2,
    trendingTvRes,
    seriesTopRatedRes,
    seriesPopP1,
    seriesPopP2,
    kDramaPopP1,
    kDramaPopP2,
    kDramaTopRatedRes,
    tvShowsPopP1,
    tvShowsPopP2,
    tvShowsTopRatedRes,
  ] = await Promise.allSettled([
    listPublishedManagedTitles(),
    provider.getNowPlayingMovies(1, undefined, tmdbLanguage),
    provider.discover({
      type: "movie",
      releaseDateGte: tomorrowIso,
      releaseDateLte: comingSoonMaxIso,
      sortBy: "popularity.desc",
      page: 1,
      uiLanguage: tmdbLanguage,
    }),
    provider.discover({
      type: "movie",
      releaseDateGte: tomorrowIso,
      releaseDateLte: comingSoonMaxIso,
      sortBy: "popularity.desc",
      page: 2,
      uiLanguage: tmdbLanguage,
    }),
    provider.discover({
      type: "tv",
      releaseDateGte: tomorrowIso,
      releaseDateLte: comingSoonMaxIso,
      sortBy: "popularity.desc",
      page: 1,
      uiLanguage: tmdbLanguage,
    }),
    provider.getTrending("movie", "week", 1, tmdbLanguage),
    provider.discover({
      type: "movie",
      releaseDateGte: MIN_HOMEPAGE_MOVIE_DATE,
      releaseDateLte: todayIso,
      sortBy: "vote_average.desc",
      voteCountGte: 30,
      page: 1,
      uiLanguage: tmdbLanguage,
    }),
    provider.discover({
      type: "movie",
      releaseDateGte: MIN_HOMEPAGE_MOVIE_DATE,
      releaseDateLte: todayIso,
      sortBy: "popularity.desc",
      page: 1,
      uiLanguage: tmdbLanguage,
    }),
    provider.discover({
      type: "movie",
      releaseDateGte: MIN_HOMEPAGE_MOVIE_DATE,
      releaseDateLte: todayIso,
      sortBy: "popularity.desc",
      page: 2,
      uiLanguage: tmdbLanguage,
    }),
    provider.getTrending("tv", "week", 1, tmdbLanguage),
    provider.discover({
      type: "tv",
      releaseDateGte: MIN_HOMEPAGE_MOVIE_DATE,
      releaseDateLte: todayIso,
      sortBy: "vote_average.desc",
      voteCountGte: 20,
      page: 1,
      uiLanguage: tmdbLanguage,
    }),
    provider.discover({
      type: "tv",
      releaseDateGte: MIN_HOMEPAGE_MOVIE_DATE,
      releaseDateLte: todayIso,
      sortBy: "popularity.desc",
      page: 1,
      uiLanguage: tmdbLanguage,
    }),
    provider.discover({
      type: "tv",
      releaseDateGte: MIN_HOMEPAGE_MOVIE_DATE,
      releaseDateLte: todayIso,
      sortBy: "popularity.desc",
      page: 2,
      uiLanguage: tmdbLanguage,
    }),
    provider.discover({
      type: "tv",
      originCountry: "KR",
      releaseDateGte: MIN_HOMEPAGE_MOVIE_DATE,
      releaseDateLte: todayIso,
      sortBy: "popularity.desc",
      page: 1,
      uiLanguage: tmdbLanguage,
    }),
    provider.discover({
      type: "tv",
      originCountry: "KR",
      releaseDateGte: MIN_HOMEPAGE_MOVIE_DATE,
      releaseDateLte: todayIso,
      sortBy: "popularity.desc",
      page: 2,
      uiLanguage: tmdbLanguage,
    }),
    provider.discover({
      type: "tv",
      originCountry: "KR",
      releaseDateGte: MIN_HOMEPAGE_MOVIE_DATE,
      releaseDateLte: todayIso,
      sortBy: "vote_average.desc",
      voteCountGte: 10,
      page: 1,
      uiLanguage: tmdbLanguage,
    }),
    provider.discover({
      type: "tv",
      genre: TV_SHOW_GENRE_PARAM,
      releaseDateGte: MIN_HOMEPAGE_MOVIE_DATE,
      releaseDateLte: todayIso,
      sortBy: "popularity.desc",
      page: 1,
      uiLanguage: tmdbLanguage,
    }),
    provider.discover({
      type: "tv",
      genre: TV_SHOW_GENRE_PARAM,
      releaseDateGte: MIN_HOMEPAGE_MOVIE_DATE,
      releaseDateLte: todayIso,
      sortBy: "popularity.desc",
      page: 2,
      uiLanguage: tmdbLanguage,
    }),
    provider.discover({
      type: "tv",
      genre: TV_SHOW_GENRE_PARAM,
      releaseDateGte: MIN_HOMEPAGE_MOVIE_DATE,
      releaseDateLte: todayIso,
      sortBy: "vote_average.desc",
      voteCountGte: 5,
      page: 1,
      uiLanguage: tmdbLanguage,
    }),
  ]);

  // Verify theatrical-only status for top now-playing 2026+ non-anime movies using TMDB /release_dates
  const nowPlayingCandidates = unwrapResults(nowPlayingRes)
    .filter(
      (item) =>
        item.releaseDate &&
        item.releaseDate >= MIN_HOMEPAGE_MOVIE_DATE &&
        item.releaseDate <= todayIso &&
        !isAnimeItem(item),
    )
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, MAX_THEATRICAL_AVAILABILITY_CHECKS);

  const theatricalOnlyMovies: MediaSummary[] = [];
  if (provider.getMovieReleaseAvailability && nowPlayingCandidates.length > 0) {
    const checks = await Promise.allSettled(
      nowPlayingCandidates.map(async (movie) => {
        const availability = await provider.getMovieReleaseAvailability!(
          movie.id,
          undefined,
          todayIso,
        );
        return { movie, availability };
      }),
    );

    for (const check of checks) {
      if (check.status === "fulfilled" && isTheatricalWithoutDigital(check.value.availability)) {
        theatricalOnlyMovies.push(check.value.movie);
      }
    }
  }

  const trendingMovieItems = unwrapResults(trendingMoviesRes);
  const [nollywoodMoviesRes, nollywoodMoviesP2Res] = await Promise.allSettled([
    provider.discover({
      type: "movie",
      originCountry: "NG",
      releaseDateGte: MIN_HOMEPAGE_MOVIE_DATE,
      releaseDateLte: todayIso,
      sortBy: "popularity.desc",
      page: 1,
      uiLanguage: tmdbLanguage,
    }),
    provider.discover({
      type: "movie",
      originCountry: "NG",
      releaseDateGte: MIN_HOMEPAGE_MOVIE_DATE,
      releaseDateLte: todayIso,
      sortBy: "popularity.desc",
      page: 2,
      uiLanguage: tmdbLanguage,
    }),
  ]);
  const tmdbNollywoodFallback = [
    ...unwrapResults(nollywoodMoviesRes),
    ...unwrapResults(nollywoodMoviesP2Res),
  ].filter(
    (item, index, all) =>
      item.mediaType === "movie" &&
      Boolean(item.releaseDate && item.releaseDate <= todayIso) &&
      item.originCountry?.some((country) => country.toUpperCase() === "NG") &&
      all.findIndex((candidate) => candidate.id === item.id) === index,
  );
  const youtubeNollywoodSources = await getTrendingNollywoodVideos(20);
  const youtubeNollywoodMovies = await Promise.all(
    youtubeNollywoodSources.map((media) =>
      enrichNollywoodYouTubeSummary(media, provider, tmdbLanguage),
    ),
  );
  const trendingNollywoodMovies =
    youtubeNollywoodMovies.length > 0
      ? youtubeNollywoodMovies
      : [...tmdbNollywoodFallback]
          .sort((a, b) => {
            if (a.rating !== b.rating) return b.rating - a.rating;
            if (a.voteCount !== b.voteCount) return b.voteCount - a.voteCount;
            return b.popularity - a.popularity;
          })
          .slice(0, 20);
  const trendingTvItems = unwrapResults(trendingTvRes);
  const trendingKeys = new Set<string>([
    ...trendingMovieItems.map(getMediaKey),
    ...trendingTvItems.map(getMediaKey),
  ]);

  const eligibleManaged = (
    managedTitlesRes.status === "fulfilled" ? managedTitlesRes.value : []
  ).filter(isEligibleManagedForHomepage);

  const managedComingSoon = eligibleManaged
    .filter((entry) => entry.availabilityStatus === "coming_soon")
    .map(managedTitleToSummary);

  const managedMovies = eligibleManaged
    .filter((entry) => entry.availabilityStatus !== "coming_soon" && entry.mediaType === "movie")
    .map(managedTitleToSummary);

  const managedSeries = eligibleManaged
    .filter(
      (entry) =>
        entry.availabilityStatus !== "coming_soon" &&
        entry.mediaType === "tv" &&
        entry.category !== "k-drama",
    )
    .map(managedTitleToSummary);

  const managedKDrama = eligibleManaged
    .filter(
      (entry) =>
        entry.availabilityStatus !== "coming_soon" && entry.category === "k-drama",
    )
    .map(managedTitleToSummary);

  const sections = classifyHomepageSections({
    todayIso,
    windowDays: COMING_SOON_WINDOW_DAYS,
    managedComingSoon,
    theatricalOnlyMovies,
    trendingKeys,
    upcomingCandidates: [
      ...unwrapResults(upcomingNearMoviesP1),
      ...unwrapResults(upcomingNearMoviesP2),
      ...unwrapResults(upcomingNearTvP1),
    ],
    movieCandidates: [
      ...managedMovies,
      ...unwrapResults(moviesTopRatedRes),
      ...trendingMovieItems,
      ...unwrapResults(moviesPopP1),
      ...unwrapResults(moviesPopP2),
    ],
    tvSeriesCandidates: [
      ...managedSeries,
      ...unwrapResults(seriesTopRatedRes),
      ...trendingTvItems,
      ...unwrapResults(seriesPopP1),
      ...unwrapResults(seriesPopP2),
    ],
    kDramaCandidates: [
      ...managedKDrama,
      ...unwrapResults(kDramaTopRatedRes),
      ...unwrapResults(kDramaPopP1),
      ...unwrapResults(kDramaPopP2),
    ],
    tvShowCandidates: [
      ...unwrapResults(tvShowsTopRatedRes),
      ...unwrapResults(tvShowsPopP1),
      ...unwrapResults(tvShowsPopP2),
    ],
    limitPerSection: 20,
    comingSoonLimit: 16,
  });

  const totalCount =
    sections.comingSoon.length +
    sections.trendingMovies.length +
    sections.trendingSeries.length +
    sections.trendingKDrama.length +
    trendingNollywoodMovies.length +
    sections.trendingTvShows.length;

  if (totalCount === 0) {
    return {
      ok: false,
      message: "Unable to load live discovery feeds right now. Please try again shortly.",
    };
  }

  // Build up to 15 curated, unique, high-artwork hero slides (strictly 2026+, zero anime)
  const featuredManagedSlides: HeroSlide[] = eligibleManaged
    .filter((entry) => entry.featured && entry.backdropUrl)
    .map((entry) => ({
      media: {
        ...managedTitleToSummary(entry),
        isComingSoon: entry.availabilityStatus === "coming_soon",
      },
      trailerKey: extractYouTubeKey(entry.trailerUrl),
      trailerUrl: entry.trailerUrl,
    }))
    .filter((slide) => !isAnimeItem(slide.media));

  const hasHeroArtwork = (item: MediaSummary) =>
    Boolean(
      item.backdropPath &&
        item.posterPath &&
        item.overview &&
        item.overview.trim().length > 0 &&
        !isAnimeItem(item),
    );

  // Score and diversify across movies (priority), series, K-drama, and near-term Coming Soon
  const heroCandidates = diversifyByPrimaryGenre(
    [
      ...sections.trendingMovies.filter(hasHeroArtwork).slice(0, 7),
      ...sections.comingSoon.filter(hasHeroArtwork).slice(0, 3),
      ...sections.trendingSeries.filter(hasHeroArtwork).slice(0, 3),
      ...sections.trendingKDrama.filter(hasHeroArtwork).slice(0, 2),
      ...sections.trendingTvShows.filter(hasHeroArtwork).slice(0, 1),
      ...sections.trendingMovies.filter(hasHeroArtwork).slice(7),
      ...sections.trendingSeries.filter(hasHeroArtwork).slice(3),
    ].sort(
      (a, b) =>
        computeCurationScore(b, { isTrending: trendingKeys.has(getMediaKey(b)) }) -
        computeCurationScore(a, { isTrending: trendingKeys.has(getMediaKey(a)) }),
    ),
  );

  const seenHero = new Set<string>();
  const combinedSlides: HeroSlide[] = [];

  for (const slide of featuredManagedSlides) {
    if (combinedSlides.length >= MAX_HERO_SLIDES) break;
    const key = getMediaKey(slide.media);
    if (seenHero.has(key)) continue;
    seenHero.add(key);
    combinedSlides.push(slide);
  }

  for (const item of heroCandidates) {
    if (combinedSlides.length >= MAX_HERO_SLIDES) break;
    const key = getMediaKey(item);
    if (seenHero.has(key)) continue;
    seenHero.add(key);
    combinedSlides.push({ media: item });
  }

  // Prefetch single official trailer key per hero slide in parallel
  const trailerLookups = await Promise.allSettled(
    combinedSlides.map(async (slide) => {
      if (slide.trailerKey || slide.trailerUrl || slide.media.href?.includes("/custom-")) {
        return slide.trailerKey ?? null;
      }
      const videos = await provider.getVideos(slide.media.mediaType, slide.media.id);
      return pickPrimaryOfficialTrailer(videos).youtubeKey;
    }),
  );

  const heroSlides: HeroSlide[] = combinedSlides.map((slide, idx) => {
    const lookup = trailerLookups[idx];
    return {
      ...slide,
      trailerKey:
        lookup?.status === "fulfilled"
          ? (lookup.value ?? slide.trailerKey ?? null)
          : (slide.trailerKey ?? null),
    };
  });

  return {
    ok: true,
    heroSlides,
    sections,
    trendingNollywoodMovies,

    todayIso,
    tomorrowIso,
    comingSoonMaxIso,
  };
}

export default async function HomePage() {
  const { t, tmdbLanguage } = await getServerI18n();
  const provider = getMediaProvider();

  if (!provider.isConfigured()) {
    return (
      <div className="py-10">
        <SetupNotice />
      </div>
    );
  }

  const feeds = await loadHomeFeeds(tmdbLanguage);

  if (!feeds.ok) {
    return (
      <div className="py-10">
        <EmptyState title={t.homeUnavailableTitle} description={t.homeUnavailableDesc} />
      </div>
    );
  }

  return (
    <div className="space-y-9 sm:space-y-12 2xl:space-y-14">
      {feeds.heroSlides.length > 0 ? <HeroBanner slides={feeds.heroSlides} /> : null}

      <MediaCarousel
        cleanCards
        hideSubtitle
        indexLabel="01"
        title={t.homeComingSoonTitle}
        subtitle={t.homeComingSoonSubtitle}
        items={feeds.sections.comingSoon}
        seeAllHref={`/movies?releaseDateGte=${feeds.tomorrowIso}&releaseDateLte=${feeds.comingSoonMaxIso}&sortBy=popularity.desc`}
      />

      <MediaCarousel
        cleanCards
        hideSubtitle
        indexLabel="02"
        title={t.homeTrendingMoviesTitle}
        subtitle={t.homeTrendingMoviesSubtitle}
        items={feeds.sections.trendingMovies}
        seeAllHref={`/movies?releaseDateGte=${MIN_HOMEPAGE_MOVIE_DATE}&releaseDateLte=${feeds.todayIso}&sortBy=popularity.desc`}
      />

      <MediaCarousel
        cleanCards
        hideSubtitle
        indexLabel="03"
        title={t.homeTrendingSeriesTitle}
        subtitle={t.homeTrendingSeriesSubtitle}
        items={feeds.sections.trendingSeries}
        seeAllHref={`/tv?releaseDateGte=${MIN_HOMEPAGE_MOVIE_DATE}&releaseDateLte=${feeds.todayIso}&sortBy=popularity.desc`}
      />

      <MediaCarousel
        cleanCards
        hideSubtitle
        indexLabel="04"
        title={t.homeTrendingKDramaTitle}
        subtitle={t.homeTrendingKDramaSubtitle}
        items={feeds.sections.trendingKDrama}
        seeAllHref={`/tv?originCountry=KR&releaseDateGte=${MIN_HOMEPAGE_MOVIE_DATE}&releaseDateLte=${feeds.todayIso}&sortBy=popularity.desc`}
      />

      {feeds.trendingNollywoodMovies.length > 0 ? (
        <MediaCarousel
        cleanCards
        hideSubtitle
          indexLabel="05"
          title="Trending Nollywood"
          subtitle="Verified 2026 Nigerian film premieres · ranked by real YouTube views and engagement"
          items={feeds.trendingNollywoodMovies}
          seeAllHref={`/movies?originCountry=NG&releaseDateGte=${MIN_HOMEPAGE_MOVIE_DATE}&releaseDateLte=${feeds.todayIso}&sortBy=popularity.desc`}
        />
      ) : (
        <section className="space-y-2" aria-live="polite">
          <div className="flex items-center gap-2.5">
            <span className="shrink-0 rounded-md bg-accent/15 px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-wider text-accent">05</span>
            <h2 className="font-display text-lg font-bold uppercase tracking-tight text-text sm:text-xl">Trending Nollywood</h2>
          </div>
          <p className="text-sm text-text-muted">Verified 2026 Nollywood movies are temporarily unavailable. The feed will return when the movie sources recover.</p>
        </section>
      )}

      <MediaCarousel
        cleanCards
        hideSubtitle
        indexLabel="06"
        title={t.homeTrendingTvShowsTitle}
        subtitle={t.homeTrendingTvShowsSubtitle}
        items={feeds.sections.trendingTvShows}
        seeAllHref={`/tv?genre=${encodeURIComponent(TV_SHOW_GENRE_PARAM)}&releaseDateGte=${MIN_HOMEPAGE_MOVIE_DATE}&releaseDateLte=${feeds.todayIso}&sortBy=popularity.desc`}
      />
    </div>
  );
}
