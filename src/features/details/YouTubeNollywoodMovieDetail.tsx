import Image from "next/image";
import { CalendarDays, Clock3, Eye, ThumbsUp, Play } from "lucide-react";
import { ScrollToTopOnMount } from "@/components/layout/ScrollToTopOnMount";
import { formatCompactNumber, formatDate, formatRuntime } from "@/lib/format";
import type { NollywoodYouTubeDetail } from "@/lib/nollywood/youtube-discovery";

export function YouTubeNollywoodMovieDetail({
  video,
}: {
  video: NollywoodYouTubeDetail;
}) {
  const poster = video.media.posterPath ?? "/images/poster-fallback.svg";

  return (
    <div className="space-y-8 sm:space-y-10">
      <ScrollToTopOnMount />
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#090c12] text-white shadow-2xl">
        <div className="absolute inset-0">
          <Image
            src={poster}
            alt=""
            fill
            priority
            unoptimized
            sizes="100vw"
            className="object-cover opacity-25 blur-sm"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-[#090c12]/95 via-[#090c12]/85 to-[#090c12]/65" />
        <div className="relative flex flex-col gap-6 p-5 sm:flex-row sm:gap-8 sm:p-8 lg:p-10">
          <div className="relative mx-auto aspect-[2/3] w-44 shrink-0 overflow-hidden rounded-xl border border-white/20 shadow-2xl sm:mx-0 sm:w-56 lg:w-64">
            <Image
              src={poster}
              alt={video.media.title}
              fill
              priority
              unoptimized
              sizes="(max-width: 640px) 176px, (max-width: 1024px) 224px, 256px"
              className="object-cover"
            />
          </div>
          <div className="flex flex-1 flex-col justify-end space-y-4">
            <span className="w-fit rounded-md bg-emerald-500/20 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-200">
              2026 Nollywood · Official YouTube release
            </span>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
              {video.media.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-100">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" />
                {formatDate(video.media.releaseDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="h-4 w-4" />
                {formatRuntime(video.durationMinutes)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Eye className="h-4 w-4" />
                {formatCompactNumber(video.views)} views
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ThumbsUp className="h-4 w-4" />
                {formatCompactNumber(video.likes)} likes
              </span>
            </div>
            <p className="text-sm text-slate-200">
              Published by <strong className="text-white">{video.channelTitle}</strong>
            </p>
            {video.media.overview ? (
              <p className="max-w-3xl whitespace-pre-line text-sm leading-relaxed text-slate-100/95 sm:text-[15px]">
                {video.media.overview}
              </p>
            ) : null}
            <a
              href={video.watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 w-fit items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-contrast shadow-sm transition-colors hover:bg-accent-hover"
            >
              <Play className="h-5 w-5 fill-current" />
              Watch Now on YouTube
            </a>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-black">
        <div className="aspect-video w-full">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.videoId}`}
            title={`${video.media.title} — full movie`}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
      </section>
    </div>
  );
}
