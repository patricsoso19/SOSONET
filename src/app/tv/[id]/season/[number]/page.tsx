import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Clock, Layers, Star } from "lucide-react";
import { EmptyState, SetupNotice } from "@/components/ui/States";
import { EpisodeActions } from "@/features/details/EpisodeActions";
import { buildImageUrl, formatDate, formatRating, formatRuntime, isTmdbImageUrl } from "@/lib/format";
import { getServerI18n } from "@/lib/i18n/server";
import { getMediaProvider, MediaProviderError } from "@/lib/media-provider";
import { parsePositiveInt } from "@/lib/security";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; number: string }>;
}): Promise<Metadata> {
  const { id, number } = await params;
  const tvId = parsePositiveInt(id);
  const seasonNumber = /^\d+$/.test(number) ? Number.parseInt(number, 10) : null;
  const provider = getMediaProvider();
  if (!tvId || seasonNumber === null || !provider.isConfigured()) {
    return { title: "Season Episodes" };
  }
  const { tmdbLanguage } = await getServerI18n();
  try {
    const [show, season] = await Promise.all([
      provider.getTvDetail(tvId, undefined, tmdbLanguage),
      provider.getTvSeasonDetail(tvId, seasonNumber, tmdbLanguage),
    ]);
    return {
      title: `${show.title} — ${season.name}`,
      description: season.overview || show.overview || undefined,
    };
  } catch {
    return { title: "Season Episodes" };
  }
}

export default async function SeasonDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; number: string }>;
  searchParams: Promise<{ intent?: string }>;
}) {
  const { id, number } = await params;
  const sp = await searchParams;
  const intent = sp.intent === "watch" || sp.intent === "download" ? sp.intent : null;

  const tvId = parsePositiveInt(id);
  const seasonNumber = /^\d+$/.test(number) ? Number.parseInt(number, 10) : null;
  if (!tvId || seasonNumber === null || seasonNumber < 0) notFound();

  const { t, tmdbLanguage } = await getServerI18n();
  const provider = getMediaProvider();
  if (!provider.isConfigured()) {
    return (
      <div className="py-10">
        <SetupNotice />
      </div>
    );
  }

  let show;
  let season;
  try {
    [show, season] = await Promise.all([
      provider.getTvDetail(tvId, undefined, tmdbLanguage),
      provider.getTvSeasonDetail(tvId, seasonNumber, tmdbLanguage),
    ]);
  } catch (error) {
    if (error instanceof MediaProviderError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  const posterUrl =
    buildImageUrl(season.posterPath ?? show.posterPath, "w342") ?? "/images/poster-fallback.svg";

  return (
    <div className="space-y-7 sm:space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/tv/${tvId}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-muted transition-colors hover:text-accent"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          <span>
            {t.backToSeries} · {show.title}
          </span>
        </Link>
      </div>

      {/* Season Header */}
      <header className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:gap-6 sm:p-7">
        <div className="relative mx-auto aspect-[2/3] w-32 shrink-0 overflow-hidden rounded-xl border border-border bg-surface-elevated sm:mx-0 sm:w-40">
          <Image
            src={posterUrl}
            alt={`${show.title} — ${season.name}`}
            fill
            unoptimized={!isTmdbImageUrl(posterUrl)}
            sizes="160px"
            className="object-cover"
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center space-y-2.5">
          <div className="inline-flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-accent">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {t.seasonSingular} {season.seasonNumber}
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold text-text sm:text-3xl lg:text-4xl">
            {season.name}
          </h1>
          <p className="text-sm text-text-muted">
            {show.title} • {formatDate(season.airDate)} • {season.episodes.length}{" "}
            {season.episodes.length === 1 ? t.episodeSingular : t.episodePlural}
          </p>
          {season.overview ? (
            <p className="max-w-3xl text-sm leading-relaxed text-text-muted">{season.overview}</p>
          ) : null}
        </div>
      </header>

      {/* Season Switcher */}
      {show.seasons.length > 1 ? (
        <nav aria-label={t.selectSeasonLabel} className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
            {t.selectSeasonLabel}
          </p>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {show.seasons.map((s) => {
              const active = s.seasonNumber === season.seasonNumber;
              return (
                <Link
                  key={s.id}
                  href={`/tv/${tvId}/season/${s.seasonNumber}${intent ? `?intent=${intent}` : ""}`}
                  className={cn(
                    "shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors",
                    active
                      ? "border-accent bg-accent text-accent-contrast"
                      : "border-border bg-surface text-text-muted hover:border-accent/50 hover:text-text",
                  )}
                >
                  {s.name}
                </Link>
              );
            })}
          </div>
        </nav>
      ) : null}

      {/* Episode List */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-tight text-text sm:text-xl">
          <span className="h-5 w-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
          <span>{t.episodesTitle}</span>
          <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-bold text-accent">
            {season.episodes.length}
          </span>
        </h2>

        {season.episodes.length === 0 ? (
          <EmptyState title={t.noEpisodesYetTitle} description={t.noEpisodesYetDesc} />
        ) : (
          <div className="space-y-4">
            {season.episodes.map((ep) => {
              const stillUrl = buildImageUrl(ep.stillPath, "w780");
              return (
                <article
                  key={ep.id}
                  className="flex flex-col gap-4 overflow-hidden rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-accent/40 sm:flex-row sm:gap-5"
                >
                  <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-surface-elevated sm:w-60 lg:w-72">
                    {stillUrl ? (
                      <Image
                        src={stillUrl}
                        alt={ep.name}
                        fill
                        unoptimized={!isTmdbImageUrl(stillUrl)}
                        sizes="(max-width: 640px) 100vw, 288px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-sm font-bold text-text-muted">
                        EP {ep.episodeNumber}
                      </div>
                    )}
                    <span className="absolute bottom-2 start-2 rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm">
                      E{ep.episodeNumber}
                    </span>
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h3 className="font-display text-base font-bold text-text sm:text-lg">
                          <span className="me-2 text-accent">
                            {t.episodeSingular} {ep.episodeNumber}
                          </span>
                          {ep.name}
                        </h3>
                        {ep.rating > 0 ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-surface-elevated px-2 py-0.5 text-xs font-semibold text-text">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {formatRating(ep.rating)}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatDate(ep.airDate)}
                        </span>
                        {ep.runtime ? (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            {formatRuntime(ep.runtime)}
                          </span>
                        ) : null}
                      </div>

                      {ep.overview ? (
                        <p className="text-sm leading-relaxed text-text-muted">{ep.overview}</p>
                      ) : null}
                    </div>

                    <EpisodeActions
                      seriesTitle={show.title}
                      seasonNumber={season.seasonNumber}
                      episodeNumber={ep.episodeNumber}
                      episodeName={ep.name}
                      highlightIntent={intent}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
