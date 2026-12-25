"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Bookmark, Clock, Heart, Trash2 } from "lucide-react";
import { useLibrary } from "@/features/library/LibraryContext";
import type { LibraryBucket } from "@/features/library/types";
import { buildImageUrl, formatYear } from "@/lib/format";
import { RatingBadge } from "@/components/media/RatingBadge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import { cn } from "@/lib/utils";

const TABS: { key: LibraryBucket; label: string; icon: typeof Bookmark }[] = [
  { key: "watchlist", label: "Watchlist", icon: Bookmark },
  { key: "favorites", label: "Favorites", icon: Heart },
  { key: "history", label: "Recently Viewed", icon: Clock },
];

function LibraryContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");
  const validInitial: LibraryBucket =
    initialTab === "favorites" || initialTab === "history" ? initialTab : "watchlist";

  const [tab, setTab] = useState<LibraryBucket>(validInitial);
  const { hydrated, watchlist, favorites, history, removeItem, clearBucket } = useLibrary();

  const itemsByTab: Record<LibraryBucket, typeof watchlist> = {
    watchlist,
    favorites,
    history,
  };

  const items = itemsByTab[tab];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-text sm:text-4xl">
            My Library
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Saved locally on this device — architected for seamless cloud sync in Phase 2.
          </p>
        </div>

        {hydrated && items.length > 0 ? (
          <Button variant="danger" size="sm" onClick={() => clearBucket(tab)}>
            <Trash2 className="h-3.5 w-3.5" />
            Clear {TABS.find((t) => t.key === tab)?.label}
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map(({ key, label, icon: Icon }) => {
          const active = tab === key;
          const count = hydrated ? itemsByTab[key].length : 0;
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
              <Icon className="h-4 w-4" />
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

      {!hydrated ? (
        <div className="py-12 text-center text-sm text-text-muted">Loading your library...</div>
      ) : items.length === 0 ? (
        <EmptyState
          title={`Your ${TABS.find((t) => t.key === tab)?.label.toLowerCase()} is empty`}
          description="Explore trending movies and TV shows to bookmark titles you want to track."
          action={
            <Link
              href="/movies"
              className="inline-flex h-10 items-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-contrast hover:bg-accent-hover"
            >
              Browse Movies
            </Link>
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
                      aria-label={`Remove ${item.title}`}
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
                    {item.mediaType === "tv" ? "TV" : "Movie"} • {formatYear(item.releaseDate)}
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
    <Suspense fallback={<div className="py-12 text-center text-sm text-text-muted">Loading...</div>}>
      <LibraryContent />
    </Suspense>
  );
}
