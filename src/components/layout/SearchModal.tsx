"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Film, Loader2, Search, Star, Tv, User, X } from "lucide-react";
import { useI18n } from "@/features/i18n/I18nContext";
import type { PaginatedResult, SearchResultItem } from "@/lib/media-provider/types";
import { buildImageUrl, formatRating, formatYear, isTmdbImageUrl } from "@/lib/format";
import { getSearchItemKey, splitTitleForHighlight } from "@/lib/search-utils";
import { RequestTitleAction } from "./RequestTitleAction";
import { cn } from "@/lib/utils";

function useDebouncedValue(value: string, delay = 220) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export function SearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(-1);
  const trimmed = query.trim();
  const debouncedQuery = useDebouncedValue(trimmed, 220);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  const { data, isFetching, isError, isSuccess } = useQuery<PaginatedResult<SearchResultItem>>({
    queryKey: ["instant-search", debouncedQuery, locale],
    enabled: open && debouncedQuery.length >= 2,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const response = await fetch(
        `/api/search?q=${encodeURIComponent(debouncedQuery)}&page=1&type=all&lang=${encodeURIComponent(locale)}`,
        { signal },
      );
      if (!response.ok) {
        throw new Error(t.searchUnavailableTitle);
      }
      return response.json() as Promise<PaginatedResult<SearchResultItem>>;
    },
  });

  if (!open) return null;

  const results = (data?.results ?? []).slice(0, 8);
  const showLoading = isFetching || (trimmed.length >= 2 && trimmed !== debouncedQuery);
  const showNoResults =
    !showLoading &&
    !isError &&
    isSuccess &&
    debouncedQuery.length >= 2 &&
    results.length === 0;

  const getItemHref = (item: SearchResultItem) =>
    item.mediaType === "person"
      ? `/person/${item.id}`
      : (item.href ?? `/${item.mediaType}/${item.id}`);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (activeIdx >= 0 && results[activeIdx]) {
      const href = getItemHref(results[activeIdx]!);
      onClose();
      router.push(href);
      return;
    }
    if (!trimmed) return;
    onClose();
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" && results.length > 0) {
      event.preventDefault();
      setActiveIdx((prev) => (prev + 1) % results.length);
    } else if (event.key === "ArrowUp" && results.length > 0) {
      event.preventDefault();
      setActiveIdx((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-3 pt-[7vh] backdrop-blur-sm sm:px-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.searchAriaLabel}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2.5 border-b border-border px-4 py-3 sm:px-5"
        >
          <Search className="h-5 w-5 shrink-0 text-text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIdx(-1);
            }}
            onKeyDown={handleKeyDown}
            placeholder={t.searchPlaceholder}
            className="w-full bg-transparent text-base text-text placeholder:text-text-muted focus:outline-none"
          />
          {showLoading ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent" aria-label={t.searching} />
          ) : null}
          <button
            type="submit"
            aria-label={t.searchButtonLabel}
            className="hidden h-8 items-center rounded-lg bg-accent px-3 text-xs font-semibold text-accent-contrast hover:bg-accent-hover sm:inline-flex cursor-pointer"
          >
            {t.searchButtonLabel}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeSearchAriaLabel}
            className="rounded-lg p-1.5 text-text-muted transition-colors hover:bg-surface-elevated hover:text-text cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        <div className="max-h-[60vh] overflow-y-auto p-2.5 sm:p-3">
          {trimmed.length < 2 ? (
            <div className="px-4 py-10 text-center text-sm text-text-muted">
              {t.searchPrompt}
              <div className="mt-2 text-xs opacity-75">{t.searchHintKeys}</div>
            </div>
          ) : showLoading ? (
            <div className="flex items-center justify-center gap-2.5 px-4 py-10 text-sm text-text-muted">
              <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
              <span>{t.searching}</span>
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
              <AlertCircle className="h-6 w-6 text-amber-500" aria-hidden="true" />
              <p className="text-sm font-medium text-text">{t.searchUnavailableTitle}</p>
              <p className="text-xs text-text-muted">{t.searchTryAgainShort}</p>
            </div>
          ) : showNoResults ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-semibold text-text">{t.searchNoResultsTitle}</p>
              <p className="mt-1 text-xs text-text-muted">{t.searchNoResultsDesc}</p>
              <RequestTitleAction title={debouncedQuery} />
            </div>
          ) : (
            <ul className="space-y-1">
              {results.map((item, idx) => {
                const isPerson = item.mediaType === "person";
                const href = getItemHref(item);
                const imageUrl = buildImageUrl(
                  isPerson ? item.profilePath : item.posterPath,
                  "w185",
                );
                const title = isPerson ? item.name : item.title;
                const selected = idx === activeIdx;

                return (
                  <li key={getSearchItemKey(item)}>
                    <Link
                      href={href}
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={onClose}
                      className={cn(
                        "flex items-center gap-3.5 rounded-xl p-2.5 transition-colors",
                        selected ? "bg-surface-elevated" : "hover:bg-surface-elevated/70",
                      )}
                    >
                      <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded-lg bg-surface-elevated">
                        {imageUrl ? (
                          <Image
                            src={imageUrl}
                            alt={title}
                            fill
                            unoptimized={!isTmdbImageUrl(imageUrl)}
                            sizes="40px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-text-muted">
                            {isPerson ? (
                              <User className="h-4 w-4" />
                            ) : item.mediaType === "tv" ? (
                              <Tv className="h-4 w-4" />
                            ) : (
                              <Film className="h-4 w-4" />
                            )}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-text">
                          {splitTitleForHighlight(title, trimmed).map((seg, i) =>
                            seg.match ? (
                              <mark
                                key={`${i}-${seg.text}`}
                                className="rounded bg-accent/25 px-0.5 font-bold text-accent"
                              >
                                {seg.text}
                              </mark>
                            ) : (
                              <span key={`${i}-${seg.text}`}>{seg.text}</span>
                            ),
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
                          <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent">
                            {isPerson
                              ? item.knownForDepartment
                              : (item.badgeLabel ??
                                  (item.mediaType === "tv" ? t.seriesBadge : t.movieBadge))}
                          </span>
                          {!isPerson ? (
                            <>
                              <span>{formatYear(item.releaseDate)}</span>
                              {item.rating > 0 ? (
                                <span className="inline-flex items-center gap-0.5 font-medium text-text">
                                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                  {formatRating(item.rating)}
                                </span>
                              ) : null}
                            </>
                          ) : item.knownForTitles.length > 0 ? (
                            <span className="truncate">{item.knownForTitles.join(", ")}</span>
                          ) : null}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {trimmed.length >= 2 && !showNoResults ? (
          <div className="border-t border-border px-5 py-3 text-end">
            <Link
              href={`/search?q=${encodeURIComponent(trimmed)}`}
              onClick={onClose}
              className="text-xs font-semibold text-accent hover:text-accent-hover"
            >
              {t.searchViewAllFor} &ldquo;{trimmed}&rdquo; →
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}
