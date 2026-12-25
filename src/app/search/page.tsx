import Image from "next/image";
import Link from "next/link";
import { Search as SearchIcon, User } from "lucide-react";
import type { Metadata } from "next";
import { MediaCard } from "@/components/media/MediaCard";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState, SetupNotice } from "@/components/ui/States";
import { getMediaProvider, type PersonSummary, type MediaSummary } from "@/lib/media-provider";
import { buildImageUrl } from "@/lib/format";
import { searchQuerySchema } from "@/lib/security";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Search",
  description: "Search movies, TV shows, actors, and directors on SOSONET.",
};

const TABS = [
  { key: "all", label: "All" },
  { key: "movie", label: "Movies" },
  { key: "tv", label: "TV Shows" },
  { key: "person", label: "People" },
] as const;

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const pick = (key: string) => {
    const val = sp[key];
    return Array.isArray(val) ? val[0] : val;
  };

  const rawQuery = (pick("q") ?? "").trim();
  const activeType = (pick("type") ?? "all") as "all" | "movie" | "tv" | "person";
  const page = pick("page") ?? "1";

  const provider = getMediaProvider();
  if (!provider.isConfigured()) {
    return (
      <div className="py-10">
        <SetupNotice />
      </div>
    );
  }

  const parsed = rawQuery
    ? searchQuerySchema.safeParse({ q: rawQuery, type: activeType, page })
    : null;

  const data =
    parsed && parsed.success
      ? parsed.data.type === "all"
        ? await provider.searchMulti(parsed.data.q, parsed.data.page)
        : await provider.searchByType(parsed.data.type, parsed.data.q, parsed.data.page)
      : null;

  const mediaResults = (data?.results ?? []).filter(
    (item): item is MediaSummary => item.mediaType === "movie" || item.mediaType === "tv",
  );
  const personResults = (data?.results ?? []).filter(
    (item): item is PersonSummary => item.mediaType === "person",
  );

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h1 className="font-display text-3xl font-bold tracking-tight text-text">Search</h1>
        <form action="/search" method="GET" className="flex max-w-2xl items-center gap-2">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              type="search"
              name="q"
              defaultValue={rawQuery}
              placeholder="Search movies, TV shows, people..."
              className="h-12 w-full rounded-2xl border border-border bg-surface pl-11 pr-4 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
          </div>
          {activeType !== "all" ? (
            <input type="hidden" name="type" value={activeType} />
          ) : null}
          <button
            type="submit"
            className="h-12 rounded-2xl bg-accent px-5 text-sm font-semibold text-accent-contrast hover:bg-accent-hover cursor-pointer"
          >
            Search
          </button>
        </form>

        {rawQuery ? (
          <div className="flex flex-wrap gap-2">
            {TABS.map((tab) => {
              const selected = activeType === tab.key;
              return (
                <Link
                  key={tab.key}
                  href={`/search?q=${encodeURIComponent(rawQuery)}&type=${tab.key}`}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                    selected
                      ? "border-accent bg-accent text-accent-contrast"
                      : "border-border bg-surface text-text-muted hover:text-text",
                  )}
                >
                  {tab.label}
                </Link>
              );
            })}
          </div>
        ) : null}
      </div>

      {!rawQuery ? (
        <EmptyState
          icon={<SearchIcon className="h-6 w-6" />}
          title="Start searching SOSONET"
          description="Find movies, TV series, actors, directors, and franchises — or press Ctrl/Cmd+K from anywhere."
        />
      ) : data && data.results.length === 0 ? (
        <EmptyState
          icon={<SearchIcon className="h-6 w-6" />}
          title={`No results for "${rawQuery}"`}
          description="Check the spelling or try a broader search term."
        />
      ) : data ? (
        <div className="space-y-10">
          {mediaResults.length > 0 ? (
            <section className="space-y-4">
              <h2 className="font-display text-lg font-bold text-text">
                Titles ({mediaResults.length})
              </h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {mediaResults.map((media) => (
                  <MediaCard key={`${media.mediaType}-${media.id}`} media={media} />
                ))}
              </div>
            </section>
          ) : null}

          {personResults.length > 0 ? (
            <section className="space-y-4">
              <h2 className="font-display text-lg font-bold text-text">
                People ({personResults.length})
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

          <Pagination
            basePath="/search"
            currentPage={data.page}
            totalPages={data.totalPages}
            query={{ q: rawQuery, type: activeType }}
          />
        </div>
      ) : null}
    </div>
  );
}
