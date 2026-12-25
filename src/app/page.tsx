import { HeroBanner } from "@/components/media/HeroBanner";
import { MediaCarousel } from "@/components/media/MediaCarousel";
import { EmptyState, SetupNotice } from "@/components/ui/States";
import { getMediaProvider, MediaProviderError, type MediaSummary } from "@/lib/media-provider";

export const revalidate = 1800;

type HomeFeedsResult =
  | {
      ok: true;
      featured: MediaSummary | undefined;
      initialTrailerKey: string | null;
      trendingRest: MediaSummary[];
      nowPlaying: MediaSummary[];
      airingToday: MediaSummary[];
      topRatedMovies: MediaSummary[];
      topRatedTv: MediaSummary[];
      upcoming: MediaSummary[];
    }
  | { ok: false; message: string };

async function loadHomeFeeds(): Promise<HomeFeedsResult> {
  const provider = getMediaProvider();
  try {
    const [trendingDay, nowPlaying, airingToday, topRatedMovies, topRatedTv, upcoming] =
      await Promise.all([
        provider.getTrending("all", "day"),
        provider.getNowPlayingMovies(),
        provider.getAiringTodayTv(),
        provider.getTopRated("movie"),
        provider.getTopRated("tv"),
        provider.getUpcomingMovies(),
      ]);

    const featured =
      trendingDay.results.find((item) => item.backdropPath && item.overview) ??
      trendingDay.results[0];

    let initialTrailerKey: string | null = null;
    if (featured) {
      try {
        const videos = await provider.getVideos(featured.mediaType, featured.id);
        initialTrailerKey = videos[0]?.key ?? null;
      } catch {
        initialTrailerKey = null;
      }
    }

    return {
      ok: true,
      featured,
      initialTrailerKey,
      trendingRest: trendingDay.results.slice(1, 19),
      nowPlaying: nowPlaying.results,
      airingToday: airingToday.results,
      topRatedMovies: topRatedMovies.results,
      topRatedTv: topRatedTv.results,
      upcoming: upcoming.results,
    };
  } catch (error) {
    const message =
      error instanceof MediaProviderError
        ? error.message
        : "Unable to load live discovery feeds right now.";
    return { ok: false, message };
  }
}

export default async function HomePage() {
  const provider = getMediaProvider();

  if (!provider.isConfigured()) {
    return (
      <div className="py-10">
        <SetupNotice />
      </div>
    );
  }

  const feeds = await loadHomeFeeds();

  if (!feeds.ok) {
    return (
      <div className="py-10">
        <EmptyState title="Discovery feed unavailable" description={feeds.message} />
      </div>
    );
  }

  return (
    <div className="space-y-12">
      {feeds.featured ? (
        <HeroBanner media={feeds.featured} initialTrailerKey={feeds.initialTrailerKey} />
      ) : null}

      <MediaCarousel
        title="Trending Today"
        subtitle="What everyone is discovering right now"
        items={feeds.trendingRest}
        seeAllHref="/movies"
      />

      <MediaCarousel
        title="Now Playing in Theaters"
        subtitle="Recent theatrical releases"
        items={feeds.nowPlaying}
        seeAllHref="/movies?sortBy=primary_release_date.desc"
      />

      <MediaCarousel
        title="Airing Today on TV"
        subtitle="New episodes broadcasting today"
        items={feeds.airingToday}
        seeAllHref="/tv"
      />

      <MediaCarousel
        title="Top Rated Movies"
        subtitle="Critically acclaimed cinema of all time"
        items={feeds.topRatedMovies}
        seeAllHref="/movies?sortBy=vote_average.desc"
      />

      <MediaCarousel
        title="Top Rated TV Series"
        subtitle="Highest-rated shows worth binging"
        items={feeds.topRatedTv}
        seeAllHref="/tv?sortBy=vote_average.desc"
      />

      <MediaCarousel
        title="Coming Soon"
        subtitle="Upcoming theatrical premieres"
        items={feeds.upcoming}
        seeAllHref="/movies?sortBy=primary_release_date.desc"
      />
    </div>
  );
}
