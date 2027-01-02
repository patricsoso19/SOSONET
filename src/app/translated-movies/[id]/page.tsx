import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Clapperboard,
  Globe2,
  UserRound,
} from "lucide-react";
import {
  getTranslatedMovieById,
  getTranslatedMoviePoster,
} from "@/lib/translated-movies";

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const movie = getTranslatedMovieById(decodeURIComponent(id));
  return { title: movie?.title ?? "Movie haijapatikana" };
}

export default async function TranslatedMovieDetailPage({
  params,
}: PageProps) {
  const { id } = await params;
  const movie = getTranslatedMovieById(decodeURIComponent(id));
  if (!movie) notFound();

  return (
    <article className="mx-auto max-w-5xl space-y-6">
      <Link
        href="/translated-movies"
        className="inline-flex items-center gap-2 text-sm font-semibold text-text-muted transition-colors hover:text-accent"
      >
        <ArrowLeft className="h-4 w-4" />
        Rudi kwenye Movies za Kutafsiriwa
      </Link>
      <div className="grid gap-6 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-8 sm:p-7">
        <div className="relative mx-auto aspect-[2/3] w-full max-w-[220px] overflow-hidden rounded-xl border border-border bg-surface-elevated">
          <Image
            src={getTranslatedMoviePoster(movie)}
            alt={movie.title}
            fill
            unoptimized
            sizes="(max-width: 640px) 70vw, 220px"
            className="object-contain"
            priority
          />
        </div>
        <div className="flex min-w-0 flex-col justify-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">
            Movies za Kutafsiriwa
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-text sm:text-4xl">
            {movie.title}
          </h1>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-text-muted">
            {movie.releaseYear ? (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" />
                {movie.releaseYear}
              </span>
            ) : null}
            {movie.country ? (
              <span className="inline-flex items-center gap-1.5">
                <Globe2 className="h-4 w-4" />
                {movie.country}
              </span>
            ) : null}
            {movie.director ? (
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="h-4 w-4" />
                {movie.director}
              </span>
            ) : null}
            {movie.runtime ? (
              <span className="inline-flex items-center gap-1.5">
                <Clapperboard className="h-4 w-4" />
                {movie.runtime}
              </span>
            ) : null}
          </div>
          {movie.genres.length ? (
            <div className="mt-5 flex flex-wrap gap-2">
              {movie.genres.map((genre) => (
                <span
                  key={genre}
                  className="rounded-full border border-border bg-surface-elevated px-3 py-1 text-xs font-medium text-text-muted"
                >
                  {genre === "Other" ? "Other / Haijathibitishwa" : genre}
                </span>
              ))}
            </div>
          ) : null}
          <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-text-muted">
            {movie.description || "Maelezo ya filamu hii bado hayajapatikana."}
          </p>
          {movie.cast ? (
            <p className="mt-4 text-sm text-text-muted">
              <strong className="text-text">Cast:</strong> {movie.cast}
            </p>
          ) : null}
          <div className="mt-5 rounded-xl border border-border bg-surface-elevated px-3.5 py-3 text-xs leading-relaxed text-text-muted">
            Genre, lugha ya sauti na aina ya tafsiri (dubbing au subtitles)
            hazijathibitishwa na chanzo cha katalogi.
          </div>
          <p className="mt-5 text-xs text-text-muted">
            Chanzo cha katalogi:{" "}
            {movie.source === "castilla" ? "Castilla Movies" : "SwahiliCinema"}
          </p>
          <p className="mt-1 text-xs text-text-muted">
            Viungo vya kuangalia au kupakua havijaongezwa kwa sababu viungo vya
            awali havijathibitishwa kuwa bado vinafanya kazi.
          </p>
        </div>
      </div>
    </article>
  );
}
