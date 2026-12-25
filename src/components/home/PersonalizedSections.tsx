"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MediaCarousel } from "@/components/media/MediaCarousel";
import { useAuth } from "@/features/auth/AuthContext";
import type { UserMediaEntry } from "@/lib/auth/types";
import type { MediaSummary } from "@/lib/media-provider/types";

function entryToSummary(entry: UserMediaEntry): MediaSummary {
  return {
    id: entry.id,
    mediaType: entry.mediaType,
    title: entry.title,
    originalTitle: entry.title,
    overview: "",
    posterPath: entry.posterPath,
    backdropPath: entry.backdropPath,
    releaseDate: entry.releaseDate,
    rating: entry.rating,
    voteCount: 0,
    popularity: 0,
    originalLanguage: "en",
    genreIds: entry.genreIds ?? [],
    adult: false,
    href: entry.href ?? `/${entry.mediaType}/${entry.id}`,
  };
}

interface RecommendationsResponse {
  recommended: MediaSummary[];
  becauseYouWatched: { title: string; items: MediaSummary[] } | null;
  continueWatching: UserMediaEntry[];
  watchlist: UserMediaEntry[];
  history: UserMediaEntry[];
}

export function PersonalizedSections() {
  const { authenticated, user } = useAuth();
  const [data, setData] = useState<RecommendationsResponse | null>(null);

  useEffect(() => {
    if (!authenticated || !user?.id) return;
    let cancelled = false;
    void fetch("/api/account/recommendations", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: RecommendationsResponse | null) => {
        if (!cancelled && json) setData(json);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authenticated, user?.id]);

  if (!authenticated || !user || !data) {
    return null;
  }

  const hasAny =
    data.continueWatching.length > 0 ||
    data.watchlist.length > 0 ||
    data.recommended.length > 0 ||
    (data.becauseYouWatched && data.becauseYouWatched.items.length > 0) ||
    data.history.length > 0;

  if (!hasAny) {
    return (
      <section className="rounded-2xl border border-border bg-surface p-6 text-center">
        <h2 className="font-display text-lg font-bold text-text">
          Personalize Your SosoNet Home
        </h2>
        <p className="mx-auto mt-1 max-w-lg text-sm text-text-muted">
          Choose your favorite genres and languages so we can curate tailored recommendations for{" "}
          {user.fullName}.
        </p>
        <Link
          href="/account/preferences"
          className="mt-4 inline-flex h-10 items-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-contrast hover:bg-accent-hover"
        >
          Set Preferences
        </Link>
      </section>
    );
  }

  return (
    <div className="space-y-10 border-t border-border pt-10 sm:space-y-12 sm:pt-12">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-accent">
            Personalized For {user.fullName}
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-text">
            Your SosoNet Picks
          </h2>
        </div>
        <Link
          href="/account/preferences"
          className="text-xs font-semibold text-accent hover:text-accent-hover"
        >
          Manage Preferences →
        </Link>
      </div>

      {data.continueWatching.length > 0 ? (
        <MediaCarousel
          title="Continue Watching"
          subtitle="Pick up where you left off"
          items={data.continueWatching.map(entryToSummary)}
          seeAllHref="/account#continue-watching"
        />
      ) : null}

      {data.watchlist.length > 0 ? (
        <MediaCarousel
          title="My Watchlist"
          subtitle="Titles you saved to watch next"
          items={data.watchlist.slice(0, 14).map(entryToSummary)}
          seeAllHref="/library"
        />
      ) : null}

      {data.becauseYouWatched && data.becauseYouWatched.items.length > 0 ? (
        <MediaCarousel
          title={`Because You Watched ${data.becauseYouWatched.title}`}
          items={data.becauseYouWatched.items}
        />
      ) : null}

      {data.recommended.length > 0 ? (
        <MediaCarousel
          title="Recommended For You"
          subtitle="Matched to your favorite genres and languages"
          items={data.recommended}
          seeAllHref="/account/preferences"
        />
      ) : null}

      {data.history.length > 0 ? (
        <MediaCarousel
          title="Recently Watched"
          items={data.history.slice(0, 14).map(entryToSummary)}
          seeAllHref="/library?tab=history"
        />
      ) : null}
    </div>
  );
}
