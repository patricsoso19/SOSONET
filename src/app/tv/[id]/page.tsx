import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, Globe, Layers, Star, Tv } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { SetupNotice } from "@/components/ui/States";
import { LibraryActionButtons } from "@/components/media/LibraryActionButtons";
import { MediaCarousel } from "@/components/media/MediaCarousel";
import { CastGrid } from "@/features/details/CastGrid";
import { TrailerButton } from "@/features/details/TrailerButton";
import { WatchProvidersPanel } from "@/features/details/WatchProvidersPanel";
import { HistoryTracker } from "@/features/library/HistoryTracker";
import {
  buildImageUrl,
  formatCompactNumber,
  formatDate,
  formatRating,
  formatYear,
  getLanguageName,
} from "@/lib/format";
import { getMediaProvider, MediaProviderError } from "@/lib/media-provider";
import { parsePositiveInt } from "@/lib/security";

export const revalidate = 21600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const tvId = parsePositiveInt(id);
  const provider = getMediaProvider();
  if (!tvId || !provider.isConfigured()) return { title: "TV Show" };

  try {
    const show = await provider.getTvDetail(tvId);
    const ogImage = buildImageUrl(show.backdropPath ?? show.posterPath, "w1280");
    return {
      title: show.title,
      description: show.overview || `Seasons, episodes, cast, and watch info for ${show.title}.`,
      openGraph: {
        title: show.title,
        description: show.overview,
        images: ogImage ? [ogImage] : undefined,
      },
    };
  } catch {
    return { title: "TV Show" };
  }
}

export default async function TvDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tvId = parsePositiveInt(id);
  if (!tvId) notFound();

  const provider = getMediaProvider();
  if (!provider.isConfigured()) {
    return (
      <div className="py-10">
        <SetupNotice />
      </div>
    );
  }

  let show;
  try {
    show = await provider.getTvDetail(tvId);
  } catch (error) {
    if (error instanceof MediaProviderError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  const backdropUrl = buildImageUrl(show.backdropPath, "original");
  const posterUrl = buildImageUrl(show.posterPath, "w500") ?? "/images/poster-fallback.svg";
  const trailerKey = show.videos[0]?.key ?? null;

  return (
    <div className="space-y-12">
      <HistoryTracker media={show} />

      <section className="relative overflow-hidden rounded-3xl border border-border bg-[#0b1019] text-white shadow-xl">
        {backdropUrl ? (
          <Image
            src={backdropUrl}
            alt={show.title}
            fill
            priority
            sizes="(max-width: 1280px) 100vw, 1280px"
            className="object-cover object-center opacity-40"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-[#090c12] via-[#090c12]/80 to-[#090c12]/40" />

        <div className="relative flex flex-col gap-8 p-6 sm:flex-row sm:p-10">
          <div className="relative mx-auto aspect-[2/3] w-52 shrink-0 overflow-hidden rounded-2xl border border-white/15 shadow-2xl sm:mx-0 sm:w-64">
            <Image
              src={posterUrl}
              alt={show.title}
              fill
              priority
              sizes="256px"
              className="object-cover"
            />
          </div>

          <div className="flex flex-1 flex-col justify-end space-y-5">
            <div>
              {show.tagline ? (
                <p className="mb-2 text-sm italic text-amber-300/90">&ldquo;{show.tagline}&rdquo;</p>
              ) : null}
              <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">
                {show.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-sm text-slate-200">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-semibold backdrop-blur-md">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {formatRating(show.rating)}
                <span className="text-xs font-normal text-slate-300">
                  ({formatCompactNumber(show.voteCount)})
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-slate-300" />
                {formatDate(show.releaseDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-slate-300" />
                {show.numberOfSeasons} {show.numberOfSeasons === 1 ? "Season" : "Seasons"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Tv className="h-4 w-4 text-slate-300" />
                {show.numberOfEpisodes} Episodes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-4 w-4 text-slate-300" />
                {getLanguageName(show.originalLanguage)}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {show.genres.map((genre) => (
                <Link key={genre.id} href={`/tv?genre=${genre.id}`}>
                  <Badge className="border-white/20 bg-white/10 text-white hover:bg-white/20">
                    {genre.name}
                  </Badge>
                </Link>
              ))}
            </div>

            {show.overview ? (
              <p className="max-w-3xl text-sm leading-relaxed text-slate-200/90 sm:text-base">
                {show.overview}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <TrailerButton title={show.title} youtubeKey={trailerKey} />
              <LibraryActionButtons media={show} />
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <WatchProvidersPanel providers={show.watchProviders} />
        </div>

        <section className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="mb-4 font-display text-lg font-bold text-text">Series Info</h2>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">Status</dt>
              <dd className="mt-1 font-medium text-text">{show.status}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">Last Aired</dt>
              <dd className="mt-1 font-medium text-text">{formatDate(show.lastAirDate)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">Networks</dt>
              <dd className="mt-1 font-medium text-text">
                {show.networks.map((n) => n.name).join(", ") || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">Language</dt>
              <dd className="mt-1 font-medium text-text">{getLanguageName(show.originalLanguage)}</dd>
            </div>
          </dl>

          {show.creators.length > 0 ? (
            <div className="mt-5 border-t border-border pt-4">
              <div className="mb-2 text-xs uppercase tracking-wider text-text-muted">Created By</div>
              <div className="flex flex-wrap gap-2">
                {show.creators.map((creator) => (
                  <Link
                    key={creator.id}
                    href={`/person/${creator.id}`}
                    className="rounded-lg bg-surface-elevated px-2.5 py-1 text-xs font-medium text-text hover:text-accent"
                  >
                    {creator.name}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Seasons Browser */}
      {show.seasons.length > 0 ? (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-text sm:text-2xl">Seasons</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {show.seasons.map((season) => {
              const sPoster = buildImageUrl(season.posterPath, "w342") ?? "/images/poster-fallback.svg";
              return (
                <Link
                  key={season.id}
                  href={`/tv/${show.id}/season/${season.seasonNumber}`}
                  className="group flex gap-4 overflow-hidden rounded-2xl border border-border bg-surface p-3 transition-colors hover:border-accent/40"
                >
                  <div className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl bg-surface-elevated">
                    <Image src={sPoster} alt={season.name} fill sizes="80px" className="object-cover" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-center">
                    <h3 className="truncate font-display text-base font-bold text-text group-hover:text-accent">
                      {season.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-text-muted">
                      {formatYear(season.airDate)} • {season.episodeCount} episodes
                    </p>
                    {season.overview ? (
                      <p className="mt-2 line-clamp-2 text-xs text-text-muted">{season.overview}</p>
                    ) : null}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      <CastGrid title="Series Cast" people={show.cast} />

      <MediaCarousel
        title="More Like This"
        items={show.recommendations.length > 0 ? show.recommendations : show.similar}
      />
    </div>
  );
}
