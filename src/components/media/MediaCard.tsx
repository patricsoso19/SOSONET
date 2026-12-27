"use client";

import Image from "next/image";
import Link from "next/link";
import type { MediaSummary } from "@/lib/media-provider/types";
import { buildImageUrl, formatYear, isTmdbImageUrl } from "@/lib/format";

export function MediaCard({
  media,
  priority = false,
}: {
  media: MediaSummary;
  priority?: boolean;
}) {
  const posterUrl = buildImageUrl(media.posterPath, "w500") ?? "/images/poster-fallback.svg";
  const href = media.href ?? `/${media.mediaType}/${media.id}`;

  return (
    <article className="group flex h-full flex-col">
      <Link
        href={href}
        className="relative block aspect-[2/3] w-full overflow-hidden rounded-xl border border-border bg-surface-elevated shadow-sm transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-accent/60 group-hover:shadow-xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-accent"
      >
        <Image
          src={posterUrl}
          alt={media.title}
          fill
          preload={priority}
          unoptimized={!isTmdbImageUrl(posterUrl)}
          sizes="(max-width: 640px) 46vw, (max-width: 1024px) 22vw, (max-width: 1440px) 16vw, 14vw"
          className="object-cover opacity-100 transition-transform duration-500 group-hover:scale-105"
        />
      </Link>

      <Link href={href} className="mt-2 space-y-0.5">
        <h3 className="line-clamp-1 text-[13px] font-semibold leading-snug text-text transition-colors group-hover:text-accent sm:text-sm">
          {media.title}
        </h3>
        <p className="text-xs text-text-muted">{formatYear(media.releaseDate)}</p>
      </Link>
    </article>
  );
}
