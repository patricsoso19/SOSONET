"use client";

import Link from "next/link";
import { ChevronDown, Download, Layers, PlayCircle } from "lucide-react";
import { useI18n } from "@/features/i18n/I18nContext";
import type { SeasonSummary } from "@/lib/media-provider/types";

export function SeriesActions({
  tvId,
  title,
  seasons,
}: {
  tvId: number;
  title: string;
  seasons: SeasonSummary[];
}) {
  const { t } = useI18n();

  // Prefer regular seasons (seasonNumber >= 1); fall back to all listed seasons if only specials exist.
  const regularSeasons = seasons.filter((s) => s.seasonNumber >= 1);
  const selectable = regularSeasons.length > 0 ? regularSeasons : seasons;
  const isSingleSeason = selectable.length === 1;
  const singleSeason = isSingleSeason ? selectable[0]! : null;

  const scrollToSeasons = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const el = document.getElementById("seasons");
    if (el) {
      e.preventDefault();
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.focus({ preventScroll: true });
    }
  };

  if (selectable.length === 0) {
    return (
      <section
        aria-label={`${t.watchAndDownload} — ${title}`}
        className="rounded-2xl border border-border bg-surface p-5 sm:p-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold uppercase tracking-tight text-text sm:text-xl">
              {t.watchAndDownload}
            </h2>
            <p className="text-xs text-text-muted sm:text-sm">{t.noEpisodesYetDesc}</p>
          </div>
          <span className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-surface-elevated px-5 text-xs font-bold uppercase tracking-wider text-text-muted">
            <Layers className="h-4 w-4 text-accent" aria-hidden="true" />
            {t.comingSoon}
          </span>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={`${t.watchAndDownload} — ${title}`}
      className="rounded-2xl border border-border bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold uppercase tracking-tight text-text sm:text-xl">
            {t.watchAndDownload}
          </h2>
          <p className="text-xs text-text-muted sm:text-sm">
            {isSingleSeason ? t.seriesWatchHelperSingle : t.seriesWatchHelperMulti}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isSingleSeason && singleSeason ? (
            <>
              <Link
                href={`/tv/${tvId}/season/${singleSeason.seasonNumber}?intent=watch`}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-accent px-6 text-sm font-bold uppercase tracking-wide text-accent-contrast shadow-md transition-colors hover:bg-accent-hover"
              >
                <PlayCircle className="h-5 w-5" aria-hidden="true" />
                {t.watchNow}
              </Link>
              <Link
                href={`/tv/${tvId}/season/${singleSeason.seasonNumber}?intent=download`}
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-accent/60 bg-accent/10 px-6 text-sm font-bold uppercase tracking-wide text-accent transition-colors hover:bg-accent hover:text-accent-contrast"
              >
                <Download className="h-5 w-5" aria-hidden="true" />
                {t.downloadSeries}
              </Link>
            </>
          ) : (
            <>
              <a
                href="#seasons"
                onClick={scrollToSeasons}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-accent px-6 text-sm font-bold uppercase tracking-wide text-accent-contrast shadow-md transition-colors hover:bg-accent-hover"
              >
                <PlayCircle className="h-5 w-5" aria-hidden="true" />
                <span>{t.watchNow}</span>
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href="#seasons"
                onClick={scrollToSeasons}
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-accent/60 bg-accent/10 px-6 text-sm font-bold uppercase tracking-wide text-accent transition-colors hover:bg-accent hover:text-accent-contrast"
              >
                <Download className="h-5 w-5" aria-hidden="true" />
                <span>{t.downloadSeries}</span>
              </a>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
