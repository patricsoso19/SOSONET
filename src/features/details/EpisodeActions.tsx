"use client";

import { useState } from "react";
import { Clock, Download, PlayCircle } from "lucide-react";
import { useI18n } from "@/features/i18n/I18nContext";
import { isSafeExternalUrl } from "@/lib/security";

export function EpisodeActions({
  seriesTitle,
  seasonNumber,
  episodeNumber,
  episodeName,
  watchUrl,
  downloadUrl,
  highlightIntent,
}: {
  seriesTitle: string;
  seasonNumber: number;
  episodeNumber: number;
  episodeName: string;
  watchUrl?: string | null;
  downloadUrl?: string | null;
  highlightIntent?: "watch" | "download" | null;
}) {
  const { t } = useI18n();
  const [notice, setNotice] = useState<string | null>(null);

  const safeWatch = watchUrl && isSafeExternalUrl(watchUrl) ? watchUrl : null;
  const safeDownload = downloadUrl && isSafeExternalUrl(downloadUrl) ? downloadUrl : null;
  const epLabel = `${seriesTitle} S${String(seasonNumber).padStart(2, "0")}E${String(episodeNumber).padStart(2, "0")} — ${episodeName}`;

  const handleUnavailable = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 5000);
  };

  return (
    <div className="space-y-2 pt-1">
      <div className="flex flex-wrap items-center gap-2">
        {safeWatch ? (
          <a
            href={safeWatch}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${t.watchNow}: ${epLabel}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-bold uppercase tracking-wide text-accent-contrast shadow-sm transition-colors hover:bg-accent-hover"
          >
            <PlayCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.watchNow}</span>
          </a>
        ) : (
          <button
            type="button"
            onClick={() => handleUnavailable(t.episodeLinkUnavailable)}
            aria-label={`${t.watchNow}: ${epLabel} (${t.comingSoon})`}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
              highlightIntent === "watch"
                ? "border-accent/60 bg-accent/15 text-accent"
                : "border-border bg-surface-elevated text-text-muted hover:border-accent/40 hover:text-text"
            }`}
          >
            <Clock className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
            <span>
              {t.watchNow} · {t.comingSoon}
            </span>
          </button>
        )}

        {safeDownload ? (
          <a
            href={safeDownload}
            download
            rel="noopener noreferrer"
            aria-label={`${t.downloadEpisode}: ${epLabel}`}
            onClick={() => handleUnavailable(t.downloadStarting)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-accent/60 bg-accent/10 px-4 text-xs font-bold uppercase tracking-wide text-accent transition-colors hover:bg-accent hover:text-accent-contrast"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.downloadEpisode}</span>
          </a>
        ) : (
          <button
            type="button"
            onClick={() => handleUnavailable(t.episodeLinkUnavailable)}
            aria-label={`${t.downloadEpisode}: ${epLabel} (${t.comingSoon})`}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
              highlightIntent === "download"
                ? "border-accent/60 bg-accent/15 text-accent"
                : "border-border bg-surface-elevated text-text-muted hover:border-accent/40 hover:text-text"
            }`}
          >
            <Download className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
            <span>
              {t.downloadEpisode} · {t.comingSoon}
            </span>
          </button>
        )}
      </div>

      {notice ? (
        <p
          role="status"
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-text"
        >
          <Clock className="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
          <span>{notice}</span>
        </p>
      ) : null}
    </div>
  );
}
