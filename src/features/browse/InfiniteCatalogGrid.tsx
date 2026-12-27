"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { MediaCard } from "@/components/media/MediaCard";
import { useI18n } from "@/features/i18n/I18nContext";
import type { MediaSummary, MediaType, PaginatedResult } from "@/lib/media-provider/types";

export interface InfiniteDiscoverFilters {
  type: MediaType;
  genre?: string;
  year?: number;
  language?: string;
  originCountry?: string;
  releaseDateGte?: string;
  releaseDateLte?: string;
  voteCountGte?: number;
  minRating?: number;
  sortBy: string;
  isKDrama?: boolean;
  continuePreviousYears?: boolean;
}

function getKey(item: MediaSummary): string {
  return item.href ?? `${item.mediaType}-${item.id}`;
}

function rankYearlyMovies(items: MediaSummary[]): MediaSummary[] {
  return [...items].sort((a, b) => {
    const yearA = Number(a.releaseDate?.slice(0, 4) ?? 0);
    const yearB = Number(b.releaseDate?.slice(0, 4) ?? 0);
    if (yearA !== yearB) return yearB - yearA;
    const scoreA = a.rating * 100 + Math.log10(a.voteCount + 1) * 18 + Math.log10(a.popularity + 1) * 12;
    const scoreB = b.rating * 100 + Math.log10(b.voteCount + 1) * 18 + Math.log10(b.popularity + 1) * 12;
    return scoreB - scoreA;
  });
}

export function InfiniteCatalogGrid({
  initialItems,
  initialPage,
  totalPages,
  filters,
}: {
  initialItems: MediaSummary[];
  initialPage: number;
  totalPages: number;
  filters: InfiniteDiscoverFilters;
}) {
  const { t, locale } = useI18n();
  const [items, setItems] = useState<MediaSummary[]>(() =>
    filters.continuePreviousYears ? rankYearlyMovies(initialItems) : initialItems,
  );
  const [nextPage, setNextPage] = useState<number>(initialPage < totalPages ? initialPage + 1 : 1);
  const [activeYear, setActiveYear] = useState<number>(
    filters.continuePreviousYears && initialPage >= totalPages
      ? (filters.year ?? new Date().getFullYear()) - 1
      : filters.year ?? new Date().getFullYear(),
  );
  const [hasMore, setHasMore] = useState<boolean>(filters.continuePreviousYears ? true : initialPage < totalPages);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const inFlightRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const seenKeysRef = useRef<Set<string>>(new Set(initialItems.map(getKey)));

  // Cancel any in-flight request on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const loadMore = useCallback(async () => {
    if (inFlightRef.current || !hasMore) return;
    inFlightRef.current = true;
    setLoading(true);
    setError(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const params = new URLSearchParams();
      params.set("type", filters.type);
      params.set("page", String(nextPage));
      params.set("sortBy", filters.sortBy);
      params.set("lang", locale);
      if (filters.genre) params.set("genre", filters.genre);
      if (filters.continuePreviousYears && filters.type === "movie") {
        params.set("year", String(activeYear));
      } else if (filters.year) {
        params.set("year", String(filters.year));
      }
      if (filters.language) params.set("language", filters.language);
      if (filters.originCountry) params.set("originCountry", filters.originCountry);
      if (filters.releaseDateGte) params.set("releaseDateGte", filters.releaseDateGte);
      if (filters.releaseDateLte) params.set("releaseDateLte", filters.releaseDateLte);
      if (filters.voteCountGte !== undefined) {
        params.set("voteCountGte", String(filters.voteCountGte));
      }
      if (filters.minRating !== undefined) {
        params.set("minRating", String(filters.minRating));
      }

      const response = await fetch(`/api/discover?${params.toString()}`, {
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error("Unable to load more titles right now.");
      }

      const data = (await response.json()) as PaginatedResult<MediaSummary>;
      const additions: MediaSummary[] = [];

      for (const rawItem of data.results) {
        const key = getKey(rawItem);
        if (seenKeysRef.current.has(key)) continue;
        seenKeysRef.current.add(key);
        additions.push(
          filters.isKDrama
            ? { ...rawItem, badgeLabel: rawItem.badgeLabel ?? "K-Drama" }
            : rawItem,
        );
      }

      if (additions.length > 0) {
        setItems((prev) => {
          const combined = [...prev, ...additions];
          return filters.continuePreviousYears ? rankYearlyMovies(combined) : combined;
        });
      }

      const reachedEnd = data.page >= data.totalPages || data.results.length === 0;
      if (reachedEnd && filters.continuePreviousYears && filters.type === "movie" && activeYear > 1900) {
        setActiveYear((year) => year - 1);
        setNextPage(1);
        setHasMore(true);
      } else {
        setHasMore(!reachedEnd);
        setNextPage(data.page + 1);
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        setError(t.searchLoadMoreError);
      }
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, [activeYear, filters, hasMore, locale, nextPage, t.searchLoadMoreError]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || error) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMore();
        }
      },
      { rootMargin: "450px 0px" },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [error, hasMore, loadMore]);

  return (
    <div className="space-y-8">
      {filters.continuePreviousYears && filters.type === "movie"
        ? Array.from(new Set(items.map((item) => item.releaseDate?.slice(0, 4) ?? "Unknown"))).map((year) => (
            <section key={year} className="space-y-3">
              <h2 className="font-display text-xl font-bold text-text">{year} Movies</h2>
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
                {items.map((media, idx) => (media.releaseDate?.slice(0, 4) ?? "Unknown") === year
                  ? <MediaCard key={getKey(media)} media={media} priority={idx < 7} />
                  : null)}
              </div>
            </section>
          ))
        : <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
            {items.map((media, idx) => (
              <MediaCard key={getKey(media)} media={media} priority={idx < 7} />
            ))}
          </div>}

      <div ref={sentinelRef} aria-live="polite" className="flex flex-col items-center justify-center py-6 text-center">
        {loading ? (
          <div className="inline-flex items-center gap-2.5 rounded-full border border-border bg-surface px-4 py-2 text-sm text-text-muted">
            <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
            <span>{t.searchLoadingMore}</span>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-surface px-6 py-4">
            <div className="inline-flex items-center gap-2 text-sm text-text">
              <AlertCircle className="h-4 w-4 text-amber-500" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadMore()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-contrast hover:bg-accent-hover cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              {t.retry}
            </button>
          </div>
        ) : !hasMore ? (
          <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
            {t.searchEndOfResults}
          </p>
        ) : null}
      </div>
    </div>
  );
}
