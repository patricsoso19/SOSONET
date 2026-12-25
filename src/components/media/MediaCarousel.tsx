"use client";

import { useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { MediaSummary } from "@/lib/media-provider/types";
import { MediaCard } from "./MediaCard";

export function MediaCarousel({
  title,
  subtitle,
  items,
  seeAllHref,
}: {
  title: string;
  subtitle?: string;
  items: MediaSummary[];
  seeAllHref?: string;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  if (items.length === 0) return null;

  const scrollBy = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight text-text sm:text-2xl">
            {title}
          </h2>
          {subtitle ? <p className="mt-0.5 text-sm text-text-muted">{subtitle}</p> : null}
        </div>

        <div className="flex items-center gap-2">
          {seeAllHref ? (
            <Link
              href={seeAllHref}
              className="mr-1 text-xs font-semibold text-accent hover:text-accent-hover sm:text-sm"
            >
              View all →
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => scrollBy(-1)}
            aria-label={`Scroll ${title} left`}
            className="hidden h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-text-muted transition-colors hover:bg-surface-elevated hover:text-text sm:inline-flex cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollBy(1)}
            aria-label={`Scroll ${title} right`}
            className="hidden h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-text-muted transition-colors hover:bg-surface-elevated hover:text-text sm:inline-flex cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2"
      >
        {items.map((media) => (
          <div
            key={`${media.mediaType}-${media.id}`}
            className="w-[44vw] shrink-0 snap-start sm:w-[220px] lg:w-[205px]"
          >
            <MediaCard media={media} />
          </div>
        ))}
      </div>
    </section>
  );
}
