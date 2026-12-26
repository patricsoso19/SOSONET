"use client";

import { useState } from "react";
import Image from "next/image";
import { Clapperboard, Play } from "lucide-react";
import { useI18n } from "@/features/i18n/I18nContext";
import { isTmdbImageUrl } from "@/lib/format";

export function InlineTrailerSection({
  title,
  youtubeKey,
  videoUrl,
  posterBackdropUrl,
}: {
  title: string;
  youtubeKey?: string | null;
  videoUrl?: string | null;
  posterBackdropUrl?: string | null;
}) {
  const { t } = useI18n();
  const [playing, setPlaying] = useState(false);
  const hasTrailer = Boolean(youtubeKey || videoUrl);

  return (
    <section id="trailer" className="space-y-3.5 scroll-mt-24">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-tight text-text sm:text-xl">
        <span className="h-5 w-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
        <span>{t.officialTrailer}</span>
      </h2>

      {hasTrailer ? (
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-border bg-[#090c12] shadow-xl">
          {playing ? (
            youtubeKey ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeKey)}?autoplay=1&controls=1&rel=0&playsinline=1&cc_load_policy=1&modestbranding=1&iv_load_policy=3`}
                title={`${title} ${t.officialTrailer}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="h-full w-full border-0"
              />
            ) : (
              <video
                src={videoUrl ?? undefined}
                controls
                autoPlay
                playsInline
                className="h-full w-full"
              />
            )
          ) : (
            <button
              type="button"
              onClick={() => setPlaying(true)}
              aria-label={`${t.playTrailerAria}: ${title}`}
              className="group relative flex h-full w-full items-center justify-center cursor-pointer"
            >
              {posterBackdropUrl ? (
                <Image
                  src={posterBackdropUrl}
                  alt={`${title} ${t.officialTrailer}`}
                  fill
                  quality={90}
                  unoptimized={!isTmdbImageUrl(posterBackdropUrl)}
                  sizes="(max-width: 1600px) 100vw, 1600px"
                  className="object-cover object-[50%_22%] opacity-100 transition-transform duration-500 group-hover:scale-[1.03]"
                />
              ) : null}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/20 to-black/20 transition-colors group-hover:bg-black/25"
              />
              <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-accent text-accent-contrast shadow-2xl transition-transform duration-200 group-hover:scale-110 sm:h-20 sm:w-20">
                <Play className="ms-1 h-7 w-7 fill-current sm:h-9 sm:w-9" />
              </span>
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-surface px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-elevated text-text-muted">
            <Clapperboard className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-text">{t.trailerUnavailableTitle}</p>
          <p className="text-xs text-text-muted">{t.trailerUnavailableDesc}</p>
        </div>
      )}
    </section>
  );
}
