import Image from "next/image";
import Link from "next/link";
import type { MediaSummary } from "@/lib/media-provider/types";
import { buildImageUrl, formatYear } from "@/lib/format";
import { RatingBadge } from "./RatingBadge";
import { LibraryActionButtons } from "./LibraryActionButtons";

export function MediaCard({
  media,
  priority = false,
}: {
  media: MediaSummary;
  priority?: boolean;
}) {
  const posterUrl = buildImageUrl(media.posterPath, "w500") ?? "/images/poster-fallback.svg";
  const href = `/${media.mediaType}/${media.id}`;

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl border border-border bg-surface-elevated shadow-sm transition-all duration-300 group-hover:-translate-y-1 group-hover:border-accent/40 group-hover:shadow-lg">
        <Link href={href} className="block h-full w-full">
          <Image
            src={posterUrl}
            alt={media.title}
            fill
            priority={priority}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 18vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-2.5">
          <RatingBadge rating={media.rating} />
          <div className="pointer-events-auto opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
            <LibraryActionButtons media={media} compact />
          </div>
        </div>

        <span className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-200 backdrop-blur-sm">
          {media.mediaType === "tv" ? "TV" : "Movie"}
        </span>
      </div>

      <Link href={href} className="mt-2.5 space-y-0.5">
        <h3 className="line-clamp-1 text-sm font-semibold text-text transition-colors group-hover:text-accent">
          {media.title}
        </h3>
        <p className="text-xs text-text-muted">{formatYear(media.releaseDate)}</p>
      </Link>
    </article>
  );
}
