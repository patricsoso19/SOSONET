"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Info, Play, Star } from "lucide-react";
import type { MediaSummary, VideoItem } from "@/lib/media-provider/types";
import { buildImageUrl, formatRating, formatYear } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { LibraryActionButtons } from "./LibraryActionButtons";
import { TrailerModal } from "./TrailerModal";

export function HeroBanner({
  media,
  initialTrailerKey,
}: {
  media: MediaSummary;
  initialTrailerKey?: string | null;
}) {
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [trailerKey, setTrailerKey] = useState<string | null>(initialTrailerKey ?? null);
  const [loadingTrailer, setLoadingTrailer] = useState(false);

  const backdropUrl = buildImageUrl(media.backdropPath, "original");
  const href = `/${media.mediaType}/${media.id}`;

  const handlePlayTrailer = async () => {
    if (trailerKey) {
      setTrailerOpen(true);
      return;
    }
    setLoadingTrailer(true);
    try {
      const response = await fetch(`/api/titles/${media.mediaType}/${media.id}/videos`);
      if (response.ok) {
        const data = (await response.json()) as { videos?: VideoItem[] };
        const firstKey = data.videos?.[0]?.key ?? null;
        if (firstKey) {
          setTrailerKey(firstKey);
          setTrailerOpen(true);
        }
      }
    } finally {
      setLoadingTrailer(false);
    }
  };

  return (
    <section className="relative overflow-hidden rounded-3xl border border-border bg-[#0b1019] text-white shadow-xl">
      <div className="relative min-h-[420px] sm:min-h-[480px] lg:min-h-[540px]">
        {backdropUrl ? (
          <Image
            src={backdropUrl}
            alt={media.title}
            fill
            priority
            sizes="(max-width: 1280px) 100vw, 1280px"
            className="object-cover object-center opacity-75"
          />
        ) : null}

        <div className="absolute inset-0 bg-gradient-to-r from-[#090c12]/95 via-[#090c12]/70 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090c12] via-transparent to-[#090c12]/30" />

        <div className="relative flex min-h-[420px] max-w-2xl flex-col justify-end p-6 sm:min-h-[480px] sm:p-10 lg:min-h-[540px] lg:p-14">
          <div className="mb-3 flex flex-wrap items-center gap-2.5 text-xs font-semibold uppercase tracking-wider text-slate-200">
            <span className="rounded-full bg-accent px-2.5 py-0.5 text-accent-contrast">
              Featured {media.mediaType === "tv" ? "Series" : "Movie"}
            </span>
            <span>{formatYear(media.releaseDate)}</span>
            {media.rating > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 backdrop-blur-md">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {formatRating(media.rating)}
              </span>
            ) : null}
          </div>

          <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
            {media.title}
          </h1>

          {media.overview ? (
            <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-slate-200/90 sm:text-base">
              {media.overview}
            </p>
          ) : null}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              variant="primary"
              onClick={handlePlayTrailer}
              disabled={loadingTrailer}
            >
              <Play className="h-4 w-4 fill-current" />
              {loadingTrailer ? "Loading..." : "Watch Trailer"}
            </Button>
            <Link
              href={href}
              className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20"
            >
              <Info className="h-4 w-4" />
              More Details
            </Link>
            <LibraryActionButtons media={media} />
          </div>
        </div>
      </div>

      <TrailerModal
        open={trailerOpen}
        onClose={() => setTrailerOpen(false)}
        title={`${media.title} — Trailer`}
        youtubeKey={trailerKey}
      />
    </section>
  );
}
