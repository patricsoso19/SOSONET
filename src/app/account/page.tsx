import { redirect } from "next/navigation";
import Link from "next/link";
import { Bookmark, CheckCircle2, Clock, Heart, PlayCircle, Settings, ShieldAlert, Sliders } from "lucide-react";
import { MediaCarousel } from "@/components/media/MediaCarousel";
import { getServerSessionUser } from "@/lib/auth/session";
import { toPublicUserProfile, type UserMediaEntry } from "@/lib/auth/types";
import { getUserSavedReels } from "@/lib/reels/store";
import type { MediaSummary } from "@/lib/media-provider/types";

export const dynamic = "force-dynamic";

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

export default async function AccountProfilePage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/account/login");
  }

  const profile = toPublicUserProfile(user);
  const savedReels = await getUserSavedReels(user.id);
  const continueWatching = user.history.filter(
    (item) => !item.completed && (item.progressPercent ?? 0) > 0 && (item.progressPercent ?? 0) < 95,
  );
  const completed = user.history.filter((item) => Boolean(item.completed));

  return (
    <div className="space-y-10">
      <section className="flex flex-col justify-between gap-6 rounded-2xl border border-border bg-surface p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight text-text sm:text-3xl">
              {profile.fullName}
            </h1>
            {profile.emailVerified || profile.phoneVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-500">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-500">
                <ShieldAlert className="h-3.5 w-3.5" />
                Email not verified yet
              </span>
            )}
          </div>
          <p className="text-sm text-text-muted">
            {profile.email ?? profile.phone ?? "SosoNet Member"}
            {profile.linkedProviders.length > 0
              ? ` · Linked: ${profile.linkedProviders.join(", ")}`
              : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/account/preferences"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-bg px-4 text-sm font-semibold text-text hover:border-accent/50 hover:text-accent"
          >
            <Sliders className="h-4 w-4" />
            Preferences
          </Link>
          <Link
            href="/account/settings"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-contrast hover:bg-accent-hover"
          >
            <Settings className="h-4 w-4" />
            Account Settings
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Link
          href="/library"
          className="rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-accent/50"
        >
          <Bookmark className="h-5 w-5 text-accent" />
          <p className="mt-3 font-display text-2xl font-bold text-text">{profile.counts.watchlist}</p>
          <p className="text-xs text-text-muted">Watchlist</p>
        </Link>
        <Link
          href="/library?tab=favorites"
          className="rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-accent/50"
        >
          <Heart className="h-5 w-5 text-accent" />
          <p className="mt-3 font-display text-2xl font-bold text-text">{profile.counts.favorites}</p>
          <p className="text-xs text-text-muted">Favorites</p>
        </Link>
        <a
          href="#continue-watching"
          className="rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-accent/50"
        >
          <PlayCircle className="h-5 w-5 text-accent" />
          <p className="mt-3 font-display text-2xl font-bold text-text">
            {profile.counts.continueWatching}
          </p>
          <p className="text-xs text-text-muted">Continue Watching</p>
        </a>
        <Link
          href="/library?tab=history"
          className="rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-accent/50"
        >
          <Clock className="h-5 w-5 text-accent" />
          <p className="mt-3 font-display text-2xl font-bold text-text">{profile.counts.history}</p>
          <p className="text-xs text-text-muted">Viewing History</p>
        </Link>
      </section>

      <div id="continue-watching" className="scroll-mt-24">
        {continueWatching.length > 0 ? (
          <MediaCarousel
            title="Continue Watching"
            subtitle="Pick up right where you paused"
            items={continueWatching.map(entryToSummary)}
          />
        ) : null}
      </div>

      {user.watchlist.length > 0 ? (
        <MediaCarousel
          title="My Watchlist"
          items={user.watchlist.slice(0, 14).map(entryToSummary)}
          seeAllHref="/library"
        />
      ) : null}

      {savedReels.length > 0 ? (
        <MediaCarousel
          title="Saved Reels"
          subtitle="Short vertical videos you bookmarked from SosoNet Reels"
          items={savedReels.map((r, idx) => ({
            id: r.movieId > 0 ? r.movieId : 900_000_000 + idx,
            mediaType: r.mediaType,
            title: r.title,
            originalTitle: r.title,
            overview: "",
            posterPath: r.posterPath,
            backdropPath: r.backdropPath,
            releaseDate: r.year !== "TBA" ? `${r.year}-01-01` : null,
            rating: r.rating,
            voteCount: 0,
            popularity: 0,
            originalLanguage: "en",
            genreIds: [],
            adult: false,
            href: r.href,
            badgeLabel: "Reel",
          }))}
          seeAllHref="/reels"
        />
      ) : null}

      {user.history.length > 0 ? (
        <MediaCarousel
          title="Recently Viewed & Watched"
          items={user.history.slice(0, 14).map(entryToSummary)}
          seeAllHref="/library?tab=history"
        />
      ) : null}

      {completed.length > 0 ? (
        <MediaCarousel
          title="Completed"
          items={completed.slice(0, 14).map(entryToSummary)}
        />
      ) : null}

      {user.searchHistory.length > 0 ? (
        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="mb-3 font-display text-lg font-bold text-text">Recent Searches</h2>
          <div className="flex flex-wrap gap-2">
            {user.searchHistory.slice(0, 12).map((entry) => (
              <Link
                key={entry.query}
                href={`/search?q=${encodeURIComponent(entry.query)}`}
                className="rounded-full border border-border bg-bg px-3 py-1 text-xs font-medium text-text-muted hover:border-accent/50 hover:text-accent"
              >
                {entry.query}
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
