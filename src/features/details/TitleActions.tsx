"use client";

import { useEffect, useState } from "react";
import { Clock, Download, PlayCircle } from "lucide-react";
import { useI18n } from "@/features/i18n/I18nContext";
import { isSafeMovieActionUrl } from "@/lib/security";

export function TitleActions({
  title,
  mediaType,
  watchNowUrl,
  mediaAssetId = null,
  youtubeVideoId = null,
}: {
  title: string;
  mediaType: "movie" | "tv";
  watchNowUrl: string | null;
  mediaAssetId?: string | null;
  youtubeVideoId?: string | null;
}) {
  const { t } = useI18n();
  const [highlighted, setHighlighted] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("intent") === "download" || window.location.hash === "#watch-download") {
      const startTimer = window.setTimeout(() => {
        const el = document.getElementById("watch-download");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.focus({ preventScroll: true });
        }
        setHighlighted(true);
      }, 60);
      const endTimer = window.setTimeout(() => setHighlighted(false), 3600);
      return () => {
        window.clearTimeout(startTimer);
        window.clearTimeout(endTimer);
      };
    }
  }, []);

  const safeWatch = watchNowUrl && isSafeMovieActionUrl(watchNowUrl) ? watchNowUrl : null;
  const safeYouTubeId = youtubeVideoId && /^[A-Za-z0-9_-]{11}$/.test(youtubeVideoId) ? youtubeVideoId : null;
  const hasEmbeddedPlayer = Boolean(safeYouTubeId);
  const hasVerifiedFullMovie = Boolean(mediaAssetId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(mediaAssetId));
  const safeDownload = mediaAssetId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(mediaAssetId)
    ? `/api/media/${mediaAssetId}/download`
    : null;
  const downloadLabel = mediaType === "movie" ? t.downloadMovie : t.downloadSeries;

  return (
    <section
      id="watch-download"
      tabIndex={-1}
      aria-label={`Watch and download ${title}`}
      className={`scroll-mt-24 rounded-2xl border bg-surface p-5 transition-shadow sm:p-6 ${
        highlighted ? "border-accent ring-2 ring-accent/40" : "border-border"
      }`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold uppercase tracking-tight text-text sm:text-xl">
            {t.watchAndDownload}
          </h2>
          <p className="text-xs text-text-muted sm:text-sm">
            {safeWatch || hasEmbeddedPlayer || safeDownload ? t.verifiedLinksDesc : t.noVerifiedLinksDesc}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {safeWatch || hasEmbeddedPlayer || hasVerifiedFullMovie ? (
            <a
              href={hasVerifiedFullMovie || hasEmbeddedPlayer ? "#sosonet-full-movie-player" : safeWatch!}
              target={hasVerifiedFullMovie || hasEmbeddedPlayer ? undefined : "_blank"}
              rel={hasVerifiedFullMovie || hasEmbeddedPlayer ? undefined : "noopener noreferrer"}
              className="inline-flex h-12 items-center gap-2 rounded-xl bg-accent px-6 text-sm font-bold uppercase tracking-wide text-accent-contrast shadow-md transition-colors hover:bg-accent-hover"
            >
              <PlayCircle className="h-5 w-5" aria-hidden="true" />
              {t.watchNow}
            </a>
          ) : (
            <span
              aria-disabled="true"
              className="inline-flex h-12 items-center gap-2 rounded-xl border border-border bg-surface-elevated px-5 text-xs font-bold uppercase tracking-wider text-text-muted"
            >
              <Clock className="h-4 w-4 text-accent" aria-hidden="true" />
              {t.watchNow} · {t.comingSoon}
            </span>
          )}

          {safeDownload ? (
            <a
              href={safeDownload}
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center gap-2 rounded-xl border border-accent/60 bg-accent/10 px-6 text-sm font-bold uppercase tracking-wide text-accent transition-colors hover:bg-accent hover:text-accent-contrast"
            >
              <Download className="h-5 w-5" aria-hidden="true" />
              {downloadLabel}
            </a>
          ) : (
            <span
              aria-disabled="true"
              className="inline-flex h-12 items-center gap-2 rounded-xl border border-border bg-surface-elevated px-5 text-xs font-bold uppercase tracking-wider text-text-muted"
            >
              <Clock className="h-4 w-4 text-accent" aria-hidden="true" />
              {downloadLabel} · {t.comingSoon}
            </span>
          )}
        </div>
      </div>

      {hasVerifiedFullMovie ? (
        <div id="sosonet-full-movie-player" className="mt-6 overflow-hidden rounded-2xl border border-border bg-black">
          <video
            controls
            playsInline
            preload="metadata"
            src={`/api/media/${mediaAssetId}/stream`}
            className="aspect-video w-full bg-black"
            aria-label={`Watch full movie ${title}`}
          />
        </div>
      ) : safeYouTubeId ? (
        <div id="sosonet-full-movie-player" className="mt-6 scroll-mt-24 overflow-hidden rounded-2xl border border-border bg-black">
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-white">
            <span className="font-semibold">{title}</span>
            <span className="text-xs text-white/65">Official YouTube player</span>
          </div>
          <div className="aspect-video w-full">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${safeYouTubeId}?rel=0&playsinline=1`}
              title={`Watch ${title}`}
              className="h-full w-full"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
        </div>
      ) : null}

    </section>
  );
}
