"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Bookmark, Clapperboard, Clock, Heart, Trash2 } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { useI18n } from "@/features/i18n/I18nContext";
import { useLibrary } from "@/features/library/LibraryContext";
import type { LibraryBucket } from "@/features/library/types";
import type { SavedReelSummary } from "@/lib/reels/types";
import { buildImageUrl, formatYear } from "@/lib/format";
import { RatingBadge } from "@/components/media/RatingBadge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import { cn } from "@/lib/utils";

type LibraryTab = LibraryBucket | "reels";

function LibraryContent() {
  const { t } = useI18n();
  const { authenticated } = useAuth();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");
  const validInitial: LibraryTab =
    initialTab === "favorites" || initialTab === "history" || initialTab === "reels"
      ? initialTab
      : "watchlist";

  const [tab, setTab] = useState<LibraryTab>(validInitial);
  const [savedReels, setSavedReels] = useState<SavedReelSummary[]>([]);
  const [reelsLoading, setReelsLoading] = useState(false);
  const { hydrated, watchlist, favorites, history, removeItem, clearBucket } = useLibrary();

  useEffect(() => {
    if (!authenticated) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (!cancelled) setReelsLoading(true);
    }, 0);
    void fetch("/api/reels/saved", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { savedReels?: SavedReelSummary[] } | null) => {
        if (!cancelled) {
          setSavedReels(Array.isArray(data?.savedReels) ? data.savedReels : []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setReelsLoading(false);
      });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [authenticated]);

  const tabs: { key: LibraryTab; label: string; icon: typeof Bookmark }[] = [
    { key: "watchlist", label: t.footerWatchlist, icon: Bookmark },
    { key: "favorites", label: t.footerFavorites, icon: Heart },
    { key: "history", label: t.libraryRecentlyViewed, icon: Clock },
    { key: "reels", label: t.navReels, icon: Clapperboard },
  ];

  const itemsByTab: Record<LibraryBucket, typeof watchlist> = {
    watchlist,
    favorites,
    history,
  };

  const items = tab === "reels" ? [] : itemsByTab[tab];

  const handleRemoveSavedReel = async (reel: SavedReelSummary) => {
    try {
      const res = await fetch("/api/reels/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: reel.id,
          movieId: reel.movieId,
          mediaType: reel.mediaType,
          title: reel.title,
          year: reel.year,
          rating: reel.rating,
          posterPath: reel.posterPath,
          backdropPath: reel.backdropPath,
          href: reel.href,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { savedReels?: SavedReelSummary[] };
        setSavedReels(Array.isArray(data.savedReels) ? data.savedReels : []);
      }
    } catch {
      // Ignore transient error
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-text sm:text-3xl lg:text-4xl">
            {t.libraryTitle}
          </h1>
          <p className="mt-1 text-sm text-text-muted">{t.librarySubtitle}</p>
        </div>

        {tab !== "reels" && hydrated && items.length > 0 ? (
          <Button variant="danger" size="sm" onClick={() => clearBucket(tab)}>
            <Trash2 className="h-3.5 w-3.5" />
            {t.libraryClear} {tabs.find((item) => item.key === tab)?.label}
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map(({ key, label, icon: Icon }) => {
          const active = tab === key;
          const count =
            key === "reels"
              ? savedReels.length
              : hydrated
                ? itemsByTab[key].length
                : 0;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                "inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer",
                active
                  ? "border-accent bg-accent text-accent-contrast"
                  : "border-border bg-surface text-text-muted hover:text-text",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px]",
                  active ? "bg-black/20 text-accent-contrast" : "bg-surface-elevated text-text-muted",
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {tab === "reels" ? (
        !authenticated ? (
          <EmptyState
            title="Sign in to view saved Reels"
            description="Your favorite movie scene Reels sync across devices once you sign in."
            action={
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/account/login"
                  className="inline-flex h-10 items-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-contrast hover:bg-accent-hover"
                >
                  {t.signIn}
                </Link>
                <Link
                  href="/reels"
                  className="inline-flex h-10 items-center rounded-xl border border-border bg-surface px-5 text-sm font-semibold text-text hover:bg-surface-elevated"
                >
                  {t.navReels}
                </Link>
              </div>
            }
          />
        ) : reelsLoading ? (
          <div className="py-12 text-center text-sm text-text-muted">{t.libraryLoading}</div>
        ) : savedReels.length === 0 ? (
          <EmptyState
            title="No saved Reels yet"
            description="Tap the bookmark icon on any Movie Reel to save it here."
            action={
              <Link
                href="/reels"
                className="inline-flex h-10 items-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-contrast hover:bg-accent-hover"
              >
                Explore Reels
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {savedReels.map((reel) => {
              const poster = buildImageUrl(reel.posterPath, "w500") ?? "/images/poster-fallback.svg";
              const targetHref = `/reels?reel=${encodeURIComponent(reel.id)}`;
              return (
                <article key={reel.id} className="group flex flex-col">
                  <div className="relative aspect-[9/14] overflow-hidden rounded-2xl border border-border bg-surface-elevated">
                    <Link href={targetHref} className="block h-full w-full">
                      <Image
                        src={poster}
                        alt={reel.title}
                        fill
                        sizes="(max-width: 640px) 50vw, 20vw"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </Link>
                    <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-end p-2.5">
                      <button
                        type="button"
                        onClick={() => void handleRemoveSavedReel(reel)}
                        aria-label={`Remove saved reel: ${reel.title}`}
                        className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white hover:bg-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <Link href={targetHref} className="mt-2.5">
                    <h3 className="line-clamp-1 text-sm font-semibold text-text group-hover:text-accent">
                      {reel.title}
                    </h3>
                    <p className="text-xs text-text-muted">{reel.year}</p>
                  </Link>
                </article>
              );
            })}
          </div>
        )
      ) : !hydrated ? (
        <div className="py-12 text-center text-sm text-text-muted">{t.libraryLoading}</div>
      ) : items.length === 0 ? (
        <EmptyState
          title={t.libraryEmptyTitle}
          description={t.libraryEmptyDesc}
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/movies"
                className="inline-flex h-10 items-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-contrast hover:bg-accent-hover"
              >
                {t.browseMovies}
              </Link>
              <Link
                href="/tv"
                className="inline-flex h-10 items-center rounded-xl border border-border bg-surface px-5 text-sm font-semibold text-text hover:bg-surface-elevated"
              >
                {t.browseTvShows}
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
          {items.map((item) => {
            const poster = buildImageUrl(item.posterPath, "w500") ?? "/images/poster-fallback.svg";
            return (
              <article key={`${item.mediaType}-${item.id}`} className="group flex flex-col">
                <div className="relative aspect-[2/3] overflow-hidden rounded-2xl border border-border bg-surface-elevated">
                  <Link href={`/${item.mediaType}/${item.id}`} className="block h-full w-full">
                    <Image
                      src={poster}
                      alt={item.title}
                      fill
                      sizes="(max-width: 640px) 50vw, 20vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </Link>
                  <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-2.5">
                    <RatingBadge rating={item.rating} />
                    <button
                      type="button"
                      onClick={() => removeItem(tab, item.mediaType, item.id)}
                      aria-label={`${t.removeItemAria}: ${item.title}`}
                      className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white hover:bg-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <Link href={`/${item.mediaType}/${item.id}`} className="mt-2.5">
                  <h3 className="line-clamp-1 text-sm font-semibold text-text group-hover:text-accent">
                    {item.title}
                  </h3>
                  <p className="text-xs text-text-muted">
                    {item.mediaType === "tv" ? t.seriesBadge : t.movieBadge} • {formatYear(item.releaseDate)}
                  </p>
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function LibraryPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-text-muted">...</div>}>
      <LibraryContent />
    </Suspense>
  );
}
