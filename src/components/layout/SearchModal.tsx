"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { Film, Loader2, Search, Tv, User, X } from "lucide-react";
import type { PaginatedResult, SearchResultItem } from "@/lib/media-provider/types";
import { buildImageUrl, formatRating, formatYear } from "@/lib/format";

function useDebouncedValue(value: string, delay = 280) {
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
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query.trim(), 280);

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

  const { data, isFetching, isError } = useQuery<PaginatedResult<SearchResultItem>>({
    queryKey: ["instant-search", debouncedQuery],
    enabled: open && debouncedQuery.length >= 2,
    queryFn: async () => {
      const response = await fetch(
        `/api/search?q=${encodeURIComponent(debouncedQuery)}&page=1&type=all`,
      );
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "Unable to search right now.");
      }
      return response.json() as Promise<PaginatedResult<SearchResultItem>>;
    },
  });

  if (!open) return null;

  const results = (data?.results ?? []).slice(0, 8);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    onClose();
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[10vh] backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Search SOSONET"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-3xl border border-border bg-surface shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <form onSubmit={handleSubmit} className="flex items-center gap-3 border-b border-border px-5 py-4">
          <Search className="h-5 w-5 shrink-0 text-text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search movies, TV shows, actors, directors..."
            className="w-full bg-transparent text-base text-text placeholder:text-text-muted focus:outline-none"
          />
          {isFetching ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent" aria-label="Searching" />
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded-lg p-1.5 text-text-muted transition-colors hover:bg-surface-elevated hover:text-text"
          >
            <X className="h-4 w-4" />
          </button>
        </form>

        <div className="max-h-[60vh] overflow-y-auto p-3">
          {debouncedQuery.length < 2 ? (
            <div className="px-4 py-10 text-center text-sm text-text-muted">
              Type at least 2 characters to search across movies, series, and people.
              <div className="mt-2 text-xs opacity-75">
                Tip: press <kbd className="rounded border border-border px-1.5 py-0.5">Enter</kbd> for all results
              </div>
            </div>
          ) : isError ? (
            <div className="px-4 py-8 text-center text-sm text-text-muted">
              Search is unavailable right now. Make sure your TMDB token is configured in{" "}
              <code className="rounded bg-surface-elevated px-1 py-0.5 text-xs">.env.local</code>.
            </div>
          ) : results.length === 0 && !isFetching ? (
            <div className="px-4 py-8 text-center text-sm text-text-muted">
              No matches found for &ldquo;{debouncedQuery}&rdquo;.
            </div>
          ) : (
            <ul className="space-y-1">
              {results.map((item) => {
                const isPerson = item.mediaType === "person";
                const href = `/${item.mediaType}/${item.id}`;
                const imageUrl = buildImageUrl(
                  isPerson ? item.profilePath : item.posterPath,
                  "w185",
                );
                const title = isPerson ? item.name : item.title;

                return (
                  <li key={`${item.mediaType}-${item.id}`}>
                    <Link
                      href={href}
                      onClick={onClose}
                      className="flex items-center gap-3.5 rounded-2xl p-2.5 transition-colors hover:bg-surface-elevated"
                    >
                      <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded-lg bg-surface-elevated">
                        {imageUrl ? (
                          <Image
                            src={imageUrl}
                            alt={title}
                            fill
                            sizes="40px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-text-muted">
                            {isPerson ? <User className="h-4 w-4" /> : item.mediaType === "tv" ? <Tv className="h-4 w-4" /> : <Film className="h-4 w-4" />}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-text">{title}</div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-text-muted">
                          <span className="uppercase tracking-wide">
                            {isPerson ? item.knownForDepartment : item.mediaType === "tv" ? "TV Series" : "Movie"}
                          </span>
                          {!isPerson ? (
                            <>
                              <span>•</span>
                              <span>{formatYear(item.releaseDate)}</span>
                              {item.rating > 0 ? (
                                <>
                                  <span>•</span>
                                  <span className="text-accent font-medium">{formatRating(item.rating)}</span>
                                </>
                              ) : null}
                            </>
                          ) : item.knownForTitles.length > 0 ? (
                            <>
                              <span>•</span>
                              <span className="truncate">{item.knownForTitles.join(", ")}</span>
                            </>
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

        {debouncedQuery.length >= 2 ? (
          <div className="border-t border-border px-5 py-3 text-right">
            <Link
              href={`/search?q=${encodeURIComponent(query.trim())}`}
              onClick={onClose}
              className="text-xs font-semibold text-accent hover:text-accent-hover"
            >
              View all results for &ldquo;{query.trim()}&rdquo; →
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}
