import type { Metadata } from "next";
import { EmptyState, SetupNotice } from "@/components/ui/States";
import { BrowseFilters } from "@/features/browse/BrowseFilters";
import { InfiniteCatalogGrid } from "@/features/browse/InfiniteCatalogGrid";
import { getCountryName, MIN_HOMEPAGE_MOVIE_DATE } from "@/lib/format";
import { getMediaProvider, type MediaType } from "@/lib/media-provider";
import { discoverQuerySchema } from "@/lib/security";

export const revalidate = 3600;

export async function generateBrowseMetadata(type: MediaType): Promise<Metadata> {
  return type === "movie"
    ? { title: "Movies", description: "Browse and filter 2026+ releases, action, sci-fi, and top-rated movies." }
    : { title: "TV Shows", description: "Browse and filter popular TV series, K-Dramas, and top-rated shows." };
}

export async function BrowseCatalogPage({
  type,
  searchParams,
}: {
  type: MediaType;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const provider = getMediaProvider();
  if (!provider.isConfigured()) {
    return (
      <div className="py-10">
        <SetupNotice />
      </div>
    );
  }

  const pick = (key: string) => {
    const val = searchParams[key];
    return Array.isArray(val) ? val[0] : val;
  };

  const parsed = discoverQuerySchema.safeParse({
    type,
    page: pick("page") ?? 1,
    genre: pick("genre") || undefined,
    year: pick("year") || undefined,
    language: pick("language") || undefined,
    originCountry: pick("originCountry") || undefined,
    releaseDateGte: pick("releaseDateGte") || undefined,
    releaseDateLte: pick("releaseDateLte") || undefined,
    voteCountGte: pick("voteCountGte") || undefined,
    minRating: pick("minRating") || undefined,
    sortBy: pick("sortBy") || "popularity.desc",
  });

  const filters = parsed.success
    ? parsed.data
    : { type, page: 1, sortBy: "popularity.desc" as const };

  const [genres, catalog] = await Promise.all([
    provider.getGenres(type),
    provider.discover({
      ...filters,
      voteCountGte:
        filters.sortBy === "vote_average.desc" && filters.releaseDateGte
          ? (filters.voteCountGte ?? 50)
          : filters.voteCountGte,
    }),
  ]);

  const isKDrama = type === "tv" && filters.originCountry === "KR";
  const isTvShowsFilter = type === "tv" && Boolean(filters.genre?.includes("|"));
  const is2026PlusMovies =
    type === "movie" &&
    Boolean(filters.releaseDateGte && filters.releaseDateGte >= MIN_HOMEPAGE_MOVIE_DATE);

  const activeGenreName = filters.genre && !filters.genre.includes("|")
    ? genres.find((g) => String(g.id) === filters.genre)?.name
    : undefined;

  let heading = type === "movie" ? "Explore Movies" : "Explore TV Shows";
  let subtitle =
    "Filter by genre, country, release year, language, and rating — every view is shareable by URL.";

  if (isKDrama) {
    heading = activeGenreName ? `K-Drama · ${activeGenreName}` : "Trending K-Drama";
    subtitle = "Popular Korean dramas, romances, thrillers, and trending series from South Korea.";
  } else if (isTvShowsFilter) {
    heading = "TV Shows";
    subtitle = "Reality, talk, news, variety, and non-scripted television shows.";
  } else if (is2026PlusMovies) {
    heading = activeGenreName ? `2026+ ${activeGenreName} Movies` : "2026+ Movies";
    subtitle = "Discover films released from 2026 onwards, sorted and filtered to your taste.";
  } else if (activeGenreName) {
    heading = `${activeGenreName} ${type === "movie" ? "Movies" : "TV Shows"}`;
  } else if (filters.originCountry) {
    heading = `${getCountryName(filters.originCountry)} ${type === "movie" ? "Movies" : "TV Shows"}`;
  }

  const displayResults = isKDrama
    ? catalog.results.map((item) => ({ ...item, badgeLabel: item.badgeLabel ?? "K-Drama" }))
    : catalog.results;

  const baseFilterKey = JSON.stringify({
    type,
    genre: filters.genre ?? "",
    year: filters.year ?? "",
    language: filters.language ?? "",
    originCountry: filters.originCountry ?? "",
    releaseDateGte: filters.releaseDateGte ?? "",
    releaseDateLte: filters.releaseDateLte ?? "",
    voteCountGte: filters.voteCountGte ?? "",
    minRating: filters.minRating ?? "",
    sortBy: filters.sortBy,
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
        activeSort={filters.sortBy}
        activeYear={filters.year}
        activeLanguage={filters.language}
        activeCountry={filters.originCountry}
        activeReleaseDateGte={filters.releaseDateGte}
        activeReleaseDateLte={filters.releaseDateLte}
        activeMinRating={filters.minRating}
      />

      {displayResults.length === 0 ? (
        <EmptyState
          title="No matching titles"
          description="Try clearing one or more filters to broaden your discovery results."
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
              filters.sortBy === "vote_average.desc" && filters.releaseDateGte
                ? (filters.voteCountGte ?? 50)
                : filters.voteCountGte,
            minRating: filters.minRating,
            sortBy: filters.sortBy,
            isKDrama,
          }}
        />
      )}
    </div>
  );
}
