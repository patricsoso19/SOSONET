"use client";

import { useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/features/i18n/I18nContext";
import type { MediaSummary } from "@/lib/media-provider/types";
import { MediaCard } from "./MediaCard";

export function MediaCarousel({
  title,
  subtitle,
  indexLabel,
  items,
  seeAllHref,
  cleanCards = false,
  hideSubtitle = false,
}: {
  title: string;
  subtitle?: string;
  indexLabel?: string;
  items: MediaSummary[];
  seeAllHref?: string;
  cleanCards?: boolean;
  hideSubtitle?: boolean;
}) {
  const { t, dir } = useI18n();
  const scrollerRef = useRef<HTMLDivElement>(null);

  if (items.length === 0) return null;

  const scrollBy = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const multiplier = dir === "rtl" ? -direction : direction;
    el.scrollBy({ left: multiplier * el.clientWidth * 0.85, behavior: "smooth" });
  };

  const handleCarouselKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      const target = event.target as HTMLElement;
      const cards = Array.from(
        scrollerRef.current?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? [],
      );
      const idx = cards.indexOf(target as HTMLAnchorElement);
      if (idx >= 0 && idx < cards.length - 1) {
        event.preventDefault();
        cards[idx + 1]?.focus();
      }
    } else if (event.key === "ArrowLeft") {
      const target = event.target as HTMLElement;
      const cards = Array.from(
        scrollerRef.current?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? [],
      );
      const idx = cards.indexOf(target as HTMLAnchorElement);
      if (idx > 0) {
        event.preventDefault();
        cards[idx - 1]?.focus();
      }
    }
  };

  return (
    <section className="space-y-3.5">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            {indexLabel ? (
              <span className="shrink-0 rounded-md bg-accent/15 px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-wider text-accent">
                {indexLabel}
              </span>
            ) : (
              <span className="h-5 w-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
            )}
            <h2 className="truncate font-display text-lg font-bold uppercase tracking-tight text-text sm:text-xl">
              {title}
            </h2>
          </div>
          {subtitle && !hideSubtitle ? (
            <p className="mt-1 text-xs text-text-muted sm:text-[13px]">{subtitle}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {seeAllHref ? (
            <Link
              href={seeAllHref}
              className="me-1.5 whitespace-nowrap text-xs font-semibold text-accent transition-colors hover:text-accent-hover sm:text-sm"
            >
              {t.viewAll} →
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => scrollBy(-1)}
            aria-label={`Scroll ${title} left`}
            className="hidden h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-text-muted transition-colors hover:bg-surface-elevated hover:text-text sm:inline-flex cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
          </button>
          <button
            type="button"
            onClick={() => scrollBy(1)}
            aria-label={`Scroll ${title} right`}
            className="hidden h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-text-muted transition-colors hover:bg-surface-elevated hover:text-text sm:inline-flex cursor-pointer"
          >
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        onKeyDown={handleCarouselKeyDown}
        className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1.5 sm:gap-3.5"
      >
        {items.map((media, idx) => (
          <div
            key={media.href ?? `${media.mediaType}-${media.id}`}
            className="w-[42vw] shrink-0 snap-start sm:w-[172px] md:w-[180px] lg:w-[188px] xl:w-[198px] 2xl:w-[220px]"
          >
            <MediaCard media={media} priority={indexLabel === "01" && idx < 4} cleanPresentation={cleanCards} />
          </div>
        ))}
      </div>
    </section>
  );
}
