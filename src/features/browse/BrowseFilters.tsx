"use client";

import { useRouter } from "next/navigation";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import type { Genre, MediaType, SortOption } from "@/lib/media-provider/types";
import { cn } from "@/lib/utils";

const SORT_OPTIONS_BY_TYPE: Record<MediaType, { value: SortOption; label: string }[]> = {
  movie: [
    { value: "popularity.desc", label: "Most Popular" },
    { value: "vote_average.desc", label: "Highest Rated" },
    { value: "primary_release_date.desc", label: "Newest Releases" },
    { value: "primary_release_date.asc", label: "Oldest Releases" },
  ],
  tv: [
    { value: "popularity.desc", label: "Most Popular" },
    { value: "vote_average.desc", label: "Highest Rated" },
    { value: "first_air_date.desc", label: "Newest Premieres" },
    { value: "first_air_date.asc", label: "Oldest Premieres" },
  ],
};

const LANGUAGES = [
  { value: "", label: "All Languages" },
  { value: "en", label: "English" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
  { value: "ja", label: "Japanese" },
  { value: "ko", label: "Korean" },
  { value: "de", label: "German" },
  { value: "it", label: "Italian" },
  { value: "hi", label: "Hindi" },
  { value: "tr", label: "Turkish" },
];

const YEARS = Array.from({ length: 40 }, (_, i) => new Date().getFullYear() + 1 - i);

export function BrowseFilters({
  mediaType,
  genres,
  activeGenre,
  activeSort,
  activeYear,
  activeLanguage,
  activeMinRating,
}: {
  mediaType: MediaType;
  genres: Genre[];
  activeGenre?: string;
  activeSort: SortOption;
  activeYear?: number;
  activeLanguage?: string;
  activeMinRating?: number;
}) {
  const router = useRouter();
  const basePath = mediaType === "movie" ? "/movies" : "/tv";

  const pushFilters = (overrides: Record<string, string | number | undefined>) => {
    const params = new URLSearchParams();
    const next: Record<string, string | number | undefined> = {
      sortBy: activeSort,
      genre: activeGenre,
      year: activeYear,
      language: activeLanguage,
      minRating: activeMinRating,
      page: 1,
      ...overrides,
    };

    for (const [key, value] of Object.entries(next)) {
      if (value !== undefined && value !== "" && !(key === "page" && value === 1)) {
        params.set(key, String(value));
      }
    }

    const qs = params.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  };

  const hasFilters = Boolean(activeGenre || activeYear || activeLanguage || activeMinRating);

  return (
    <div className="space-y-4 rounded-3xl border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-text">
          <SlidersHorizontal className="h-4 w-4 text-accent" />
          <span>Filters & Sorting</span>
        </div>

        {hasFilters ? (
          <button
            type="button"
            onClick={() => router.push(basePath)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted hover:text-accent cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <select
          aria-label="Sort order"
          value={activeSort}
          onChange={(e) => pushFilters({ sortBy: e.target.value })}
          className="h-10 rounded-xl border border-border bg-bg px-3 text-sm text-text focus:border-accent"
        >
          {SORT_OPTIONS_BY_TYPE[mediaType].map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Release year"
          value={activeYear ?? ""}
          onChange={(e) => pushFilters({ year: e.target.value || undefined })}
          className="h-10 rounded-xl border border-border bg-bg px-3 text-sm text-text focus:border-accent"
        >
          <option value="">All Years</option>
          {YEARS.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>

        <select
          aria-label="Original language"
          value={activeLanguage ?? ""}
          onChange={(e) => pushFilters({ language: e.target.value || undefined })}
          className="h-10 rounded-xl border border-border bg-bg px-3 text-sm text-text focus:border-accent"
        >
          {LANGUAGES.map((lang) => (
            <option key={lang.value || "all"} value={lang.value}>
              {lang.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Minimum rating"
          value={activeMinRating ?? ""}
          onChange={(e) => pushFilters({ minRating: e.target.value || undefined })}
          className="h-10 rounded-xl border border-border bg-bg px-3 text-sm text-text focus:border-accent"
        >
          <option value="">Any Rating</option>
          <option value="8">8.0+ Masterpiece</option>
          <option value="7">7.0+ Great</option>
          <option value="6">6.0+ Good</option>
          <option value="5">5.0+ Watchable</option>
        </select>
      </div>

      {genres.length > 0 ? (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pt-1">
          <button
            type="button"
            onClick={() => pushFilters({ genre: undefined })}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              !activeGenre
                ? "border-accent bg-accent text-accent-contrast"
                : "border-border bg-bg text-text-muted hover:text-text",
            )}
          >
            All Genres
          </button>
          {genres.map((genre) => {
            const selected = activeGenre === String(genre.id);
            return (
              <button
                key={genre.id}
                type="button"
                onClick={() =>
                  pushFilters({ genre: selected ? undefined : String(genre.id) })
                }
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  selected
                    ? "border-accent bg-accent text-accent-contrast"
                    : "border-border bg-bg text-text-muted hover:text-text",
                )}
              >
                {genre.name}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
