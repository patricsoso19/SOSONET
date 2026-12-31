import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, Clock, Globe, Layers, MapPin, Play, Star } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { SetupNotice } from "@/components/ui/States";
import { LibraryActionButtons } from "@/components/media/LibraryActionButtons";
import { PosterArtwork } from "@/components/media/PosterArtwork";
import { MediaCarousel } from "@/components/media/MediaCarousel";
import { RelatedReelsSection } from "@/components/reels/RelatedReelsSection";
import { CastGrid } from "@/features/details/CastGrid";
import { ScrollToTopOnMount } from "@/components/layout/ScrollToTopOnMount";
import { InlineTrailerSection } from "@/features/details/InlineTrailerSection";
import { TitleActions } from "@/features/details/TitleActions";
import { HistoryTracker } from "@/features/library/HistoryTracker";
import { findOverrideByTmdb, getManagedTitleById } from "@/lib/catalog/store";
import { managedTitleToSummary } from "@/lib/catalog/types";
import {
  buildImageUrl,
  formatCompactNumber,
  formatCurrency,
  formatDate,
  formatRating,
  formatRuntime,
  formatYear,
  getLanguageName,
  isTmdbImageUrl,
} from "@/lib/format";
import { pickPrimaryOfficialTrailer } from "@/lib/homepage-catalog";
import { getServerI18n } from "@/lib/i18n/server";
import { getMediaProvider, MediaProviderError, type MovieDetail } from "@/lib/media-provider";
import { getNollywoodYouTubeDetail } from "@/lib/nollywood/youtube-discovery";
import { normalizeNollywoodYouTubeMovie } from "@/lib/nollywood/standard-detail";
import { getPersistedNollywoodMovieDetail, mergeVerifiedMovieDetail } from "@/lib/nollywood/persisted-details";
import { getRelatedReelsForMedia } from "@/lib/reels/feed";
import { parsePositiveInt } from "@/lib/security";
import { findStoredMovieAsset } from "@/lib/movie-library/repository";

export const dynamic = "force-dynamic";


export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { tmdbLanguage } = await getServerI18n();

  if (id.startsWith("ia-")) {
    try {
      const asset = await findStoredMovieAsset(id.slice(3));
      return asset ? { title: asset.title, description: `Verified full-length movie. Licence: ${asset.licenseKind.replaceAll("_", " ")}.` } : { title: "Movie" };
    } catch {
      return { title: "Movie" };
    }
  }

  if (id.startsWith("yt-")) {
    const video = await getNollywoodYouTubeDetail(id.slice(3));
    return video ? { title: video.media.title } : { title: "Movie" };
  }

  if (id.startsWith("custom-")) {
    const entry = await getManagedTitleById(id.slice("custom-".length));
    if (!entry || entry.mediaType !== "movie" || entry.availabilityStatus === "draft") {
      return { title: "Movie" };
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

  const movieId = parsePositiveInt(id);
  const provider = getMediaProvider();
  if (!movieId || !provider.isConfigured()) return { title: "Movie" };

  try {
    const movie = await provider.getMovieDetail(movieId, undefined, tmdbLanguage);
    const ogImage = buildImageUrl(movie.backdropPath ?? movie.posterPath, "w1280");
    return {
      title: movie.title,
      description:
        movie.overview || `Details, official trailer, cast, and watch info for ${movie.title}.`,
      openGraph: {
        title: movie.title,
        description: movie.overview,
        images: ogImage ? [ogImage] : undefined,
      },
    };
  } catch {
    return { title: "Movie" };
  }
}

export default async function MovieDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { t, tmdbLanguage } = await getServerI18n();

  if (id.startsWith("ia-")) {
    let asset;
    try {
      asset = await findStoredMovieAsset(id.slice(3));
    } catch {
      notFound();
    }
    if (!asset) notFound();
    return (
      <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <ScrollToTopOnMount />
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">SosoNet verified movie</p>
          <h1 className="font-display text-3xl font-bold text-text sm:text-4xl">{asset.title}</h1>
          <p className="text-sm text-text-muted">Full-length file · {asset.mimeType} · {(asset.sizeBytes / (1024 * 1024)).toFixed(1)} MB</p>
        </div>
        <div className="overflow-hidden rounded-2xl border border-border bg-black">
          <video className="aspect-video w-full" controls playsInline preload="metadata" src={asset.playbackUrl}>
            Your browser does not support HTML video playback.
          </video>
        </div>
        <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-display text-lg font-bold text-text">Verified source and licence</h2>
          <p className="text-sm text-text-muted">Licence: {asset.licenseKind.replaceAll("_", " ")}</p>
          <p className="break-all text-xs text-text-muted">SHA-256: {asset.sha256}</p>
          <p className="text-xs text-text-muted">Verified: {new Date(asset.verifiedAt).toLocaleString()}</p>
          <div className="flex flex-wrap gap-4 text-sm font-semibold">
            <a className="text-accent hover:underline" href={asset.downloadUrl}>Download verified movie</a>
            <a className="text-text-muted hover:underline" href={asset.sourcePageUrl} target="_blank" rel="noopener noreferrer">Original source record</a>
          </div>
        </section>
      </main>
    );
  }

  const youtubeVideo = id.startsWith("yt-")
    ? await getNollywoodYouTubeDetail(id.slice(3))
    : null;
  if (id.startsWith("yt-") && !youtubeVideo) notFound();
  const persistedNollywoodMovie = youtubeVideo
    ? await getPersistedNollywoodMovieDetail(youtubeVideo.videoId)
    : null;

  if (id.startsWith("custom-")) {
    const entry = await getManagedTitleById(id.slice("custom-".length));
    if (!entry || entry.mediaType !== "movie" || entry.availabilityStatus === "draft") {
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

        {/* 1. Hero / Poster & Primary Movie Info */}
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
            <div className="relative mx-auto aspect-[2/3] w-44 shrink-0 overflow-hidden rounded-xl border border-white/20 bg-[#090c12] shadow-2xl sm:mx-0 sm:w-56 lg:w-64">
              <PosterArtwork
                src={posterUrl}
                alt={entry.title}
                priority
                sizes="(max-width: 640px) 176px, (max-width: 1024px) 224px, 256px"
              />
            </div>

            <div className="flex flex-1 flex-col justify-end space-y-4">
              <div className="space-y-1.5">
                {entry.availabilityStatus === "coming_soon" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#090c12]">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {t.comingSoon}
                  </span>
                ) : null}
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

              <p className="max-w-3xl text-sm leading-relaxed text-slate-100/95 sm:text-[15px]">
                {entry.overview?.trim() || "Story details for this title are not available yet."}
              </p>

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

        {/* 2. Official Trailer */}
        <InlineTrailerSection
          title={entry.title}
          youtubeKey={trailer.youtubeKey}
          videoUrl={trailer.directVideoUrl}
          posterBackdropUrl={backdropUrl}
        />

        {/* 3. Direct Watch Now & Download Movie */}
        <TitleActions
          title={entry.title}
          mediaType="movie"
          watchNowUrl={entry.watchNowUrl}
          downloadUrl={entry.downloadUrl}
        />

        {/* 4. Movie Information */}
        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="mb-4 font-display text-lg font-bold text-text">{t.movieInformation}</h2>
          <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
            {entry.releaseDate ? (
              <div>
                <dt className="text-xs uppercase tracking-wider text-text-muted">{t.releaseDateLabel}</dt>
                <dd className="mt-1 font-medium text-text">{formatDate(entry.releaseDate)}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">{t.statusLabel}</dt>
              <dd className="mt-1 font-medium text-text">
                {entry.availabilityStatus === "coming_soon" ? t.comingSoon : t.statusReleased}
              </dd>
            </div>
            {entry.productionCountry ? (
              <div>
                <dt className="text-xs uppercase tracking-wider text-text-muted">{t.countryLabel}</dt>
                <dd className="mt-1 font-medium text-text">{entry.productionCountry}</dd>
              </div>
            ) : null}
          </dl>
        </section>
      </div>
    );
  }

  const movieId = parsePositiveInt(id);
  if (!movieId && !youtubeVideo) notFound();

  const provider = getMediaProvider();
  if (!youtubeVideo && !provider.isConfigured()) {
    return (
      <div className="py-10">
        <SetupNotice />
      </div>
    );
  }

  let movie: MovieDetail;
  try {
    movie = youtubeVideo
      ? mergeVerifiedMovieDetail(
          persistedNollywoodMovie ?? undefined,
          await normalizeNollywoodYouTubeMovie(youtubeVideo, provider, tmdbLanguage),
        )
      : await provider.getMovieDetail(movieId!, undefined, tmdbLanguage);
  } catch (error) {
    if (error instanceof MediaProviderError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  const resolvedTmdbMovieId = movie.id > 0 ? movie.id : null;
  const [rawOverride, relatedReels] = await Promise.all([
    resolvedTmdbMovieId
      ? findOverrideByTmdb("movie", resolvedTmdbMovieId)
      : Promise.resolve(null),
    getRelatedReelsForMedia("movie", movie.id).catch(() => []),
  ]);
  const override = rawOverride && rawOverride.availabilityStatus !== "draft" ? rawOverride : null;

  const backdropUrl = buildImageUrl(override?.backdropUrl ?? movie.backdropPath ?? (youtubeVideo ? movie.posterPath : null), "original");
  const posterUrl =
    buildImageUrl(override?.posterUrl ?? movie.posterPath, "w500") ?? "/images/poster-fallback.svg";
  // Nollywood detail artwork uses a wide rectangular frame and fills it without letterboxing.
  const isNollywoodDetail = Boolean(youtubeVideo);
  const isLandscapePoster = !override?.posterUrl && movie.artworkType === "landscape_thumbnail";
  const overview = movie.overview?.trim() || override?.overview?.trim() || "";
  const trailer = pickPrimaryOfficialTrailer(movie.videos, override?.trailerUrl);
  const hasTrailer = Boolean(trailer.youtubeKey || trailer.directVideoUrl);
  const countries = override?.productionCountry
    ? [override.productionCountry]
    : movie.productionCountries.length > 0
      ? movie.productionCountries
      : youtubeVideo
        ? ["Nigeria"]
        : [];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Movie",
    name: movie.title,
    description: overview || undefined,
    image: posterUrl,
    datePublished: movie.releaseDate || undefined,
    genre: movie.genres.map((g) => g.name),
    aggregateRating:
      movie.voteCount > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: movie.rating.toFixed(1),
            bestRating: "10",
            ratingCount: movie.voteCount,
          }
        : undefined,
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      <ScrollToTopOnMount />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HistoryTracker media={movie} />

      {/* 1. Hero / Poster & Primary Movie Info */}
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#090c12] text-white shadow-2xl">
        {backdropUrl ? (
          <Image
            src={backdropUrl}
            alt={movie.title}
            fill
            preload
            quality={90}
            unoptimized={!isTmdbImageUrl(backdropUrl)}
            sizes="(max-width: 1600px) 100vw, 1600px"
            className={`object-cover object-center opacity-100 ${youtubeVideo ? "scale-[1.55] origin-center" : ""}`}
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
          <div className={`relative mx-auto ${isNollywoodDetail ? "aspect-video w-full max-w-[420px] shrink-0 border-0" : "aspect-[2/3] w-44 shrink-0 border border-white/20 sm:w-56 lg:w-64"} overflow-hidden rounded-xl shadow-2xl sm:mx-0`}>
            <PosterArtwork
              src={posterUrl}
              alt={movie.title}
              isLandscape={isLandscapePoster}
              fit={isNollywoodDetail ? "cover" : "contain"}
              coverZoom={isNollywoodDetail}
              priority
              sizes="(max-width: 640px) 176px, (max-width: 1024px) 224px, 256px"
            />
          </div>

          <div className="flex flex-1 flex-col justify-end space-y-4">
            <div>
              {movie.tagline ? (
                <p className="mb-1.5 text-sm italic text-amber-300/95">&ldquo;{movie.tagline}&rdquo;</p>
              ) : null}
              <h1 className="font-display text-2xl font-bold tracking-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)] sm:text-4xl lg:text-5xl">
                {movie.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-100">
              {movie.voteCount > 0 && movie.rating > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1 font-semibold backdrop-blur-md">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  {formatRating(movie.rating)}
                  <span className="text-[10px] font-bold uppercase tracking-wide text-amber-300">TMDB</span>
                  <span className="text-xs font-normal text-slate-300">
                    ({formatCompactNumber(movie.voteCount)} votes)
                  </span>
                </span>
              ) : null}
              {(formatYear(movie.releaseDate) || movie.releaseYear) ? (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-slate-200" />
                  {formatYear(movie.releaseDate) || movie.releaseYear || ""}
                </span>
              ) : null}
              {youtubeVideo && countries.length > 0 ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-slate-200" />
                  {countries.slice(0, 2).join(", ")}
                </span>
              ) : null}
              {movie.runtime && movie.runtime > 0 ? (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-slate-200" />
                  {formatRuntime(movie.runtime)}
                </span>
              ) : null}
              {movie.originalLanguage && movie.originalLanguage !== "und" ? (
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-4 w-4 text-slate-200" />
                  {getLanguageName(movie.originalLanguage)}
                </span>
              ) : null}
              {!youtubeVideo && countries.length > 0 ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-slate-200" />
                  {countries.slice(0, 2).join(", ")}
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2">
              {movie.genres.map((genre) => (
                <Link key={genre.id} href={`/movies?genre=${genre.id}`}>
                  <Badge variant="accent" className="border-accent/40 bg-accent/15 text-amber-100 hover:bg-accent/25">
                    {genre.name}
                  </Badge>
                </Link>
              ))}
            </div>

            <p className="max-w-3xl text-sm leading-relaxed text-slate-100/95 sm:text-[15px]">
              {overview || (movie.metadataEnrichmentStatus === "needs_synopsis" ? "Synopsis awaiting verified movie metadata. We will show the story details once the correct film record is confirmed." : "Story details for this title are not available yet.")}
            </p>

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
              <LibraryActionButtons media={movie} />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Official Trailer */}
      <InlineTrailerSection
        title={movie.title}
        youtubeKey={trailer.youtubeKey}
        videoUrl={trailer.directVideoUrl}
        posterBackdropUrl={backdropUrl}
      />

      {/* 3. Direct Watch Now & Download Movie */}
      <TitleActions
        title={movie.title}
        mediaType="movie"
        watchNowUrl={override?.watchNowUrl ?? movie.watchProviders?.link ?? null}
        downloadUrl={override?.downloadUrl ?? null}
        youtubeVideoId={youtubeVideo?.videoId ?? null}
      />

      {/* 4. Full Movie Information & Crew */}
      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <h2 className="mb-4 font-display text-lg font-bold text-text">{t.movieInformation}</h2>
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3 lg:grid-cols-6">
          {movie.releaseDate ? (
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">{t.releaseDateLabel}</dt>
              <dd className="mt-1 font-medium text-text">{formatDate(movie.releaseDate)}</dd>
            </div>
          ) : null}
          <div>
            <dt className="text-xs uppercase tracking-wider text-text-muted">{t.statusLabel}</dt>
            <dd className="mt-1 font-medium text-text">{movie.status}</dd>
          </div>
          {movie.originalLanguage && movie.originalLanguage !== "und" ? (
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">{t.languageLabel}</dt>
              <dd className="mt-1 font-medium text-text">{getLanguageName(movie.originalLanguage)}</dd>
            </div>
          ) : null}
          {countries.length > 0 ? (
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">{t.countryLabel}</dt>
              <dd className="mt-1 font-medium text-text">{countries.join(", ")}</dd>
            </div>
          ) : null}
          {movie.budget > 0 ? (
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">{t.budgetLabel}</dt>
              <dd className="mt-1 font-medium text-text">{formatCurrency(movie.budget)}</dd>
            </div>
          ) : null}
          {movie.revenue > 0 ? (
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">{t.revenueLabel}</dt>
              <dd className="mt-1 font-medium text-text">{formatCurrency(movie.revenue)}</dd>
            </div>
          ) : null}
        </dl>

        {movie.crew.length > 0 ? (
          <div className="mt-5 border-t border-border pt-4">
            <div className="mb-2 text-xs uppercase tracking-wider text-text-muted">
              {t.keyCrewLabel}
            </div>
            <ul className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {movie.crew.slice(0, 6).map((person) => (
                <li key={`${person.id}-${person.role}`} className="flex justify-between gap-2">
                  <Link
                    href={`/person/${person.id}`}
                    className="truncate font-medium text-text hover:text-accent"
                  >
                    {person.name}
                  </Link>
                  <span className="shrink-0 text-xs text-text-muted">{person.role}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <CastGrid title={t.topCastTitle} people={movie.cast} />

      <RelatedReelsSection title={movie.title} reels={relatedReels} />

      {movie.collection ? (
        <Link
          href={`/collection/${movie.collection.id}`}
          className="group relative flex items-center justify-between overflow-hidden rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-accent/50 sm:p-7"
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent">
              <Layers className="h-3.5 w-3.5" />
              {t.partOfCollectionLabel}
            </div>
            <h2 className="font-display text-xl font-bold text-text group-hover:text-accent sm:text-2xl">
              {movie.collection.name}
            </h2>
            <p className="text-sm text-text-muted">{t.exploreCollectionDesc} →</p>
          </div>
        </Link>
      ) : null}

      {movie.similar.length > 0 ? (
        <MediaCarousel title={t.similarMoviesTitle} items={movie.similar} />
      ) : null}

      {movie.recommendations.length > 0 ? (
        <MediaCarousel title={t.recommendedTitle} items={movie.recommendations} />
      ) : null}
    </div>
  );
}
