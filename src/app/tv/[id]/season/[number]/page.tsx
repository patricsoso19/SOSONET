import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Clock, Star } from "lucide-react";
import { EmptyState, SetupNotice } from "@/components/ui/States";
import { buildImageUrl, formatDate, formatRating, formatRuntime } from "@/lib/format";
import { getMediaProvider, MediaProviderError } from "@/lib/media-provider";
import { parsePositiveInt } from "@/lib/security";

export const revalidate = 21600;

export const metadata: Metadata = {
  title: "Season Episodes",
};

export default async function SeasonDetailPage({
  params,
}: {
  params: Promise<{ id: string; number: string }>;
}) {
  const { id, number } = await params;
  const tvId = parsePositiveInt(id);
  const seasonNumber = /^\d+$/.test(number) ? Number.parseInt(number, 10) : null;
  if (!tvId || seasonNumber === null || seasonNumber < 0) notFound();

  const provider = getMediaProvider();
  if (!provider.isConfigured()) {
    return (
      <div className="py-10">
        <SetupNotice />
      </div>
    );
  }

  let season;
  try {
    season = await provider.getTvSeasonDetail(tvId, seasonNumber);
  } catch (error) {
    if (error instanceof MediaProviderError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  const posterUrl = buildImageUrl(season.posterPath, "w342") ?? "/images/poster-fallback.svg";

  return (
    <div className="space-y-8">
      <Link
        href={`/tv/${tvId}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-text-muted hover:text-accent"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Series
      </Link>

      <header className="flex flex-col gap-6 rounded-3xl border border-border bg-surface p-6 sm:flex-row sm:p-8">
        <div className="relative mx-auto aspect-[2/3] w-36 shrink-0 overflow-hidden rounded-2xl bg-surface-elevated sm:mx-0">
          <Image src={posterUrl} alt={season.name} fill sizes="144px" className="object-cover" />
        </div>
        <div className="flex flex-col justify-center space-y-3">
          <h1 className="font-display text-3xl font-bold text-text">{season.name}</h1>
          <p className="text-sm text-text-muted">
            {formatDate(season.airDate)} • {season.episodes.length} episodes
          </p>
          {season.overview ? (
            <p className="max-w-3xl text-sm leading-relaxed text-text-muted">{season.overview}</p>
          ) : null}
        </div>
      </header>

      {season.episodes.length === 0 ? (
        <EmptyState
          title="No episodes listed yet"
          description="Episode information will appear here once announced."
        />
      ) : (
        <div className="space-y-4">
          {season.episodes.map((ep) => {
            const stillUrl = buildImageUrl(ep.stillPath, "w780");
            return (
              <article
                key={ep.id}
                className="flex flex-col gap-4 overflow-hidden rounded-2xl border border-border bg-surface p-4 sm:flex-row"
              >
                <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-surface-elevated sm:w-64">
                  {stillUrl ? (
                    <Image
                      src={stillUrl}
                      alt={ep.name}
                      fill
                      sizes="(max-width: 640px) 100vw, 256px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-text-muted">
                      EP {ep.episodeNumber}
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-center space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-bold text-text">
                      <span className="mr-2 text-accent">E{ep.episodeNumber}</span>
                      {ep.name}
                    </h2>
                    {ep.rating > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-surface-elevated px-2 py-0.5 text-xs font-semibold text-text">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {formatRating(ep.rating)}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDate(ep.airDate)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatRuntime(ep.runtime)}
                    </span>
                  </div>
                  {ep.overview ? (
                    <p className="text-sm leading-relaxed text-text-muted">{ep.overview}</p>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
