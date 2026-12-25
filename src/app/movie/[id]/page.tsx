import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, Clock, Globe, Layers, Star } from "lucide-react";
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
  formatCurrency,
  formatDate,
  formatRating,
  formatRuntime,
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
  const movieId = parsePositiveInt(id);
  const provider = getMediaProvider();
  if (!movieId || !provider.isConfigured()) return { title: "Movie" };

  try {
    const movie = await provider.getMovieDetail(movieId);
    const ogImage = buildImageUrl(movie.backdropPath ?? movie.posterPath, "w1280");
    return {
      title: movie.title,
      description: movie.overview || `Details, trailers, cast, and watch info for ${movie.title}.`,
      openGraph: {
        title: movie.title,
        description: movie.overview,
        images: ogImage ? [ogImage] : undefined,
      },
    };
  } catch {
    return { title: "Movie" };
  }
}

export default async function MovieDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const movieId = parsePositiveInt(id);
  if (!movieId) notFound();

  const provider = getMediaProvider();
  if (!provider.isConfigured()) {
    return (
      <div className="py-10">
        <SetupNotice />
      </div>
    );
  }

  let movie;
  try {
    movie = await provider.getMovieDetail(movieId);
  } catch (error) {
    if (error instanceof MediaProviderError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  const backdropUrl = buildImageUrl(movie.backdropPath, "original");
  const posterUrl = buildImageUrl(movie.posterPath, "w500") ?? "/images/poster-fallback.svg";
  const trailerKey = movie.videos[0]?.key ?? null;

  return (
    <div className="space-y-12">
      <HistoryTracker media={movie} />

      {/* Backdrop Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-border bg-[#0b1019] text-white shadow-xl">
        {backdropUrl ? (
          <Image
            src={backdropUrl}
            alt={movie.title}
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
              alt={movie.title}
              fill
              priority
              sizes="256px"
              className="object-cover"
            />
          </div>

          <div className="flex flex-1 flex-col justify-end space-y-5">
            <div>
              {movie.tagline ? (
                <p className="mb-2 text-sm italic text-amber-300/90">&ldquo;{movie.tagline}&rdquo;</p>
              ) : null}
              <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">
                {movie.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-sm text-slate-200">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-semibold backdrop-blur-md">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {formatRating(movie.rating)}
                <span className="text-xs font-normal text-slate-300">
                  ({formatCompactNumber(movie.voteCount)})
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-slate-300" />
                {formatDate(movie.releaseDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-slate-300" />
                {formatRuntime(movie.runtime)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-4 w-4 text-slate-300" />
                {getLanguageName(movie.originalLanguage)}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {movie.genres.map((genre) => (
                <Link key={genre.id} href={`/movies?genre=${genre.id}`}>
                  <Badge className="border-white/20 bg-white/10 text-white hover:bg-white/20">
                    {genre.name}
                  </Badge>
                </Link>
              ))}
            </div>

            {movie.overview ? (
              <p className="max-w-3xl text-sm leading-relaxed text-slate-200/90 sm:text-base">
                {movie.overview}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <TrailerButton title={movie.title} youtubeKey={trailerKey} />
              <LibraryActionButtons media={movie} />
            </div>
          </div>
        </div>
      </section>

      {/* Facts Grid & Watch Providers */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <WatchProvidersPanel providers={movie.watchProviders} />
        </div>

        <section className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="mb-4 font-display text-lg font-bold text-text">Movie Facts</h2>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">Status</dt>
              <dd className="mt-1 font-medium text-text">{movie.status}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">Language</dt>
              <dd className="mt-1 font-medium text-text">{getLanguageName(movie.originalLanguage)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">Budget</dt>
              <dd className="mt-1 font-medium text-text">{formatCurrency(movie.budget)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">Revenue</dt>
              <dd className="mt-1 font-medium text-text">{formatCurrency(movie.revenue)}</dd>
            </div>
          </dl>

          {movie.crew.length > 0 ? (
            <div className="mt-5 border-t border-border pt-4">
              <div className="mb-2 text-xs uppercase tracking-wider text-text-muted">Key Crew</div>
              <ul className="space-y-1.5 text-sm">
                {movie.crew.slice(0, 5).map((person) => (
                  <li key={`${person.id}-${person.role}`} className="flex justify-between gap-2">
                    <Link
                      href={`/person/${person.id}`}
                      className="truncate font-medium text-text hover:text-accent"
                    >
                      {person.name}
                    </Link>
                    <span className="shrink-0 text-xs text-text-muted">{person.role}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>

      {movie.collection ? (
        <Link
          href={`/collection/${movie.collection.id}`}
          className="group relative flex items-center justify-between overflow-hidden rounded-3xl border border-border bg-surface p-6 transition-colors hover:border-accent/40 sm:p-8"
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent">
              <Layers className="h-3.5 w-3.5" />
              Part of a Collection
            </div>
            <h2 className="font-display text-2xl font-bold text-text group-hover:text-accent">
              {movie.collection.name}
            </h2>
            <p className="text-sm text-text-muted">Explore every film in this franchise →</p>
          </div>
        </Link>
      ) : null}

      <CastGrid title="Top Cast" people={movie.cast} />

      <MediaCarousel
        title="Recommendations"
        items={movie.recommendations.length > 0 ? movie.recommendations : movie.similar}
      />
    </div>
  );
}
