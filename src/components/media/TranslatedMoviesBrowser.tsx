"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { MediaCard } from "@/components/media/MediaCard";
import {
  filterTranslatedMovies,
  getTranslatedMovieGenres,
  getTranslatedMovies,
  toTranslatedMediaSummary,
} from "@/lib/translated-movies";

const PAGE_SIZE = 36;
type SortOrder = "title-asc" | "year-desc" | "year-asc";
type CatalogSource = "all" | "castilla" | "swahilicinema";

const titleCollator = new Intl.Collator("sw", {
  sensitivity: "base",
  numeric: true,
});

function sortMovies(
  movies: ReturnType<typeof filterTranslatedMovies>,
  sortOrder: SortOrder,
) {
  return [...movies].sort((a, b) => {
    if (sortOrder === "title-asc") {
      return titleCollator.compare(a.title, b.title);
    }

    const yearA = a.releaseYear ? Number(a.releaseYear) : null;
    const yearB = b.releaseYear ? Number(b.releaseYear) : null;

    // Unknown release years stay after records with verified years.
    if (yearA === null && yearB === null) {
      return titleCollator.compare(a.title, b.title);
    }
    if (yearA === null) return 1;
    if (yearB === null) return -1;

    const yearDifference =
      sortOrder === "year-desc" ? yearB - yearA : yearA - yearB;

    return yearDifference || titleCollator.compare(a.title, b.title);
  });
}

export function TranslatedMoviesBrowser() {
  const [genre, setGenre] = useState("All Movies");
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<CatalogSource>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("title-asc");
  const [pagination, setPagination] = useState({
    filterKey: "All Movies::::all::title-asc",
    count: PAGE_SIZE,
  });
  const sentinelRef = useRef<HTMLDivElement>(null);
  const movies = getTranslatedMovies();
  const genres = getTranslatedMovieGenres();
  const indexById = useMemo(
    () => new Map(movies.map((movie, index) => [movie.id, index])),
    [movies],
  );

  const filterKey = `${genre}::${query}::${source}::${sortOrder}`;
  const visibleCount =
    pagination.filterKey === filterKey ? pagination.count : PAGE_SIZE;

  const filtered = useMemo(() => {
    const matching = filterTranslatedMovies({ genre, query }).filter(
      (movie) => source === "all" || movie.source === source,
    );
    return sortMovies(matching, sortOrder);
  }, [genre, query, source, sortOrder]);

  const visible = filtered.slice(0, visibleCount);

  const loadMore = () => {
    setPagination({
      filterKey,
      count: Math.min(visibleCount + PAGE_SIZE, filtered.length),
    });
  };

  useEffect(() => {
    const target = sentinelRef.current;
    if (
      !target ||
      visibleCount >= filtered.length ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setPagination((current) => {
            const currentCount =
              current.filterKey === filterKey ? current.count : PAGE_SIZE;
            return {
              filterKey,
              count: Math.min(currentCount + PAGE_SIZE, filtered.length),
            };
          });
        }
      },
      { rootMargin: "500px 0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [filterKey, filtered.length, visibleCount]);

  return (
    <section className="space-y-5 sm:space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">
            SosoNet Library
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-text sm:text-3xl">
            Movies za Kutafsiriwa
          </h1>
          <p className="text-sm text-text-muted">
            {filtered.length.toLocaleString()} kati ya {movies.length.toLocaleString()} movies
          </p>
        </div>
        <label className="relative block w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tafuta jina la movie..."
            aria-label="Tafuta movies za kutafsiriwa"
            className="h-11 w-full rounded-xl border border-border bg-surface py-2 pl-10 pr-3 text-sm text-text outline-none transition-colors placeholder:text-text-muted focus:border-accent"
          />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1.5 text-xs font-semibold text-text-muted">
          Panga movies
          <select
            aria-label="Panga movies"
            value={sortOrder}
            onChange={(event) => setSortOrder(event.target.value as SortOrder)}
            className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm font-medium text-text outline-none focus:border-accent"
          >
            <option value="title-asc">Jina A–Z</option>
            <option value="year-desc">Mwaka: mpya kwanza</option>
            <option value="year-asc">Mwaka: wa zamani kwanza</option>
          </select>
        </label>

        <label className="block space-y-1.5 text-xs font-semibold text-text-muted">
          Chanzo cha katalogi
          <select
            aria-label="Chanzo cha katalogi"
            value={source}
            onChange={(event) => setSource(event.target.value as CatalogSource)}
            className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm font-medium text-text outline-none focus:border-accent"
          >
            <option value="all">Vyanzo vyote</option>
            <option value="castilla">Castilla Movies</option>
            <option value="swahilicinema">SwahiliCinema</option>
          </select>
        </label>
      </div>

      <p className="rounded-xl border border-border bg-surface px-3.5 py-3 text-xs leading-relaxed text-text-muted">
        Lugha ya sauti na aina ya tafsiri (dubbing au subtitles) hazijaainishwa
        kwenye rekodi za chanzo. SosoNet haitabashiri lugha au aina ya tafsiri
        bila ushahidi.
      </p>

      <nav aria-label="Chagua genre" className="flex gap-2 overflow-x-auto pb-2">
        {["All Movies", ...genres].map((item) => {
          const active = genre === item;
          const count =
            item === "All Movies"
              ? movies.length
              : movies.filter((movie) => movie.genres.includes(item)).length;
          return (
            <button
              key={item}
              type="button"
              onClick={() => setGenre(item)}
              aria-pressed={active}
              className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${active ? "border-accent bg-accent text-accent-contrast" : "border-border bg-surface text-text-muted hover:border-accent/60 hover:text-text"}`}
            >
              {item}{" "}
              <span className={active ? "opacity-80" : "opacity-60"}>
                {count}
              </span>
            </button>
          );
        })}
      </nav>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface px-5 py-14 text-center">
          <h2 className="font-display text-lg font-semibold text-text">
            Hakuna movie iliyopatikana
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Badilisha jina la utafutaji au chagua genre nyingine.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setGenre("All Movies");
              setSource("all");
              setSortOrder("title-asc");
            }}
            className="mt-4 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-contrast"
          >
            Ondoa filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
            {visible.map((movie) => (
              <MediaCard
                key={movie.id}
                media={toTranslatedMediaSummary(
                  movie,
                  indexById.get(movie.id) ?? 0,
                )}
                cleanPresentation
              />
            ))}
          </div>
          {visibleCount < filtered.length ? (
            <div ref={sentinelRef} className="flex justify-center py-5">
              <button
                type="button"
                onClick={loadMore}
                className="rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-text transition-colors hover:border-accent/60"
              >
                Pakia movies zaidi
              </button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
