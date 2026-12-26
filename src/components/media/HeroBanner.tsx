"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Clock, Info, Play, Star } from "lucide-react";
import type { MediaSummary, VideoItem } from "@/lib/media-provider/types";
import {
  buildImageUrl,
  extractYouTubeKey,
  formatRating,
  formatYear,
  isTmdbImageUrl,
} from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { useI18n } from "@/features/i18n/I18nContext";
import { cn } from "@/lib/utils";
import { LibraryActionButtons } from "./LibraryActionButtons";
import { TrailerModal } from "./TrailerModal";

export const HERO_SLIDE_INTERVAL_MS = 3500;

export interface HeroSlide {
  media: MediaSummary;
  trailerKey?: string | null;
  trailerUrl?: string | null;
}

export function HeroBanner({
  slides,
  media,
  initialTrailerKey,
}: {
  slides?: HeroSlide[];
  media?: MediaSummary;
  initialTrailerKey?: string | null;
}) {
  const { t } = useI18n();
  const normalizedSlides: HeroSlide[] = (
    slides && slides.length > 0
      ? slides
      : media
        ? [{ media, trailerKey: initialTrailerKey ?? null }]
        : []
  ).filter((slide) => Boolean(slide.media.backdropPath));

  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const resumeTimerRef = useRef<number | null>(null);
  const [trailerState, setTrailerState] = useState<{
    open: boolean;
    title: string;
    youtubeKey: string | null;
    videoUrl: string | null;
  }>({ open: false, title: "", youtubeKey: null, videoUrl: null });
  const [loadingTrailer, setLoadingTrailer] = useState(false);

  const count = normalizedSlides.length;

  const scheduleResume = useCallback(() => {
    setInteracting(true);
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = window.setTimeout(() => {
      setInteracting(false);
      resumeTimerRef.current = null;
    }, 4500);
  }, []);

  const goTo = useCallback(
    (index: number, fromUser = false) => {
      if (count === 0) return;
      setActiveIndex(((index % count) + count) % count);
      if (fromUser) scheduleResume();
    },
    [count, scheduleResume],
  );

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setPrefersReducedMotion(mq.matches);
    syncMotion();
    mq.addEventListener("change", syncMotion);

    const onVisibility = () => setTabHidden(document.hidden);
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      mq.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const isPaused = hovered || focused || interacting || tabHidden || prefersReducedMotion || trailerState.open;

  useEffect(() => {
    if (count <= 1 || isPaused) {
      return;
    }
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, HERO_SLIDE_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [count, isPaused]);

  if (count === 0) return null;

  const safeIndex = activeIndex % count;
  const active = normalizedSlides[safeIndex]!;
  const current = active.media;
  const href = current.href ?? `/${current.mediaType}/${current.id}`;
  const isCustom = Boolean(current.href?.includes("/custom-"));
  const categoryLabel =
    current.badgeLabel === "K-Drama"
      ? t.kDramaBadge
      : current.badgeLabel === "TV Show"
        ? t.tvShowBadge
        : (current.badgeLabel ?? (current.mediaType === "tv" ? t.seriesBadge : t.movieBadge));

  const handlePlayTrailer = async () => {
    scheduleResume();
    const directYoutube = active.trailerKey ?? extractYouTubeKey(active.trailerUrl);
    if (directYoutube) {
      setTrailerState({
        open: true,
        title: `${current.title} — Official Trailer`,
        youtubeKey: directYoutube,
        videoUrl: null,
      });
      return;
    }

    if (active.trailerUrl) {
      setTrailerState({
        open: true,
        title: `${current.title} — Official Trailer`,
        youtubeKey: null,
        videoUrl: active.trailerUrl,
      });
      return;
    }

    if (isCustom) return;

    setLoadingTrailer(true);
    try {
      const response = await fetch(`/api/titles/${current.mediaType}/${current.id}/videos`);
      if (response.ok) {
        const data = (await response.json()) as {
          videos?: VideoItem[];
          primaryTrailer?: { youtubeKey?: string | null; directVideoUrl?: string | null };
        };
        const ytKey =
          data.primaryTrailer?.youtubeKey ??
          data.videos?.find(
            (v) => v.site.toLowerCase() === "youtube" && v.type.toLowerCase() === "trailer",
          )?.key ??
          null;
        const directUrl = data.primaryTrailer?.directVideoUrl ?? null;
        if (ytKey || directUrl) {
          setTrailerState({
            open: true,
            title: `${current.title} — Official Trailer`,
            youtubeKey: ytKey,
            videoUrl: directUrl,
          });
        }
      }
    } finally {
      setLoadingTrailer(false);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    setInteracting(true);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current !== null) {
      const delta = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
      if (Math.abs(delta) > 48) {
        goTo(delta < 0 ? safeIndex + 1 : safeIndex - 1, true);
        touchStartX.current = null;
        return;
      }
    }
    touchStartX.current = null;
    scheduleResume();
  };

  const canPlayTrailer = Boolean(active.trailerKey || active.trailerUrl || !isCustom);

  return (
    <section
      aria-label={t.featuredSlideshowAria}
      aria-roledescription="carousel"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocused(false);
        }
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") goTo(safeIndex - 1, true);
        if (e.key === "ArrowRight") goTo(safeIndex + 1, true);
      }}
      tabIndex={0}
      className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#090c12] text-white shadow-2xl"
    >
      <div className="relative aspect-[16/11] min-h-[380px] w-full sm:aspect-[16/8] sm:min-h-[440px] lg:aspect-[21/9] lg:min-h-[500px] xl:max-h-[620px]">
        {/* Smooth crossfading backdrop layers */}
        {normalizedSlides.map((slide, idx) => {
          const slideBackdrop = buildImageUrl(slide.media.backdropPath, "original");
          if (!slideBackdrop) return null;
          const isActive = idx === safeIndex;
          const isAdjacent =
            idx === (safeIndex + 1) % count || idx === (safeIndex - 1 + count) % count;
          if (!isActive && !isAdjacent) return null;

          return (
            <Image
              key={slide.media.href ?? `${slide.media.mediaType}-${slide.media.id}`}
              src={slideBackdrop}
              alt={isActive ? slide.media.title : ""}
              aria-hidden={!isActive}
              fill
              preload={isActive}
              quality={90}
              unoptimized={!isTmdbImageUrl(slideBackdrop)}
              sizes="(max-width: 1600px) 100vw, 1600px"
              className={cn(
                "object-cover object-[50%_20%] sm:object-[50%_22%] transition-opacity ease-out",
                prefersReducedMotion ? "duration-0" : "duration-700",
                isActive ? "z-0 opacity-100" : "pointer-events-none -z-10 opacity-0",
              )}
            />
          );
        })}

        {/* Subtle cinematic text-protection gradients — preserves natural brightness across the right artwork */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090c12]/88 via-[#090c12]/42 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090c12]/90 via-[#090c12]/12 to-transparent"
        />

        {/* Slide navigation arrows (no slide count indicator) */}
        {count > 1 ? (
          <div className="absolute right-4 top-4 z-10 flex items-center gap-2 sm:right-6 sm:top-6">
            <button
              type="button"
              onClick={() => goTo(safeIndex - 1, true)}
              aria-label={t.prevSlide}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white backdrop-blur-md transition-colors hover:bg-black/75 focus-visible:ring-2 focus-visible:ring-accent cursor-pointer lg:h-11 lg:w-11"
            >
              <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => goTo(safeIndex + 1, true)}
              aria-label={t.nextSlide}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white backdrop-blur-md transition-colors hover:bg-black/75 focus-visible:ring-2 focus-visible:ring-accent cursor-pointer lg:h-11 lg:w-11"
            >
              <ChevronRight className="h-5 w-5 rtl:rotate-180" />
            </button>
          </div>
        ) : null}

        {/* Foreground content */}
        <div className="relative z-10 flex h-full flex-col justify-end p-5 sm:p-8 lg:p-11 xl:p-12">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-2.5 flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider">
                {current.isComingSoon ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[#090c12] shadow-sm">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {t.comingSoon}
                  </span>
                ) : (
                  <span className="rounded-full bg-accent px-2.5 py-0.5 text-accent-contrast shadow-sm">
                    {t.featured}
                  </span>
                )}
                <span className="rounded-full border border-white/20 bg-black/40 px-2.5 py-0.5 text-white backdrop-blur-md">
                  {categoryLabel}
                </span>
                <span className="rounded-full border border-white/15 bg-black/40 px-2.5 py-0.5 text-white backdrop-blur-md">
                  {formatYear(current.releaseDate)}
                </span>
                {current.rating > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/45 px-2.5 py-0.5 text-white backdrop-blur-md">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                    {formatRating(current.rating)}
                  </span>
                ) : null}
              </div>

              <h1 className="font-display text-2xl font-bold leading-tight tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] sm:text-4xl lg:text-5xl">
                {current.title}
              </h1>

              {current.overview ? (
                <p className="mt-2.5 line-clamp-2 max-w-xl text-sm leading-relaxed text-slate-100 drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)] sm:mt-3 sm:line-clamp-3 sm:text-[15px]">
                  {current.overview}
                </p>
              ) : null}

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                {canPlayTrailer ? (
                  <Button
                    size="md"
                    variant="primary"
                    onClick={handlePlayTrailer}
                    disabled={loadingTrailer}
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {loadingTrailer ? t.loading : t.watchTrailer}
                  </Button>
                ) : null}
                <Link
                  href={href}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/25 bg-black/45 px-4 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-black/70"
                >
                  <Info className="h-4 w-4" />
                  {t.moreDetails}
                </Link>
                <LibraryActionButtons media={current} />
              </div>
            </div>

            {count > 1 ? (
              <div
                className="flex flex-wrap items-center gap-1.5 lg:justify-end lg:pb-1"
                role="tablist"
                aria-label="Spotlight slides"
              >
                {normalizedSlides.map((slide, idx) => (
                  <button
                    key={slide.media.href ?? `${slide.media.mediaType}-${slide.media.id}`}
                    type="button"
                    role="tab"
                    aria-selected={idx === safeIndex}
                    aria-label={`Slide ${idx + 1}: ${slide.media.title}`}
                    onClick={() => goTo(idx, true)}
                    className={cn(
                      "h-1.5 rounded-full transition-all duration-300 cursor-pointer",
                      idx === safeIndex
                        ? "w-8 bg-accent shadow-sm"
                        : "w-2 bg-white/45 hover:bg-white/80",
                    )}
                  />
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <TrailerModal
        open={trailerState.open}
        onClose={() => setTrailerState((prev) => ({ ...prev, open: false }))}
        title={trailerState.title}
        youtubeKey={trailerState.youtubeKey}
        videoUrl={trailerState.videoUrl}
      />
    </section>
  );
}
