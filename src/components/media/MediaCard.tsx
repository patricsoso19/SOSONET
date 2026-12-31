"use client";

import Image from "next/image";
import Link from "next/link";
import { Play } from "lucide-react";
import { useI18n } from "@/features/i18n/I18nContext";
import type { MediaSummary } from "@/lib/media-provider/types";
import { buildImageUrl, formatCompactNumber, formatYear, isTmdbImageUrl } from "@/lib/format";
import { RatingBadge } from "./RatingBadge";
import { LibraryActionButtons } from "./LibraryActionButtons";

export function MediaCard({
  media,
  priority = false,
  cleanPresentation = false,
}: {
  media: MediaSummary;
  priority?: boolean;
  cleanPresentation?: boolean;
}) {
  const { t } = useI18n();
  const posterUrl = buildImageUrl(media.posterPath, "w500") ?? "/images/poster-fallback.svg";
  const href = media.href ?? `/${media.mediaType}/${media.id}`;
  const isExternalYouTubeVideo = href.startsWith("https://www.youtube.com/watch?v=");
  const isYouTubeVideo = isExternalYouTubeVideo || href.startsWith("/movie/yt-");
  const isNollywoodMovie = media.badgeLabel === "Nollywood";
  // Nollywood always uses the shared 2:3 poster crop, even when its only source is a 16:9 video thumbnail.
  const usesContainArtwork = !isNollywoodMovie && (media.artworkType === "landscape_thumbnail" || media.artworkType === "source_artwork" || (!media.artworkType && isYouTubeVideo));
  const badgeText =
    media.badgeLabel === "K-Drama"
      ? t.kDramaBadge
      : media.badgeLabel === "TV Show"
        ? t.tvShowBadge
        : (media.badgeLabel ?? (media.mediaType === "tv" ? t.seriesBadge : t.movieBadge));

  if (cleanPresentation) {
    return (
      <article className="group flex h-full flex-col">
        <Link
          href={href}
          className={`relative block aspect-[2/3] w-full overflow-hidden rounded-xl border border-border ${isYouTubeVideo ? "bg-[#090c12]" : "bg-surface-elevated"} shadow-sm transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-accent/60 group-hover:shadow-xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-accent`}
        >
          {usesContainArtwork ? (
            <Image
              src={posterUrl}
              alt=""
              aria-hidden="true"
              fill
              unoptimized={!isTmdbImageUrl(posterUrl)}
              sizes="(max-width: 640px) 46vw, 220px"
              className="scale-110 object-cover opacity-45 blur-xl"
            />
          ) : null}
          <Image
            src={posterUrl}
            alt={media.title}
            fill
            preload={priority}
            unoptimized={!isTmdbImageUrl(posterUrl)}
            sizes="(max-width: 640px) 46vw, (max-width: 1024px) 22vw, (max-width: 1440px) 16vw, 14vw"
            className={usesContainArtwork ? "relative z-[1] object-contain opacity-100 drop-shadow-[0_8px_18px_rgba(0,0,0,0.55)]" : "object-cover opacity-100 transition-transform duration-500 group-hover:scale-105"}
          />
        </Link>
        <Link href={href} className="mt-2 space-y-0.5">
          <h3 className="line-clamp-1 text-[13px] font-semibold leading-snug text-text transition-colors group-hover:text-accent sm:text-sm">
            {media.title}
          </h3>
          <p className="text-xs text-text-muted">{(formatYear(media.releaseDate) || media.releaseYear || "")}</p>
        </Link>
      </article>
    );
  }

  return (
    <article className="group flex h-full flex-col">
      <div className={`relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-border ${isYouTubeVideo ? "bg-[#090c12]" : "bg-surface-elevated"} shadow-sm transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-accent/60 group-hover:shadow-xl`}>
        <Link
          href={href}
          target={isExternalYouTubeVideo ? "_blank" : undefined}
          rel={isExternalYouTubeVideo ? "noopener noreferrer" : undefined}
          className="block h-full w-full rounded-xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-accent"
        >
          {usesContainArtwork ? (
            <Image
              src={posterUrl}
              alt=""
              aria-hidden="true"
              fill
              unoptimized={!isTmdbImageUrl(posterUrl)}
              sizes="(max-width: 640px) 46vw, 220px"
              className="scale-110 object-cover opacity-45 blur-xl"
            />
          ) : null}
          <Image
            src={posterUrl}
            alt={media.title}
            fill
            preload={priority}
            unoptimized={!isTmdbImageUrl(posterUrl)}
            sizes="(max-width: 640px) 46vw, (max-width: 1024px) 22vw, (max-width: 1440px) 16vw, 14vw"
            className={usesContainArtwork ? "relative z-[1] object-contain opacity-100 drop-shadow-[0_8px_18px_rgba(0,0,0,0.55)]" : "object-cover opacity-100 transition-transform duration-500 group-hover:scale-105"}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 hidden h-11 w-11 -translate-x-1/2 -translate-y-1/2 scale-90 items-center justify-center rounded-full bg-accent text-accent-contrast opacity-0 shadow-lg transition-all duration-300 group-hover:scale-100 group-hover:opacity-100 sm:flex"
          >
            <Play className="ms-0.5 h-5 w-5 fill-current" />
          </span>
        </Link>

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-2">
          {media.rating > 0 ? <RatingBadge rating={media.rating} /> : null}
          {!isYouTubeVideo ? (
            <div className="pointer-events-auto opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
              <LibraryActionButtons media={media} compact />
            </div>
          ) : null}
        </div>

        <div className="pointer-events-none absolute bottom-2 start-2 end-2 flex flex-wrap items-center gap-1">
          {media.isComingSoon ? (
            <span className="rounded-md bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#090c12] shadow-sm">
              {t.comingSoon}
            </span>
          ) : (
            <span className="rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-100 backdrop-blur-sm">
              {badgeText}
            </span>
          )}
        </div>
      </div>

      <Link href={href} target={isYouTubeVideo ? "_blank" : undefined} rel={isYouTubeVideo ? "noopener noreferrer" : undefined} className="mt-2 space-y-0.5">
        <h3 className="line-clamp-1 text-[13px] font-semibold leading-snug text-text transition-colors group-hover:text-accent sm:text-sm">
          {media.title}
        </h3>
        <p className="flex items-center gap-1.5 text-xs text-text-muted">
          <span>{(formatYear(media.releaseDate) || media.releaseYear || "")}</span>
          {isYouTubeVideo && !isNollywoodMovie ? (
            <>
              <span aria-hidden="true">•</span>
              <span>{formatCompactNumber(media.popularity)} views</span>
            </>
          ) : null}
          {media.isComingSoon ? (
            <>
              <span aria-hidden="true">•</span>
              <span className="truncate text-[11px] font-medium text-accent">{badgeText}</span>
            </>
          ) : null}
        </p>
      </Link>
    </article>
  );
}
