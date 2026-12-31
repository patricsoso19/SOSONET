"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { RotateCcw, SlidersHorizontal, Sparkles } from "lucide-react";
import { useI18n } from "@/features/i18n/I18nContext";
import type { Genre, MediaType, SortOption } from "@/lib/media-provider/types";
import { MIN_HOMEPAGE_MOVIE_DATE } from "@/lib/format";
import { cn } from "@/lib/utils";

const LANGUAGES = [
  { value: "", label: "All Languages" },
  { value: "en", label: "English" },
  { value: "ko", label: "Korean" },
  { value: "ja", label: "Japanese" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
  { value: "de", label: "German" },
  { value: "it", label: "Italian" },
  { value: "hi", label: "Hindi" },
  { value: "tr", label: "Turkish" },
  { value: "zh", label: "Chinese" },
];

const COUNTRIES = [
  { value: "", label: "All Countries" },
  { value: "US", label: "United States" },
  { value: "KR", label: "South Korea (K-Drama)" },
  { value: "JP", label: "Japan" },
  { value: "GB", label: "United Kingdom" },
  { value: "FR", label: "France" },
  { value: "IN", label: "India" },
  { value: "ES", label: "Spain" },
  { value: "DE", label: "Germany" },
  { value: "CA", label: "Canada" },
  { value: "TR", label: "Turkey" },
  { value: "NG", label: "Nigeria" },
];

const YEARS = Array.from({ length: 40 }, (_, i) => new Date().getFullYear() - i);

export function BrowseFilters({
  mediaType,
  genres,
  activeGenre,
  activeSort,
  activeYear,
  activeLanguage,
  activeCountry,
  activeReleaseDateGte,
  activeReleaseDateLte,
  activeMinRating,
}: {
  mediaType: MediaType;
  genres: Genre[];
  activeGenre?: string;
  activeSort: SortOption;
  activeYear?: number;
  activeLanguage?: string;
  activeCountry?: string;
  activeReleaseDateGte?: string;
  activeReleaseDateLte?: string;
  activeMinRating?: number;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const basePath = mediaType === "movie" ? "/movies" : "/tv";

  const sortOptions: { value: SortOption; label: string }[] =
    mediaType === "movie"
      ? [
          { value: "popularity.desc", label: t.sortMostPopular },
          { value: "vote_average.desc", label: t.sortHighestRated },
          { value: "primary_release_date.desc", label: t.sortNewestReleases },
          { value: "primary_release_date.asc", label: t.sortOldestReleases },
        ]
      : [
          { value: "popularity.desc", label: t.sortMostPopular },
          { value: "vote_average.desc", label: t.sortHighestRated },
          { value: "first_air_date.desc", label: t.sortNewestPremieres },
          { value: "first_air_date.asc", label: t.sortOldestPremieres },
        ];

  const pushFilters = (overrides: Record<string, string | number | undefined>) => {
    const params = new URLSearchParams();
    const next: Record<string, string | number | undefined> = {
      sortBy: activeSort,
      genre: activeGenre,
      year: activeYear,
      language: activeLanguage,
      originCountry: activeCountry,
      releaseDateGte: activeReleaseDateGte,
      releaseDateLte: activeReleaseDateLte,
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

  const hasFilters = Boolean(
    activeGenre ||
      activeYear ||
      activeLanguage ||
      activeCountry ||
      activeReleaseDateGte ||
      activeReleaseDateLte ||
      activeMinRating,
  );

  const is2026Plus = activeReleaseDateGte === MIN_HOMEPAGE_MOVIE_DATE && !activeYear;
  const isKDrama = mediaType === "tv" && activeCountry === "KR";

  return (
    <div className="space-y-3.5 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-text">
            <SlidersHorizontal className="h-4 w-4 text-accent" />
            <span>{t.categoriesAndFilters}</span>
          </span>

          {mediaType === "movie" ? (
            <button
              type="button"
              onClick={() =>
                pushFilters({
                  releaseDateGte: is2026Plus ? undefined : MIN_HOMEPAGE_MOVIE_DATE,
                  year: undefined,
                })
              }
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                is2026Plus
                  ? "border-accent bg-accent text-accent-contrast"
                  : "border-border bg-bg text-text-muted hover:border-accent/50 hover:text-text",
              )}
            >
              <Sparkles className="h-3 w-3" />
              {t.only2026Plus}
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                pushFilters({
                  originCountry: isKDrama ? undefined : "KR",
                })
              }
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                isKDrama
                  ? "border-accent bg-accent text-accent-contrast"
                  : "border-border bg-bg text-text-muted hover:border-accent/50 hover:text-text",
              )}
            >
              <Sparkles className="h-3 w-3" />
              {t.kDramaBadge}
            </button>
          )}
        </div>

        {hasFilters ? (
          <button
            type="button"
            onClick={() => router.push(basePath)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted hover:text-accent cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t.resetFilters}
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <select
          aria-label="Sort order"
          value={activeSort}
          onChange={(e) => pushFilters({ sortBy: e.target.value })}
          className="h-10 rounded-xl border border-border bg-bg px-3 text-sm text-text focus:border-accent"
        >
          {sortOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Release year"
          value={activeYear ?? ""}
          onChange={(e) =>
            pushFilters({
              year: e.target.value || undefined,
              releaseDateGte: undefined,
              releaseDateLte: undefined,
            })
          }
          className="h-10 rounded-xl border border-border bg-bg px-3 text-sm text-text focus:border-accent"
        >
          <option value="">{t.allYears}</option>
          {YEARS.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>

        <select
          aria-label="Origin country"
          value={activeCountry ?? ""}
          onChange={(e) => pushFilters({ originCountry: e.target.value || undefined })}
          className="h-10 rounded-xl border border-border bg-bg px-3 text-sm text-text focus:border-accent"
        >
          {COUNTRIES.map((country) => (
            <option key={country.value || "all"} value={country.value}>
              {country.value ? country.label : t.allCountries}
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
              {lang.value ? lang.label : t.allLanguages}
            </option>
          ))}
        </select>

        <select
          aria-label="Minimum rating"
          value={activeMinRating ?? ""}
          onChange={(e) => pushFilters({ minRating: e.target.value || undefined })}
          className="h-10 rounded-xl border border-border bg-bg px-3 text-sm text-text focus:border-accent"
        >
          <option value="">{t.anyRating}</option>
          <option value="8">{t.ratingMasterpiece}</option>
          <option value="7">{t.ratingGreat}</option>
          <option value="6">{t.ratingGood}</option>
          <option value="5">{t.ratingWatchable}</option>
        </select>
      </div>

      {genres.length > 0 ? (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pt-0.5">
          <Link
            href="/translated-movies"
            className="shrink-0 rounded-full border border-accent/50 bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent transition-colors hover:border-accent hover:bg-accent hover:text-accent-contrast"
          >
            ZA KUTAFSIRIWA
          </Link>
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
            {t.allGenres}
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
