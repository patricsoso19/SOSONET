import type { Metadata } from "next";
import { EmptyState, SetupNotice } from "@/components/ui/States";
import { BrowseFilters } from "@/features/browse/BrowseFilters";
import { InfiniteCatalogGrid } from "@/features/browse/InfiniteCatalogGrid";
import { getCountryName, MIN_HOMEPAGE_MOVIE_DATE } from "@/lib/format";
import { getNollywoodCatalogSnapshot } from "@/lib/nollywood/youtube-discovery";
import { getServerI18n } from "@/lib/i18n/server";
import { getMediaProvider, type DiscoverFilters, type MediaType, type SortOption } from "@/lib/media-provider";
import { discoverQuerySchema } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function generateBrowseMetadata(type: MediaType): Promise<Metadata> {
  return type === "movie"
    ? { title: "Movies", description: "Discover trending and highly rated released movies, grouped by release year from newest to oldest." }
    : { title: "TV Shows", description: "Browse and filter popular TV series, K-Dramas, and top-rated shows." };
}

export async function BrowseCatalogPage({
  type,
  searchParams,
}: {
  type: MediaType;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const { t, tmdbLanguage } = await getServerI18n();
  const provider = getMediaProvider();
  const pick = (key: string) => {
    const val = searchParams[key];
    return Array.isArray(val) ? val[0] : val;
  };
  // The Nollywood archive has an independent YouTube/persisted catalogue and
  // must remain usable when TMDB credentials are missing or temporarily invalid.
  const isNollywoodArchive = type === "movie" && pick("originCountry") === "NG";
  const providerConfigured = provider.isConfigured();
  if (!providerConfigured && !isNollywoodArchive) {
    return (
      <div className="py-10">
        <SetupNotice />
      </div>
    );
  }

  const defaultSortBy: SortOption = "popularity.desc";

  const todayIso = new Date().toISOString().slice(0, 10);
  // Nollywood is a full historical catalogue, not a 2026-only homepage shelf.
  const parsed = discoverQuerySchema.safeParse({
    type,
    page: pick("page") ?? 1,
    genre: pick("genre") || undefined,
    year:
      pick("year") ||
      (!isNollywoodArchive && !pick("releaseDateGte") && !pick("releaseDateLte")
        ? new Date().getFullYear()
        : undefined),
    language: pick("language") || undefined,
    originCountry: pick("originCountry") || undefined,
    releaseDateGte: pick("releaseDateGte") || undefined,
    releaseDateLte: pick("releaseDateLte") || (isNollywoodArchive ? undefined : todayIso),
    voteCountGte: pick("voteCountGte") || undefined,
    minRating: pick("minRating") || undefined,
    sortBy: pick("sortBy") || defaultSortBy,
  });

  const filters: DiscoverFilters = parsed.success
    ? parsed.data
    : { type, page: 1, sortBy: defaultSortBy };
  const sortBy: SortOption = filters.sortBy ?? defaultSortBy;

  const discoverFilters = {
    ...filters,
    uiLanguage: tmdbLanguage,
    voteCountGte:
      sortBy === "vote_average.desc"
        ? (filters.voteCountGte ?? 50)
        : filters.voteCountGte,
  };
  const [genresResult, catalogResult] = await Promise.allSettled([
    providerConfigured ? provider.getGenres(type, tmdbLanguage) : Promise.resolve([]),
    providerConfigured ? (async () => {
      const requestedPage = filters.page ?? 1;
      const [firstPage, trendingPage] = await Promise.all([
        provider.discover({ ...discoverFilters, page: requestedPage }),
        provider.getTrending(type, "week", 1, tmdbLanguage).catch(() => null),
      ]);
      const secondPage =
        firstPage.totalPages > requestedPage
          ? await provider
              .discover({
                ...discoverFilters,
                page: requestedPage + 1,
              })
              .catch(() => null)
          : null;

      const year = String(filters.year ?? new Date().getFullYear());
      const trendingItems = (trendingPage?.results ?? []).filter((item) => {
        if (!item.releaseDate || item.releaseDate.slice(0, 4) !== year || item.releaseDate > todayIso) return false;
        if (filters.releaseDateGte && item.releaseDate < filters.releaseDateGte) return false;
        if (filters.releaseDateLte && item.releaseDate > filters.releaseDateLte) return false;
        if (filters.genre) {
          const requestedGenres = filters.genre.split("|").map(Number).filter(Number.isFinite);
          if (requestedGenres.length && !requestedGenres.some((id) => item.genreIds.includes(id))) return false;
        }
        if (filters.language && item.originalLanguage !== filters.language) return false;
        if (filters.originCountry && !item.originCountry?.includes(filters.originCountry)) return false;
        if (filters.minRating !== undefined && item.rating < filters.minRating) return false;
        if (filters.voteCountGte !== undefined && item.voteCount < filters.voteCountGte) return false;
        return true;
      });
      const merged = [
        ...firstPage.results,
        ...(secondPage?.results ?? []),
        ...trendingItems,
      ];
      const seen = new Set<string>();
      const results = merged.filter((item) => {
        const key = `${item.mediaType}-${item.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      return {
        ...firstPage,
        page: secondPage?.page ?? firstPage.page,
        results,
      };
    })() : Promise.resolve(null),
  ]);

  if (genresResult.status === "rejected") {
    console.error(`[browse] Failed to load ${type} genres (${tmdbLanguage}):`, genresResult.reason instanceof Error ? genresResult.reason.message : "unknown error");
  }
  const genres = genresResult.status === "fulfilled" ? genresResult.value : [];

  if (catalogResult.status === "rejected") {
    console.error(`[browse] Failed to load ${type} catalog (${tmdbLanguage}):`, catalogResult.reason instanceof Error ? catalogResult.reason.message : "unknown error");
  }
  let catalog =
    catalogResult.status === "fulfilled" && catalogResult.value
      ? catalogResult.value
      : { page: filters.page ?? 1, totalPages: 1, totalResults: 0, results: [] };

  // Load the independent Nollywood catalogue regardless of TMDB success.
  // This includes curated, persisted and freshly validated YouTube records.
  if (isNollywoodArchive && (filters.page ?? 1) === 1) {
    try {
      const nollywoodMovies = await getNollywoodCatalogSnapshot();
      const seen = new Set(catalog.results.map((item) => `${item.mediaType}-${item.id}`));
      const fallbackMovies = nollywoodMovies.filter(
        (item) => !seen.has(`${item.mediaType}-${item.id}`),
      );
      catalog = {
        ...catalog,
        results: [...fallbackMovies, ...catalog.results],
        totalResults: catalog.totalResults + fallbackMovies.length,
      };
    } catch (error) {
      console.error("[browse] Independent Nollywood catalogue load failed:", error);
    }
  }

  const isKDrama = type === "tv" && filters.originCountry === "KR";
  const isTvShowsFilter = type === "tv" && Boolean(filters.genre?.includes("|"));
  const is2026PlusMovies =
    type === "movie" &&
    Boolean(filters.releaseDateGte && filters.releaseDateGte >= MIN_HOMEPAGE_MOVIE_DATE);

  const activeGenreName =
    filters.genre && !filters.genre.includes("|")
      ? genres.find((g) => String(g.id) === filters.genre)?.name
      : undefined;

  let heading = type === "movie" ? t.exploreMoviesTitle : t.exploreTvTitle;
  let subtitle = type === "movie"
    ? "Trending and highly rated released movies, starting with 2026 and moving back year by year as you scroll."
    : t.exploreSubtitle;

  if (isNollywoodArchive) {
    heading = activeGenreName ? `Nollywood · ${activeGenreName}` : "Nollywood Movies";
    subtitle = "Explore Nigerian cinema across release years. Keep scrolling to discover more films.";
  } else if (isKDrama) {
    heading = activeGenreName ? `${t.kDramaBadge} · ${activeGenreName}` : t.homeTrendingKDramaTitle;
    subtitle = t.kDramaSubtitle;
  } else if (isTvShowsFilter) {
    heading = t.navTv;
    subtitle = t.tvShowsSubtitle;
  } else if (is2026PlusMovies) {
    heading = activeGenreName ? `${activeGenreName} · ${t.movies2026Title}` : t.movies2026Title;
    subtitle = t.movies2026Subtitle;
  } else if (activeGenreName) {
    heading = `${activeGenreName} · ${type === "movie" ? t.navMovies : t.navTv}`;
  } else if (filters.originCountry) {
    heading = `${getCountryName(filters.originCountry)} · ${type === "movie" ? t.navMovies : t.navTv}`;
  }

  const displayResults = isKDrama
    ? catalog.results.map((item) => ({ ...item, badgeLabel: item.badgeLabel ?? "K-Drama" }))
    : catalog.results;
  const continuePreviousYears =
    !isNollywoodArchive &&
    (type === "movie" || type === "tv") &&
    !pick("year") &&
    !pick("releaseDateGte") &&
    !pick("releaseDateLte");

  const baseFilterKey = JSON.stringify({
    type,
    tmdbLanguage,
    genre: filters.genre ?? "",
    year: filters.year ?? "",
    language: filters.language ?? "",
    originCountry: filters.originCountry ?? "",
    releaseDateGte: filters.releaseDateGte ?? "",
    releaseDateLte: filters.releaseDateLte ?? "",
    voteCountGte: filters.voteCountGte ?? "",
    minRating: filters.minRating ?? "",
    sortBy,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-text sm:text-3xl lg:text-4xl">
          {heading}
        </h1>
        <p className="mt-1 text-sm text-text-muted">{subtitle}</p>
      </div>

      <BrowseFilters
        mediaType={type}
        genres={genres}
        activeGenre={filters.genre}
        activeSort={sortBy}
        activeYear={filters.year}
        activeLanguage={filters.language}
        activeCountry={filters.originCountry}
        activeReleaseDateGte={filters.releaseDateGte}
        activeReleaseDateLte={filters.releaseDateLte}
        activeMinRating={filters.minRating}
      />

      {displayResults.length === 0 && !continuePreviousYears ? (
        <EmptyState
          title={t.noMatchingTitlesTitle}
          description={t.noMatchingTitlesDesc}
        />
      ) : (
        <InfiniteCatalogGrid
          key={baseFilterKey}
          initialItems={displayResults}
          initialPage={catalog.page}
          totalPages={catalog.totalPages}
          filters={{
            type,
            genre: filters.genre,
            year: filters.year,
            language: filters.language,
            originCountry: filters.originCountry,
            releaseDateGte: filters.releaseDateGte,
            releaseDateLte: filters.releaseDateLte,
            voteCountGte:
              sortBy === "vote_average.desc"
                ? (filters.voteCountGte ?? 50)
                : filters.voteCountGte,
            minRating: filters.minRating,
            sortBy,
            isKDrama,
            continuePreviousYears,
          }}
        />
      )}
    </div>
  );
}
