import "server-only";

import type { MediaSummary } from "@/lib/media-provider/types";

const RELEASE_YEAR = "2026";
const PUBLISHED_AFTER = "2026-01-01T00:00:00Z";
const PUBLISHED_BEFORE = "2027-01-01T00:00:00Z";
const CACHE_SECONDS = 21_600;

// Official, established Nigerian film-maker / production channels.
// These channel IDs are the allow-list; generic search results are never trusted.
const TRUSTED_NOLLYWOOD_CHANNELS = [
  { id: "UCbvdwZvZgdl-pPyomEmaEfg", name: "Omoni Oboli TV" },
  { id: "UCLgjn9SPLG7BxyuFB_uNfXQ", name: "BIODUNSTEPHEN TV" },
  { id: "UCzKrLr1ZD1uds-7c7vaSjVA", name: "Uche Nancy TV" },
] as const;

interface YouTubeThumbnail {
  url?: string;
}
interface YouTubeSnippet {
  title?: string;
  description?: string;
  publishedAt?: string;
  channelId?: string;
  channelTitle?: string;
  categoryId?: string;
  thumbnails?: {
    maxres?: YouTubeThumbnail;
    high?: YouTubeThumbnail;
    medium?: YouTubeThumbnail;
    default?: YouTubeThumbnail;
  };
}
interface YouTubeSearchItem {
  id?: { videoId?: string };
  snippet?: YouTubeSnippet;
}
interface YouTubeVideoItem {
  id?: string;
  snippet?: YouTubeSnippet;
  statistics?: {
    viewCount?: string;
    likeCount?: string;
    commentCount?: string;
  };
  contentDetails?: { duration?: string };
}
interface YouTubeResponse {
  items?: YouTubeVideoItem[];
  error?: { message?: string; errors?: Array<{ reason?: string }> };
}
interface NollywoodCandidate {
  id: string;
  title: string;
  description: string;
  publishedAt: string;
  channelId: string;
  channelTitle: string;
  thumbnail: string;
  durationMinutes: number;
  views: number;
  likes: number;
  comments: number;
}

export interface NollywoodYouTubeDetail {
  videoId: string;
  media: MediaSummary;
  channelTitle: string;
  views: number;
  likes: number;
  comments: number;
  durationMinutes: number;
  watchUrl: string;
}

const EXCLUDED_TITLE = /\\b(trailer|teaser|official video|music video|soundtrack|behind the scenes|review|reaction|recap|clip|short film|episode|part\\s*[2-9])\\b/i;
const FULL_MOVIE_TITLE = /\\bfull\\s+movies?\\b/i;

function parseDurationMinutes(value: string | undefined): number {
  if (!value) return 0;
  const match = value.match(/^PT(?:(\\d+)H)?(?:(\\d+)M)?(?:(\\d+)S)?$/);
  if (!match) return 0;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  return hours * 60 + minutes + seconds / 60;
}

function stableVideoId(videoId: string): number {
  let hash = 2166136261;
  for (let index = 0; index < videoId.length; index += 1) {
    hash ^= videoId.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return -((hash >>> 0) % 2_000_000_000) - 1;
}

function makeMedia(video: NollywoodCandidate): MediaSummary {
  const publishedDate = video.publishedAt.slice(0, 10);
  return {
    id: stableVideoId(video.id),
    mediaType: "movie",
    title: video.title\n      .replace(/\\s*(?:\\||-)\\s*(?:Nigerian|Nollywood) Movies? 2026.*$/i, "")\n      .replace(/\\s*\\(Full Movie\\)$/i, "")\n      .trim(),
    originalTitle: video.title,
    overview: video.description.trim(),
    posterPath: video.thumbnail,
    backdropPath: video.thumbnail,
    releaseDate: publishedDate,
    // YouTube does not provide a standard movie star rating. Never invent one.
    rating: 0,
    voteCount: 0,
    popularity: video.views,
    originalLanguage: "en",
    originCountry: ["NG"],
    genreIds: [],
    adult: false,
    href: `/movie/yt-${video.id}`,
    badgeLabel: "Nollywood",
  };
}

function isVerified2026FullMovie(video: NollywoodCandidate): boolean {
  const publishedDate = video.publishedAt.slice(0, 10);
  return (
    /^\\d{4}-\\d{2}-\\d{2}$/.test(publishedDate) &&
    publishedDate.startsWith(`${RELEASE_YEAR}-`) &&
    TRUSTED_NOLLYWOOD_CHANNELS.some((channel) => channel.id === video.channelId) &&
    FULL_MOVIE_TITLE.test(video.title) &&
    !EXCLUDED_TITLE.test(video.title) &&
    video.durationMinutes >= 60 &&
    video.views > 0 &&
    Boolean(video.thumbnail)
  );
}

function rankScore(video: NollywoodCandidate, nowMs: number): number {
  const publishedMs = Date.parse(video.publishedAt);
  const ageDays = Number.isFinite(publishedMs)
    ? Math.max(1, (nowMs - publishedMs) / 86_400_000)
    : 365;
  const viewsPerDay = video.views / ageDays;
  const likeRate = video.likes / Math.max(1, video.views);
  const commentRate = video.comments / Math.max(1, video.views);
  return (
    Math.log10(video.views + 1) * 25 +
    Math.log10(viewsPerDay + 1) * 45 +
    likeRate * 1_000 +
    commentRate * 2_000
  );
}

async function youtubeRequest<T extends YouTubeResponse>(url: URL): Promise<T> {
  const response = await fetch(url.toString(), {
    next: { revalidate: CACHE_SECONDS },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("[Nollywood YouTube] API request failed", {
      status: response.status,
      detail: detail.slice(0, 500),
    });
    throw new Error(`YouTube API returned HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

function getApiKey(): string | null {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  return key || null;
}

async function discoverCandidates(apiKey: string): Promise<NollywoodCandidate[]> {
  const searches = await Promise.allSettled(
    TRUSTED_NOLLYWOOD_CHANNELS.map(async (channel) => {
      const url = new URL("https://www.googleapis.com/youtube/v3/search");
      url.searchParams.set("part", "snippet");
      url.searchParams.set("type", "video");
      url.searchParams.set("channelId", channel.id);
      url.searchParams.set("q", "2026 full movie");
      url.searchParams.set("publishedAfter", PUBLISHED_AFTER);
      url.searchParams.set("publishedBefore", PUBLISHED_BEFORE);
      url.searchParams.set("videoDuration", "long");
      url.searchParams.set("order", "viewCount");
      url.searchParams.set("maxResults", "50");
      url.searchParams.set("key", apiKey);
      const result = await youtubeRequest<YouTubeResponse>(url);
      return (result.items ?? []).flatMap((item) => {
        const id = item.id?.videoId ?? "";
        const snippet = item.snippet;
        if (!/^[A-Za-z0-9_-]{11}$/.test(id) || !snippet?.title) return [];
        return [{
          id,
          title: snippet.title.trim(),
          description: snippet.description ?? "",
          publishedAt: snippet.publishedAt ?? "",
          channelId: snippet.channelId ?? channel.id,
          channelTitle: snippet.channelTitle ?? channel.name,
          thumbnail:
            snippet.thumbnails?.maxres?.url ??
            snippet.thumbnails?.high?.url ??
            snippet.thumbnails?.medium?.url ??
            snippet.thumbnails?.default?.url ??
            `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
          durationMinutes: 0,
          views: 0,
          likes: 0,
          comments: 0,
        }];
      });
    }),
  );

  const searchItems = searches.flatMap((result) =>
    result.status === "fulfilled" ? result.value : [],
  );
  if (searches.every((result) => result.status === "rejected")) {
    console.error("[Nollywood YouTube] All trusted-channel searches failed.");
    return [];
  }

  const unique = new Map(searchItems.map((item) => [item.id, item]));
  const candidates = [...unique.values()];
  if (candidates.length === 0) return [];

  const videos: YouTubeVideoItem[] = [];
  for (let offset = 0; offset < candidates.length; offset += 50) {
    const batch = candidates.slice(offset, offset + 50);
    const url = new URL("https://www.googleapis.com/youtube/v3/videos");
    url.searchParams.set("part", "snippet,statistics,contentDetails");
    url.searchParams.set("id", batch.map((item) => item.id).join(","));
    url.searchParams.set("key", apiKey);
    try {
      const result = await youtubeRequest<YouTubeResponse>(url);
      videos.push(...(result.items ?? []));
    } catch (error) {
      console.error("[Nollywood YouTube] Video metadata batch failed.", error);
    }
  }

  const byId = new Map(candidates.map((item) => [item.id, item]));
  return videos.flatMap((item) => {
    const id = item.id ?? "";
    const base = byId.get(id);
    const snippet = item.snippet;
    if (!base || !snippet) return [];
    const duration = parseDurationMinutes(item.contentDetails?.duration);
    const candidate: NollywoodCandidate = {
      ...base,
      title: snippet.title?.trim() || base.title,
      description: snippet.description?.trim() || base.description,
      publishedAt: snippet.publishedAt || base.publishedAt,
      channelId: snippet.channelId || base.channelId,
      channelTitle: snippet.channelTitle || base.channelTitle,
      thumbnail:
        snippet.thumbnails?.maxres?.url ??
        snippet.thumbnails?.high?.url ??
        snippet.thumbnails?.medium?.url ??
        base.thumbnail,
      durationMinutes: duration,
      views: Number(item.statistics?.viewCount ?? 0),
      likes: Number(item.statistics?.likeCount ?? 0),
      comments: Number(item.statistics?.commentCount ?? 0),
    };
    return isVerified2026FullMovie(candidate) ? [candidate] : [];
  });
}

/** Live 2026 feature films from allow-listed, established Nigerian film channels. */
export async function getTrendingNollywoodVideos(limit = 20): Promise<MediaSummary[]> {
  const apiKey = getApiKey();
  if (!apiKey) {
    console.error("[Nollywood YouTube] YOUTUBE_API_KEY is not available to the server runtime.");
    return [];
  }

  try {
    const candidates = await discoverCandidates(apiKey);
    const now = Date.now();
    return candidates
      .sort((a, b) => rankScore(b, now) - rankScore(a, now) || b.views - a.views)
      .slice(0, Math.max(0, limit))
      .map(makeMedia);
  } catch (error) {
    console.error("[Nollywood YouTube] Discovery failed; homepage will use the 2026 TMDB fallback.", error);
    return [];
  }
}

/** Re-fetches one validated YouTube movie for its SosoNet detail page. */
export async function getNollywoodYouTubeDetail(
  videoId: string,
): Promise<NollywoodYouTubeDetail | null> {
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
  const apiKey = getApiKey();
  if (!apiKey) return null;

  try {
    const url = new URL("https://www.googleapis.com/youtube/v3/videos");
    url.searchParams.set("part", "snippet,statistics,contentDetails");
    url.searchParams.set("id", videoId);
    url.searchParams.set("key", apiKey);
    const response = await youtubeRequest<YouTubeResponse>(url);
    const item = response.items?.[0];
    if (!item?.id || !item.snippet) return null;

    const trusted = TRUSTED_NOLLYWOOD_CHANNELS.find(
      (channel) => channel.id === item.snippet?.channelId,
    );
    if (!trusted) return null;

    const candidate: NollywoodCandidate = {
      id: videoId,
      title: item.snippet.title ?? "",
      description: item.snippet.description ?? "",
      publishedAt: item.snippet.publishedAt ?? "",
      channelId: item.snippet.channelId ?? "",
      channelTitle: item.snippet.channelTitle ?? trusted.name,
      thumbnail:
        item.snippet.thumbnails?.maxres?.url ??
        item.snippet.thumbnails?.high?.url ??
        item.snippet.thumbnails?.medium?.url ??
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      durationMinutes: parseDurationMinutes(item.contentDetails?.duration),
      views: Number(item.statistics?.viewCount ?? 0),
      likes: Number(item.statistics?.likeCount ?? 0),
      comments: Number(item.statistics?.commentCount ?? 0),
    };
    if (!isVerified2026FullMovie(candidate)) return null;

    return {
      videoId,
      media: makeMedia(candidate),
      channelTitle: candidate.channelTitle,
      views: candidate.views,
      likes: candidate.likes,
      comments: candidate.comments,
      durationMinutes: candidate.durationMinutes,
      watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
    };
  } catch (error) {
    console.error("[Nollywood YouTube] Detail lookup failed.", error);
    return null;
  }
}
