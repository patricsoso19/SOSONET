import Link from "next/link";
import { AlertCircle, Search as SearchIcon } from "lucide-react";
import type { Metadata } from "next";
import { RequestTitleAction } from "@/components/layout/RequestTitleAction";
import { EmptyState, SetupNotice } from "@/components/ui/States";
import { InfiniteSearchResults } from "@/features/browse/InfiniteSearchResults";
import { listPublishedManagedTitles } from "@/lib/catalog/store";
import { getServerI18n } from "@/lib/i18n/server";
import { getMediaProvider } from "@/lib/media-provider";
import { dedupeAndRankSearchResults, filterLocalCatalogByQuery } from "@/lib/search-utils";
import { searchQuerySchema } from "@/lib/security";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Search",
  description: "Search movies, TV shows, actors, and directors on SosoNet.",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { t, tmdbLanguage } = await getServerI18n();
  const sp = await searchParams;
  const pick = (key: string) => {
    const val = sp[key];
    return Array.isArray(val) ? val[0] : val;
  };

  const rawQuery = (pick("q") ?? "").trim();
  const activeType = (pick("type") ?? "all") as "all" | "movie" | "tv" | "person";

  const tabs = [
    { key: "all", label: t.all },
    { key: "movie", label: t.navMovies },
    { key: "tv", label: t.navTv },
    { key: "person", label: t.people },
  ] as const;

  const provider = getMediaProvider();
  if (!provider.isConfigured()) {
    return (
      <div className="py-10">
        <SetupNotice />
      </div>
    );
  }

  const parsed = rawQuery
    ? searchQuerySchema.safeParse({ q: rawQuery, type: activeType, page: 1 })
    : null;

  let data = null;
  let searchFailed = false;

  if (parsed && parsed.success) {
    try {
      const [remoteRes, localRes] = await Promise.allSettled([
        parsed.data.type === "all"
          ? provider.searchMulti(parsed.data.q, 1, tmdbLanguage)
          : provider.searchByType(parsed.data.type, parsed.data.q, 1, tmdbLanguage),
        listPublishedManagedTitles(),
      ]);

      if (remoteRes.status === "rejected") {
        throw remoteRes.reason;
      }

      const localMatches =
        localRes.status === "fulfilled"
          ? filterLocalCatalogByQuery(localRes.value, parsed.data.q, parsed.data.type)
          : [];

      data = {
        ...remoteRes.value,
        results: dedupeAndRankSearchResults(
          [...localMatches, ...remoteRes.value.results],
          parsed.data.q,
        ),
      };
    } catch {
      searchFailed = true;
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-bold tracking-tight text-text sm:text-3xl">
          {t.searchTitle}
        </h1>
        <form action="/search" method="GET" className="flex max-w-2xl items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <SearchIcon className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              type="search"
              name="q"
              defaultValue={rawQuery}
              placeholder={t.searchPlaceholder}
              className="h-12 w-full rounded-2xl border border-border bg-surface ps-10 pe-4 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
          </div>
          {activeType !== "all" ? (
            <input type="hidden" name="type" value={activeType} />
          ) : null}
          <button
            type="submit"
            className="h-12 shrink-0 rounded-2xl bg-accent px-5 text-sm font-semibold text-accent-contrast hover:bg-accent-hover cursor-pointer"
          >
            {t.searchButtonLabel}
          </button>
        </form>

        {rawQuery ? (
          <div className="flex flex-wrap gap-2">
            {tabs.map((tab) => {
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
          title={t.searchTitle}
          description={t.searchPrompt}
        />
      ) : searchFailed ? (
        <EmptyState
          icon={<AlertCircle className="h-6 w-6 text-amber-500" />}
          title={t.searchUnavailableTitle}
          description={t.searchUnavailableDesc}
        />
      ) : data && data.results.length === 0 ? (
        <EmptyState
          icon={<SearchIcon className="h-6 w-6" />}
          title={t.searchNoResultsTitle}
          description={`"${rawQuery}" — ${t.searchNoResultsDesc}`}
          action={<RequestTitleAction title={rawQuery} />}
        />
      ) : data ? (
        <InfiniteSearchResults
          key={`${rawQuery}:${activeType}:${tmdbLanguage}`}
          initialItems={data.results}
          initialPage={data.page}
          totalPages={data.totalPages}
          query={rawQuery}
          type={activeType}
        />
      ) : null}
    </div>
  );
}
