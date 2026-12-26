import Link from "next/link";
import { Clapperboard, Play } from "lucide-react";
import { buildImageUrl } from "@/lib/format";
import type { ReelItem } from "@/lib/reels/types";

export function RelatedReelsSection({
  title,
  reels,
}: {
  title: string;
  reels: ReelItem[];
}) {
  if (reels.length === 0) return null;

  return (
    <section aria-label={`Related Reels for ${title}`} className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-tight text-text sm:text-xl">
          <span className="h-5 w-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
          <Clapperboard className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Movie Reels</span>
          <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-bold text-accent">
            {reels.length}
          </span>
        </h2>
        <Link
          href="/reels"
          className="text-xs font-semibold text-accent hover:underline"
        >
          All Reels →
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {reels.map((reel) => {
          const thumb =
            buildImageUrl(reel.thumbnailUrl ?? reel.linkedMedia?.posterPath ?? null, "w342") ??
            "/images/poster-fallback.svg";
          const category = reel.genreSlugs[0]?.toUpperCase() ?? "SCENE";

          return (
            <Link
              key={reel.id}
              href={`/reels?reel=${encodeURIComponent(reel.id)}`}
              className="group relative aspect-[9/14] overflow-hidden rounded-2xl border border-border bg-[#090c12] shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent/60 hover:shadow-lg"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={thumb}
                alt={reel.title}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/20"
              />
              <span className="absolute left-2 top-2 rounded-full bg-black/65 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                {category}
              </span>
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/90 text-accent-contrast shadow-lg transition-transform group-hover:scale-110">
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                </span>
              </span>
              <div className="absolute inset-x-0 bottom-0 p-2.5 text-white">
                <p className="line-clamp-2 text-xs font-semibold leading-tight drop-shadow">
                  {reel.title}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-white/75">
                  {reel.creatorName}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
