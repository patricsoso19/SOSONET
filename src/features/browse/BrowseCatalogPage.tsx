import type { Metadata } from "next";
import { MediaCard } from "@/components/media/MediaCard";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState, SetupNotice } from "@/components/ui/States";
import { BrowseFilters } from "@/features/browse/BrowseFilters";
import { getMediaProvider, type MediaType } from "@/lib/media-provider";
import { discoverQuerySchema } from "@/lib/security";

export const revalidate = 3600;

export async function generateBrowseMetadata(type: MediaType): Promise<Metadata> {
  return type === "movie"
    ? { title: "Movies", description: "Browse and filter popular, top-rated, and upcoming movies." }
    : { title: "TV Shows", description: "Browse and filter popular, airing, and top-rated TV series." };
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
    minRating: pick("minRating") || undefined,
    sortBy: pick("sortBy") || "popularity.desc",
  });

  const filters = parsed.success
    ? parsed.data
    : { type, page: 1, sortBy: "popularity.desc" as const };

  const [genres, catalog] = await Promise.all([
    provider.getGenres(type),
    provider.discover(filters),
  ]);

  const basePath = type === "movie" ? "/movies" : "/tv";

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-text sm:text-4xl">
          {type === "movie" ? "Explore Movies" : "Explore TV Shows"}
        </h1>
        <p className="mt-1.5 text-sm text-text-muted">
          Filter by genre, release year, language, and rating — every view is shareable by URL.
        </p>
      </div>

      <BrowseFilters
        mediaType={type}
        genres={genres}
        activeGenre={filters.genre}
        activeSort={filters.sortBy}
        activeYear={filters.year}
        activeLanguage={filters.language}
        activeMinRating={filters.minRating}
      />

      {catalog.results.length === 0 ? (
        <EmptyState
          title="No matching titles"
          description="Try clearing one or more filters to broaden your discovery results."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {catalog.results.map((media, idx) => (
              <MediaCard
                key={`${media.mediaType}-${media.id}`}
                media={media}
                priority={idx < 6}
              />
            ))}
          </div>

          <Pagination
            basePath={basePath}
            currentPage={catalog.page}
            totalPages={catalog.totalPages}
            query={{
              genre: filters.genre,
              year: filters.year,
              language: filters.language,
              minRating: filters.minRating,
              sortBy: filters.sortBy,
            }}
          />
        </>
      )}
    </div>
  );
}
