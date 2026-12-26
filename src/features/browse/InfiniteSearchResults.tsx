"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AlertCircle, Loader2, RefreshCw, User } from "lucide-react";
import { MediaCard } from "@/components/media/MediaCard";
import { useI18n } from "@/features/i18n/I18nContext";
import { buildImageUrl } from "@/lib/format";
import type {
  MediaSummary,
  PaginatedResult,
  PersonSummary,
  SearchResultItem,
} from "@/lib/media-provider/types";
import { getSearchItemKey } from "@/lib/search-utils";

export function InfiniteSearchResults({
  initialItems,
  initialPage,
  totalPages,
  query,
  type,
}: {
  initialItems: SearchResultItem[];
  initialPage: number;
  totalPages: number;
  query: string;
  type: "all" | "movie" | "tv" | "person";
}) {
  const { t, locale } = useI18n();
  const [items, setItems] = useState<SearchResultItem[]>(initialItems);
  const [nextPage, setNextPage] = useState<number>(initialPage + 1);
  const [hasMore, setHasMore] = useState<boolean>(initialPage < totalPages);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const inFlightRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const seenKeysRef = useRef<Set<string>>(new Set(initialItems.map(getSearchItemKey)));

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
      const response = await fetch(
        `/api/search?q=${encodeURIComponent(query)}&page=${nextPage}&type=${encodeURIComponent(type)}&lang=${encodeURIComponent(locale)}`,
        { signal: controller.signal },
      );

      if (!response.ok) {
        throw new Error(t.searchUnavailableTitle);
      }

      const data = (await response.json()) as PaginatedResult<SearchResultItem>;
      const additions: SearchResultItem[] = [];

      for (const item of data.results) {
        const key = getSearchItemKey(item);
        if (seenKeysRef.current.has(key)) continue;
        seenKeysRef.current.add(key);
        additions.push(item);
      }

      if (additions.length > 0) {
        setItems((prev) => [...prev, ...additions]);
      }

      const reachedEnd = data.page >= data.totalPages || data.results.length === 0;
      setHasMore(!reachedEnd);
      setNextPage(data.page + 1);
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        setError(t.searchLoadMoreError);
      }
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, [hasMore, locale, nextPage, query, t.searchLoadMoreError, t.searchUnavailableTitle, type]);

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

  const mediaResults = items.filter(
    (item): item is MediaSummary => item.mediaType === "movie" || item.mediaType === "tv",
  );
  const personResults = items.filter(
    (item): item is PersonSummary => item.mediaType === "person",
  );

  return (
    <div className="space-y-10">
      {mediaResults.length > 0 ? (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-text">
            {t.titles} ({mediaResults.length})
          </h2>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
            {mediaResults.map((media) => (
              <MediaCard key={getSearchItemKey(media)} media={media} />
            ))}
          </div>
        </section>
      ) : null}

      {personResults.length > 0 ? (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-text">
            {t.people} ({personResults.length})
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {personResults.map((person) => {
              const profileUrl = buildImageUrl(person.profilePath, "w185");
              return (
                <Link
                  key={person.id}
                  href={`/person/${person.id}`}
                  className="group overflow-hidden rounded-2xl border border-border bg-surface transition-colors hover:border-accent/40"
                >
                  <div className="relative aspect-[2/3] w-full bg-surface-elevated">
                    {profileUrl ? (
                      <Image
                        src={profileUrl}
                        alt={person.name}
                        fill
                        sizes="180px"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-text-muted">
                        <User className="h-8 w-8" />
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <div className="line-clamp-1 text-sm font-semibold text-text group-hover:text-accent">
                      {person.name}
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-xs text-text-muted">
                      {person.knownForDepartment}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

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
