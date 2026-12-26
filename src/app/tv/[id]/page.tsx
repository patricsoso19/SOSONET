import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, Clock, Globe, Layers, MapPin, Play, Star, Tv } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { SetupNotice } from "@/components/ui/States";
import { LibraryActionButtons } from "@/components/media/LibraryActionButtons";
import { MediaCarousel } from "@/components/media/MediaCarousel";
import { RelatedReelsSection } from "@/components/reels/RelatedReelsSection";
import { CastGrid } from "@/features/details/CastGrid";
import { ScrollToTopOnMount } from "@/components/layout/ScrollToTopOnMount";
import { InlineTrailerSection } from "@/features/details/InlineTrailerSection";
import { SeriesActions } from "@/features/details/SeriesActions";
import { TitleActions } from "@/features/details/TitleActions";
import { HistoryTracker } from "@/features/library/HistoryTracker";
import { findOverrideByTmdb, getManagedTitleById } from "@/lib/catalog/store";
import { managedTitleToSummary } from "@/lib/catalog/types";
import {
  buildImageUrl,
  formatCompactNumber,
  formatDate,
  formatRating,
  formatYear,
  getLanguageName,
  isTmdbImageUrl,
} from "@/lib/format";
import { pickPrimaryOfficialTrailer } from "@/lib/homepage-catalog";
import { getServerI18n } from "@/lib/i18n/server";
import { getMediaProvider, MediaProviderError } from "@/lib/media-provider";
import { getRelatedReelsForMedia } from "@/lib/reels/feed";
import { parsePositiveInt } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { tmdbLanguage } = await getServerI18n();

  if (id.startsWith("custom-")) {
    const entry = await getManagedTitleById(id.slice("custom-".length));
    if (!entry || entry.mediaType !== "tv" || entry.availabilityStatus === "draft") {
      return { title: "Series" };
    }
    return {
      title: entry.title,
      description: entry.overview || `Details and official trailer for ${entry.title}.`,
      openGraph: {
        title: entry.title,
        description: entry.overview,
        images:
          entry.backdropUrl ?? entry.posterUrl
            ? [entry.backdropUrl ?? entry.posterUrl!]
            : undefined,
      },
    };
  }

  const tvId = parsePositiveInt(id);
  const provider = getMediaProvider();
  if (!tvId || !provider.isConfigured()) return { title: "Series" };

  try {
    const show = await provider.getTvDetail(tvId, undefined, tmdbLanguage);
    const ogImage = buildImageUrl(show.backdropPath ?? show.posterPath, "w1280");
    return {
      title: show.title,
      description:
        show.overview || `Seasons, episodes, cast, and official trailer for ${show.title}.`,
      openGraph: {
        title: show.title,
        description: show.overview,
        images: ogImage ? [ogImage] : undefined,
      },
    };
  } catch {
    return { title: "Series" };
  }
}

export default async function TvDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { t, tmdbLanguage } = await getServerI18n();

  if (id.startsWith("custom-")) {
    const entry = await getManagedTitleById(id.slice("custom-".length));
    if (!entry || entry.mediaType !== "tv" || entry.availabilityStatus === "draft") {
      notFound();
    }

    const summary = managedTitleToSummary(entry);
    const backdropUrl = buildImageUrl(entry.backdropUrl, "original");
    const posterUrl = buildImageUrl(entry.posterUrl, "w500") ?? "/images/poster-fallback.svg";
    const trailer = pickPrimaryOfficialTrailer([], entry.trailerUrl);
    const hasTrailer = Boolean(trailer.youtubeKey || trailer.directVideoUrl);

    return (
      <div className="space-y-8 sm:space-y-10">
        <ScrollToTopOnMount />
        <HistoryTracker media={summary} />

        {/* 1. Series Hero, Poster & Title */}
        <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#090c12] text-white shadow-2xl">
          {backdropUrl ? (
            <Image
              src={backdropUrl}
              alt={entry.title}
              fill
              preload
              quality={90}
              unoptimized={!isTmdbImageUrl(backdropUrl)}
              sizes="(max-width: 1600px) 100vw, 1600px"
              className="object-cover object-[50%_20%] opacity-100"
            />
          ) : null}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090c12]/90 via-[#090c12]/65 to-[#090c12]/30"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090c12]/92 via-transparent to-[#090c12]/25"
          />

          <div className="relative flex flex-col gap-6 p-5 sm:flex-row sm:gap-8 sm:p-8 lg:p-10">
            <div className="relative mx-auto aspect-[2/3] w-44 shrink-0 overflow-hidden rounded-xl border border-white/20 shadow-2xl sm:mx-0 sm:w-56 lg:w-64">
              <Image
                src={posterUrl}
                alt={entry.title}
                fill
                preload
                unoptimized={!isTmdbImageUrl(posterUrl)}
                sizes="(max-width: 640px) 176px, (max-width: 1024px) 224px, 256px"
                className="object-cover opacity-100"
              />
            </div>

            <div className="flex flex-1 flex-col justify-end space-y-4">
              <div>
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  {entry.availabilityStatus === "coming_soon" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#090c12]">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {t.comingSoon}
                    </span>
                  ) : null}
                  {entry.category === "k-drama" ? (
                    <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-accent-contrast">
                      {t.kDramaBadge}
                    </span>
                  ) : null}
                </div>
                <h1 className="font-display text-2xl font-bold tracking-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)] sm:text-4xl lg:text-5xl">
                  {entry.title}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-100">
                {entry.rating > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1 font-semibold backdrop-blur-md">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    {formatRating(entry.rating)}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-slate-200" />
                  {entry.releaseYear}
                </span>
                {entry.productionCountry ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-slate-200" />
                    {entry.productionCountry}
                  </span>
                ) : null}
              </div>

              {entry.genres.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {entry.genres.map((genre) => (
                    <Badge key={genre} className="border-white/25 bg-black/40 text-white backdrop-blur-md">
                      {genre}
                    </Badge>
                  ))}
                </div>
              ) : null}

              {entry.overview ? (
                <p className="max-w-3xl text-sm leading-relaxed text-slate-100/95 sm:text-[15px]">
                  {entry.overview}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {hasTrailer ? (
                  <a
                    href="#trailer"
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-contrast shadow-sm transition-colors hover:bg-accent-hover"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {t.watchTrailer}
                  </a>
                ) : null}
                <LibraryActionButtons media={summary} />
              </div>
            </div>
          </div>
        </section>

        {/* 2. Trailer Section */}
        <InlineTrailerSection
          title={entry.title}
          youtubeKey={trailer.youtubeKey}
          videoUrl={trailer.directVideoUrl}
          posterBackdropUrl={backdropUrl}
        />

        {/* 3. Watch Now & Download Actions */}
        <TitleActions
          title={entry.title}
          mediaType="tv"
          watchNowUrl={entry.watchNowUrl}
          downloadUrl={entry.downloadUrl}
        />

        {/* 4. Series Information */}
        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="mb-4 font-display text-lg font-bold text-text">{t.seriesInformation}</h2>
          <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">{t.firstAiredLabel}</dt>
              <dd className="mt-1 font-medium text-text">
                {formatDate(entry.releaseDate ?? `${entry.releaseYear}-01-01`)}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">{t.statusLabel}</dt>
              <dd className="mt-1 font-medium text-text">
                {entry.availabilityStatus === "coming_soon" ? t.comingSoon : t.statusReleased}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">{t.countryLabel}</dt>
              <dd className="mt-1 font-medium text-text">{entry.productionCountry ?? "—"}</dd>
            </div>
          </dl>
        </section>
      </div>
    );
  }

  const tvId = parsePositiveInt(id);
  if (!tvId) notFound();

  const provider = getMediaProvider();
  if (!provider.isConfigured()) {
    return (
      <div className="py-10">
        <SetupNotice />
      </div>
    );
  }

  let show;
  try {
    show = await provider.getTvDetail(tvId, undefined, tmdbLanguage);
  } catch (error) {
    if (error instanceof MediaProviderError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  const [rawOverride, relatedReels] = await Promise.all([
    findOverrideByTmdb("tv", tvId),
    getRelatedReelsForMedia("tv", tvId).catch(() => []),
  ]);
  const override = rawOverride && rawOverride.availabilityStatus !== "draft" ? rawOverride : null;

  const backdropUrl = buildImageUrl(override?.backdropUrl ?? show.backdropPath, "original");
  const posterUrl =
    buildImageUrl(override?.posterUrl ?? show.posterPath, "w500") ?? "/images/poster-fallback.svg";
  const overview = show.overview || override?.overview || "";
  const trailer = pickPrimaryOfficialTrailer(show.videos, override?.trailerUrl);
  const hasTrailer = Boolean(trailer.youtubeKey || trailer.directVideoUrl);
  const countries =
    override?.productionCountry
      ? [override.productionCountry]
      : show.productionCountries;
  const isKDrama =
    override?.category === "k-drama" ||
    show.originalLanguage === "ko" ||
    countries.some((c) => c.toLowerCase().includes("korea"));

  return (
    <div className="space-y-8 sm:space-y-10">
      <ScrollToTopOnMount />
      <HistoryTracker media={show} />

      {/* 1. Series Hero, Poster/Backdrop & Title */}
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#090c12] text-white shadow-2xl">
        {backdropUrl ? (
          <Image
            src={backdropUrl}
            alt={show.title}
            fill
            preload
            quality={90}
            unoptimized={!isTmdbImageUrl(backdropUrl)}
            sizes="(max-width: 1600px) 100vw, 1600px"
            className="object-cover object-[50%_20%] opacity-100"
          />
        ) : null}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090c12]/90 via-[#090c12]/65 to-[#090c12]/30"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090c12]/92 via-transparent to-[#090c12]/25"
        />

        <div className="relative flex flex-col gap-6 p-5 sm:flex-row sm:gap-8 sm:p-8 lg:p-10">
          <div className="relative mx-auto aspect-[2/3] w-44 shrink-0 overflow-hidden rounded-xl border border-white/20 shadow-2xl sm:mx-0 sm:w-56 lg:w-64">
            <Image
              src={posterUrl}
              alt={show.title}
              fill
              preload
              unoptimized={!isTmdbImageUrl(posterUrl)}
              sizes="(max-width: 640px) 176px, (max-width: 1024px) 224px, 256px"
              className="object-cover opacity-100"
            />
          </div>

          <div className="flex flex-1 flex-col justify-end space-y-4">
            <div>
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                {isKDrama ? (
                  <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-accent-contrast">
                    {t.kDramaBadge}
                  </span>
                ) : null}
                {show.tagline ? (
                  <p className="text-sm italic text-amber-300/95">&ldquo;{show.tagline}&rdquo;</p>
                ) : null}
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)] sm:text-4xl lg:text-5xl">
                {show.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-100">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1 font-semibold backdrop-blur-md">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {formatRating(show.rating)}
                <span className="text-xs font-normal text-slate-300">
                  ({formatCompactNumber(show.voteCount)})
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-slate-200" />
                {formatYear(show.releaseDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-slate-200" />
                {show.numberOfSeasons}{" "}
                {show.numberOfSeasons === 1 ? t.seasonSingular : t.seasonPlural}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Tv className="h-4 w-4 text-slate-200" />
                {show.numberOfEpisodes}{" "}
                {show.numberOfEpisodes === 1 ? t.episodeSingular : t.episodePlural}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-4 w-4 text-slate-200" />
                {getLanguageName(show.originalLanguage)}
              </span>
              {countries.length > 0 ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-slate-200" />
                  {countries.slice(0, 2).join(", ")}
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2">
              {show.genres.map((genre) => (
                <Link key={genre.id} href={`/tv?genre=${genre.id}`}>
                  <Badge className="border-white/25 bg-black/40 text-white backdrop-blur-md hover:bg-black/65">
                    {genre.name}
                  </Badge>
                </Link>
              ))}
            </div>

            {overview ? (
              <p className="max-w-3xl text-sm leading-relaxed text-slate-100/95 sm:text-[15px]">
                {overview}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {hasTrailer ? (
                <a
                  href="#trailer"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-contrast shadow-sm transition-colors hover:bg-accent-hover"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {t.watchTrailer}
                </a>
              ) : null}
              <LibraryActionButtons media={show} />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Trailer Section */}
      <InlineTrailerSection
        title={show.title}
        youtubeKey={trailer.youtubeKey}
        videoUrl={trailer.directVideoUrl}
        posterBackdropUrl={backdropUrl}
      />

      {/* 3. Watch Now & Download Actions (routes to Season / Episode picker) */}
      <SeriesActions tvId={show.id} title={show.title} seasons={show.seasons} />

      {/* 4. SEASONS SECTION (IMMEDIATELY after Watch Now & Download!) */}
      {show.seasons.length > 0 ? (
        <section id="seasons" tabIndex={-1} className="space-y-4 scroll-mt-24 focus:outline-none">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-tight text-text sm:text-xl">
              <span className="h-5 w-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
              <span>{t.seasonsTitle}</span>
              <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-bold text-accent">
                {show.seasons.length}
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {show.seasons.map((season) => {
              const sPoster =
                buildImageUrl(season.posterPath, "w342") ??
                posterUrl ??
                "/images/poster-fallback.svg";
              return (
                <Link
                  key={season.id}
                  href={`/tv/${show.id}/season/${season.seasonNumber}`}
                  className="group flex gap-3.5 overflow-hidden rounded-2xl border border-border bg-surface p-3.5 transition-all hover:-translate-y-0.5 hover:border-accent/60 hover:shadow-lg"
                >
                  <div className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl bg-surface-elevated">
                    <Image
                      src={sPoster}
                      alt={season.name}
                      fill
                      unoptimized={!isTmdbImageUrl(sPoster)}
                      sizes="80px"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                    <div>
                      <h3 className="truncate font-display text-sm font-bold text-text group-hover:text-accent sm:text-base">
                        {season.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-text-muted">
                        {formatYear(season.airDate)} • {season.episodeCount}{" "}
                        {season.episodeCount === 1 ? t.episodeSingular : t.episodePlural}
                      </p>
                      {season.overview ? (
                        <p className="mt-1.5 line-clamp-2 text-xs text-text-muted">
                          {season.overview}
                        </p>
                      ) : null}
                    </div>
                    <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-accent">
                      {t.openEpisodesBtn} →
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* 5. Series Information Section (BELOW Seasons) */}
      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <h2 className="mb-4 font-display text-lg font-bold text-text">{t.seriesInformation}</h2>
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <dt className="text-xs uppercase tracking-wider text-text-muted">{t.firstAiredLabel}</dt>
            <dd className="mt-1 font-medium text-text">{formatDate(show.releaseDate)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-text-muted">{t.lastAiredLabel}</dt>
            <dd className="mt-1 font-medium text-text">{formatDate(show.lastAirDate)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-text-muted">{t.statusLabel}</dt>
            <dd className="mt-1 font-medium text-text">{show.status}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-text-muted">{t.networksLabel}</dt>
            <dd className="mt-1 font-medium text-text">
              {show.networks.map((n) => n.name).join(", ") || "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-text-muted">{t.countryLabel}</dt>
            <dd className="mt-1 font-medium text-text">
              {countries.length > 0 ? countries.join(", ") : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-text-muted">{t.languageLabel}</dt>
            <dd className="mt-1 font-medium text-text">{getLanguageName(show.originalLanguage)}</dd>
          </div>
        </dl>

        {show.creators.length > 0 ? (
          <div className="mt-5 border-t border-border pt-4">
            <div className="mb-2 text-xs uppercase tracking-wider text-text-muted">
              {t.createdByLabel}
            </div>
            <div className="flex flex-wrap gap-2">
              {show.creators.map((creator) => (
                <Link
                  key={creator.id}
                  href={`/person/${creator.id}`}
                  className="rounded-lg bg-surface-elevated px-2.5 py-1 text-xs font-medium text-text hover:text-accent"
                >
                  {creator.name}
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <CastGrid title={t.seriesCastTitle} people={show.cast} />

      <RelatedReelsSection title={show.title} reels={relatedReels} />

      <MediaCarousel
        title={t.moreLikeThisTitle}
        items={show.recommendations.length > 0 ? show.recommendations : show.similar}
      />
    </div>
  );
}
