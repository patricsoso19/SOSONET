"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Film, Loader2, Search, Star, Tv, X } from "lucide-react";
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

export function SmartSearchAutocomplete({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);

  const trimmed = query.trim();
  const debouncedQuery = useDebouncedValue(trimmed, 220);

  // Close on outside click or touch
  useEffect(() => {
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, []);

  // Global "/" shortcut focuses search when not inside another field
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inField =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;
      if (event.key === "/" && !inField && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const { data, isFetching, isError, isSuccess } = useQuery<PaginatedResult<SearchResultItem>>({
    queryKey: ["smart-autocomplete", debouncedQuery, locale],
    enabled: debouncedQuery.length >= 2,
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

  // Prioritize movies and TV shows inside autocomplete suggestions
  const suggestions = (data?.results ?? [])
    .filter((item) => item.mediaType === "movie" || item.mediaType === "tv")
    .slice(0, 7);

  const isDebouncing = trimmed.length >= 2 && trimmed !== debouncedQuery;
  const showLoading = isFetching || isDebouncing;
  const showNoResults =
    !showLoading &&
    !isError &&
    isSuccess &&
    debouncedQuery.length >= 2 &&
    suggestions.length === 0;

  const getItemHref = (item: SearchResultItem) =>
    item.mediaType === "person"
      ? `/person/${item.id}`
      : (item.href ?? `/${item.mediaType}/${item.id}`);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (activeIdx >= 0 && suggestions[activeIdx]) {
      const href = getItemHref(suggestions[activeIdx]!);
      setOpen(false);
      setActiveIdx(-1);
      router.push(href);
      return;
    }
    if (!trimmed) {
      inputRef.current?.focus();
      return;
    }
    setOpen(false);
    setActiveIdx(-1);
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      setActiveIdx(-1);
      inputRef.current?.blur();
      return;
    }
    if (event.key === "ArrowDown") {
      if (suggestions.length === 0) return;
      event.preventDefault();
      setOpen(true);
      setActiveIdx((prev) => (prev + 1) % suggestions.length);
      return;
    }
    if (event.key === "ArrowUp") {
      if (suggestions.length === 0) return;
      event.preventDefault();
      setOpen(true);
      setActiveIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    }
  };

  const shouldShowDropdown = open && trimmed.length >= 2;

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <form onSubmit={handleSubmit} role="search" className="relative flex w-full items-center">
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label={t.searchAriaLabel}
          aria-expanded={shouldShowDropdown}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            activeIdx >= 0 && suggestions[activeIdx]
              ? `${listId}-opt-${activeIdx}`
              : undefined
          }
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIdx(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={t.searchPlaceholder}
          className={cn(
            "h-10 w-full rounded-xl border border-border bg-surface text-sm text-text placeholder:text-text-muted transition-colors focus:border-accent focus:outline-none",
            query ? "ps-3.5 pe-[72px]" : "ps-3.5 pe-11",
          )}
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setActiveIdx(-1);
              inputRef.current?.focus();
            }}
            aria-label={t.searchClearLabel}
            className="absolute end-10 flex h-7 w-7 items-center justify-center rounded-md text-text-muted hover:bg-surface-elevated hover:text-text cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
        <button
          type="submit"
          aria-label={t.searchButtonLabel}
          title={t.searchButtonLabel}
          className={cn(
            "absolute end-1 flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-contrast transition-colors hover:bg-accent-hover cursor-pointer",
            compact && "h-8 w-8",
          )}
        >
          <Search className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      {shouldShowDropdown ? (
        <div
          id={listId}
          role="listbox"
          aria-label={t.searchAriaLabel}
          className="absolute start-0 end-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl lg:start-auto lg:w-[min(92vw,420px)]"
        >
          {showLoading ? (
            <div className="flex items-center gap-2.5 px-4 py-5 text-sm text-text-muted">
              <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
              <span>{t.searching}</span>
            </div>
          ) : isError ? (
            <div className="flex items-start gap-2.5 px-4 py-5 text-sm text-text-muted">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
              <div>
                <p className="font-medium text-text">{t.searchUnavailableTitle}</p>
                <p className="mt-0.5 text-xs text-text-muted">{t.searchTryAgainShort}</p>
              </div>
            </div>
          ) : showNoResults ? (
            <div className="px-4 py-6 text-center">
              <p className="text-sm font-semibold text-text">{t.searchNoResultsTitle}</p>
              <p className="mt-1 text-xs text-text-muted">{t.searchNoResultsDesc}</p>
              <RequestTitleAction title={debouncedQuery} compact />
            </div>
          ) : (
            <>
              <ul className="max-h-[58vh] divide-y divide-border/50 overflow-y-auto p-1.5">
                {suggestions.map((item, idx) => {
                  const isMedia = item.mediaType === "movie" || item.mediaType === "tv";
                  if (!isMedia) return null;
                  const href = getItemHref(item);
                  const posterUrl = buildImageUrl(item.posterPath, "w185");
                  const selected = idx === activeIdx;

                  return (
                    <li
                      key={getSearchItemKey(item)}
                      id={`${listId}-opt-${idx}`}
                      role="option"
                      aria-selected={selected}
                    >
                      <Link
                        href={href}
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => {
                          setOpen(false);
                          setActiveIdx(-1);
                        }}
                        className={cn(
                          "flex items-center gap-3 rounded-xl p-2 transition-colors",
                          selected ? "bg-surface-elevated" : "hover:bg-surface-elevated/70",
                        )}
                      >
                        <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded-lg bg-surface-elevated">
                          {posterUrl ? (
                            <Image
                              src={posterUrl}
                              alt={item.title}
                              fill
                              unoptimized={!isTmdbImageUrl(posterUrl)}
                              sizes="40px"
                              className="object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-text-muted">
                              {item.mediaType === "tv" ? (
                                <Tv className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <Film className="h-4 w-4" aria-hidden="true" />
                              )}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-text">
                            {splitTitleForHighlight(item.title, trimmed).map((seg, i) =>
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
                              {item.badgeLabel ??
                                (item.mediaType === "tv" ? t.seriesBadge : t.movieBadge)}
                            </span>
                            <span>{formatYear(item.releaseDate)}</span>
                            {item.rating > 0 ? (
                              <span className="inline-flex items-center gap-0.5 font-medium text-text">
                                <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                                {formatRating(item.rating)}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>

              <div className="border-t border-border px-3.5 py-2.5 text-end">
                <Link
                  href={`/search?q=${encodeURIComponent(trimmed)}`}
                  onClick={() => setOpen(false)}
                  className="text-xs font-semibold text-accent hover:text-accent-hover"
                >
                  {t.searchViewAllFor} &ldquo;{trimmed}&rdquo; →
                </Link>
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
