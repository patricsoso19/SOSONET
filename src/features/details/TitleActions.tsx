"use client";

import { useState } from "react";
import { CheckCircle2, Clock, Download, PlayCircle } from "lucide-react";
import { isSafeExternalUrl } from "@/lib/security";

export function TitleActions({
  title,
  mediaType,
  watchNowUrl,
  downloadUrl,
}: {
  title: string;
  mediaType: "movie" | "tv";
  watchNowUrl: string | null;
  downloadUrl: string | null;
}) {
  const [downloadNotice, setDownloadNotice] = useState(false);

  const safeWatch = watchNowUrl && isSafeExternalUrl(watchNowUrl) ? watchNowUrl : null;
  const safeDownload = downloadUrl && isSafeExternalUrl(downloadUrl) ? downloadUrl : null;
  const downloadLabel = mediaType === "movie" ? "Download Movie" : "Download Series";

  return (
    <section
      aria-label={`Watch and download ${title}`}
      className="rounded-2xl border border-border bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold uppercase tracking-tight text-text sm:text-xl">
            Watch &amp; Download
          </h2>
          <p className="text-xs text-text-muted sm:text-sm">
            {safeWatch || safeDownload
              ? `Verified playback and download options for "${title}".`
              : "Verified streaming and download links are not available yet. Check back soon."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {safeWatch ? (
            <a
              href={safeWatch}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center gap-2 rounded-xl bg-accent px-6 text-sm font-bold uppercase tracking-wide text-accent-contrast shadow-md transition-colors hover:bg-accent-hover"
            >
              <PlayCircle className="h-5 w-5" aria-hidden="true" />
              Watch Now
            </a>
          ) : (
            <span
              aria-disabled="true"
              className="inline-flex h-12 items-center gap-2 rounded-xl border border-border bg-surface-elevated px-5 text-xs font-bold uppercase tracking-wider text-text-muted"
            >
              <Clock className="h-4 w-4 text-accent" aria-hidden="true" />
              Watch Now · Coming Soon
            </span>
          )}

          {safeDownload ? (
            <a
              href={safeDownload}
              download
              rel="noopener noreferrer"
              onClick={() => {
                setDownloadNotice(true);
                window.setTimeout(() => setDownloadNotice(false), 6_000);
              }}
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
              {downloadLabel} · Coming Soon
            </span>
          )}
        </div>
      </div>

      {downloadNotice ? (
        <div
          role="status"
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-500"
        >
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Starting verified download for &ldquo;{title}&rdquo;...</span>
        </div>
      ) : null}
    </section>
  );
}
