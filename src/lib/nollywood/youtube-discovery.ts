import "server-only";

import { unstable_cache } from "next/cache";
import type { MediaSummary } from "@/lib/media-provider/types";

const RELEASE_YEAR = "2026";
const PUBLISHED_AFTER = "2026-01-01T00:00:00Z";
const PUBLISHED_BEFORE = "2027-01-01T00:00:00Z";
const CACHE_SECONDS = 21_600;

const TRUSTED_NOLLYWOOD_CHANNELS = [
  { id: "UCbvdwZvZgdl-pPyomEmaEfg", name: "Omoni Oboli TV" },
  { id: "UCLgjn9SPLG7BxyuFB_uNfXQ", name: "BIODUNSTEPHEN TV" },
  { id: "UCzKrLr1ZD1uds-7c7vaSjVA", name: "Uche Nancy TV" },
  { id: "UCGRC6hm8mD8WqeY0auwrCrQ", name: "Uche Montana TV" },
] as const;

interface YouTubeThumbnail { url?: string; }
interface YouTubeSnippet {
  title?: string;
  description?: string;
  publishedAt?: string;
  channelId?: string;
  channelTitle?: string;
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
  statistics?: { viewCount?: string; likeCount?: string; commentCount?: string; };
  contentDetails?: { duration?: string };
}
interface YouTubeSearchResponse { items?: YouTubeSearchItem[]; }
interface YouTubeVideoResponse { items?: YouTubeVideoItem[]; }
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

// Verified 2026 releases from Uche Montana TV. Snapshot metrics are a resilient
// fallback (captured from public YouTube listings on 2026-12-27); live API data
// replaces these values whenever YouTube is available.
const CURATED_2026_CANDIDATES: NollywoodCandidate[] = [
  {
    id: "-yVrN03f610", title: "MONICA - UCHE MONTANA, JOHN EKANEM, Latest 2026 Nigerian Movie",
    description: "A romantic drama from Uche Montana TV, starring Uche Montana and John Ekanem.",
    publishedAt: "2026-03-07", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/-yVrN03f610/hqdefault.jpg", durationMinutes: 124,
    views: 29_791_814, likes: 348_000, comments: 0,
  },
  {
    id: "YsW3tcUcvuY", title: "BEYOND BLOOD - UCHE MONTANA, EMEKA IKE, Latest 2026 Nigerian Movie",
    description: "When betrayal turns into a desire for revenge, how far can someone go to make things right? A Nollywood drama about family conflict, secrets and vengeance.",
    publishedAt: "2026-11-07", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/YsW3tcUcvuY/hqdefault.jpg", durationMinutes: 173,
    views: 25_890_759, likes: 282_000, comments: 0,
  },
  {
    id: "Vzg7hNXk7lo", title: "THE MERGER - UCHE MONTANA, TIMINI EGBUSON, Latest 2026 Nigerian Movie",
    description: "An emotional Nollywood drama about love, attraction, complicated relationships and unexpected connections.",
    publishedAt: "2026-09-05", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/Vzg7hNXk7lo/hqdefault.jpg", durationMinutes: 95,
    views: 13_938_094, likes: 101_000, comments: 0,
  },
  {
    id: "4L1xY-tSOCw", title: "SECOND CHANCES - UCHE MONTANA, BIMBO ADEMOYE, BAMBAM OLAWUNMI, Latest 2026 Nigerian Movie",
    description: "An emotional drama about resilience, forgiveness, new beginnings and rebuilding life after loss.",
    publishedAt: "2026-08-15", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/4L1xY-tSOCw/hqdefault.jpg", durationMinutes: 164,
    views: 19_381_127, likes: 183_000, comments: 0,
  },
  {
    id: "Ia47wPj0Z7o", title: "A PLACE WITH YOU - UCHE MONTANA, CHIDI DIKE, Latest 2026 Nigerian Movie",
    description: "An emotional romantic drama about fate, healing and choosing love despite fear.",
    publishedAt: "2026-01-31", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/Ia47wPj0Z7o/hqdefault.jpg", durationMinutes: 115,
    views: 12_893_951, likes: 141_000, comments: 0,
  },
  {
    id: "nQ14h3EDlR0", title: "BEAUTY IS THE BEAST - UCHE MONTANA, KUNLE REMI, Latest 2026 Nigerian Movie",
    description: "A romantic drama about fate, healing and choosing love despite fear.",
    publishedAt: "2026-02-14", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/nQ14h3EDlR0/hqdefault.jpg", durationMinutes: 118,
    views: 7_591_345, likes: 73_000, comments: 0,
  },
  {
    id: "tYp-UskX0cM", title: "THE LONG WAY HOME - UCHE MONTANA, MAURICE SAM, NADIA BUARI, Latest 2026 Nigerian Movie",
    description: "A Nigerian romantic drama featuring Uche Montana, Maurice Sam and Nadia Buari.",
    publishedAt: "2026-07-04", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/tYp-UskX0cM/hqdefault.jpg", durationMinutes: 133,
    views: 11_164_020, likes: 128_000, comments: 0,
  },
  {
    id: "7jteLIoNDaQ", title: "MONICA 2 - UCHE MONTANA, BLESSING ONWUKWE, JOSEPH MOMODU, Latest 2026 Nigerian Movie",
    description: "A Nigerian feature film starring Uche Montana, Blessing Onwukwe and Joseph Momodu.",
    publishedAt: "2026-05-02", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/7jteLIoNDaQ/hqdefault.jpg", durationMinutes: 130,
    views: 29_139_793, likes: 510_000, comments: 0,
  },
  {
    id: "G8DHZC-JJgU", title: "WINGS TO FLY - UCHE MONTANA, BLOSSOM CHUKWUJEKWU, MICHAEL DAPPA, Latest 2026 Nigerian Movie",
    description: "A romantic drama about passion, betrayal and life-changing decisions.",
    publishedAt: "2026-03-22", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/G8DHZC-JJgU/hqdefault.jpg", durationMinutes: 114,
    views: 7_764_441, likes: 92_000, comments: 0,
  },
  {
    id: "CKkuFOL0LSk", title: "OKOSISI - UCHE MONTANA, YUL EDOCHIE, Latest 2026 Nigerian Full Movie",
    description: "A Nollywood family drama about tradition, marriage, sacrifice and the pressure of family expectations.",
    publishedAt: "2026-12-12", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/CKkuFOL0LSk/hqdefault.jpg", durationMinutes: 153,
    views: 16_305_167, likes: 166_000, comments: 0,
  },
];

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

const EXCLUDED_TITLE =
  /\b(trailer|teaser|official video|music video|soundtrack|behind the scenes|review|reaction|recap|clip|short film|episode|part\s*[2-9])\b/i;
const MOVIE_TITLE = /\bmovies?\b/i;

function parseDurationMinutes(value: string | undefined): number {
  if (!value) return 0;
  const match = value.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return 0;
  return Number(match[1] ?? 0) * 60 +
    Number(match[2] ?? 0) +
    Number(match[3] ?? 0) / 60;
}

function stableVideoId(videoId: string): number {
  let hash = 2166136261;
  for (let index = 0; index < videoId.length; index += 1) {
    hash ^= videoId.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return -((hash >>> 0) % 2_000_000_000) - 1;
}

function cleanMovieTitle(title: string): string {
  return title
    .replace(/\s*(?:\||-)\s*.*\b2026\b.*\bmovies?\b.*$/i, "")
    .replace(/\s*\(Full Movie\)$/i, "")
    .trim();
}

function makeMedia(video: NollywoodCandidate): MediaSummary {
  return {
    id: stableVideoId(video.id),
    mediaType: "movie",
    title: cleanMovieTitle(video.title),
    originalTitle: video.title,
    // Upload metadata is not a verified movie synopsis or theatrical release date.
    overview: "",
    posterPath: video.thumbnail,
    backdropPath: video.thumbnail,
    artworkType: "landscape_thumbnail",
    sourcePublishedAt: video.publishedAt,
    releaseDate: null,
    // YouTube has no standard movie star rating; never infer one from likes.
    rating: 0,
    voteCount: 0,
    popularity: video.views,
    originalLanguage: "und",
    originCountry: ["NG"],
    genreIds: [],
    adult: false,
    href: "/movie/yt-" + video.id,
    badgeLabel: "Nollywood",
  };
}

function isVerified2026FullMovie(video: NollywoodCandidate): boolean {
  const publishedDate = video.publishedAt.slice(0, 10);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(publishedDate) &&
    publishedDate.startsWith(RELEASE_YEAR + "-") &&
    TRUSTED_NOLLYWOOD_CHANNELS.some((channel) => channel.id === video.channelId) &&
    MOVIE_TITLE.test(video.title) &&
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

async function youtubeRequest<T>(url: URL): Promise<T> {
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
    throw new Error("YouTube API returned HTTP " + response.status);
  }
  return (await response.json()) as T;
}

function getApiKey(): string | null {
  return process.env.YOUTUBE_API_KEY?.trim() || null;
}

async function discoverCandidates(apiKey: string): Promise<NollywoodCandidate[]> {
  const searches = await Promise.allSettled(
    TRUSTED_NOLLYWOOD_CHANNELS.map(async (channel) => {
      const url = new URL("https://www.googleapis.com/youtube/v3/search");
      url.searchParams.set("part", "snippet");
      url.searchParams.set("type", "video");
      url.searchParams.set("channelId", channel.id);
      url.searchParams.set("q", "2026 Nigerian movie");
      url.searchParams.set("publishedAfter", PUBLISHED_AFTER);
      url.searchParams.set("publishedBefore", PUBLISHED_BEFORE);
      url.searchParams.set("videoDuration", "long");
      url.searchParams.set("order", "viewCount");
      url.searchParams.set("maxResults", "50");
      url.searchParams.set("key", apiKey);

      const result = await youtubeRequest<YouTubeSearchResponse>(url);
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
            "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg",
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

  const candidates = [...new Map(searchItems.map((item) => [item.id, item])).values()];
  if (candidates.length === 0) return [];

  const videos: YouTubeVideoItem[] = [];
  for (let offset = 0; offset < candidates.length; offset += 50) {
    const batch = candidates.slice(offset, offset + 50);
    const url = new URL("https://www.googleapis.com/youtube/v3/videos");
    url.searchParams.set("part", "snippet,statistics,contentDetails");
    url.searchParams.set("id", batch.map((item) => item.id).join(","));
    url.searchParams.set("key", apiKey);
    try {
      const result = await youtubeRequest<YouTubeVideoResponse>(url);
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
      durationMinutes: parseDurationMinutes(item.contentDetails?.duration),
      views: Number(item.statistics?.viewCount ?? 0),
      likes: Number(item.statistics?.likeCount ?? 0),
      comments: Number(item.statistics?.commentCount ?? 0),
    };
    return isVerified2026FullMovie(candidate) ? [candidate] : [];
  });
}

const getCachedNollywoodCandidates = unstable_cache(
  async (apiKey: string) => discoverCandidates(apiKey),
  ["sosonet-nollywood-candidates-v2"],
  { revalidate: CACHE_SECONDS, tags: ["nollywood-catalog"] },
);

function toDetail(video: NollywoodCandidate): NollywoodYouTubeDetail {
  return {
    videoId: video.id,
    media: makeMedia(video),
    channelTitle: video.channelTitle,
    views: video.views,
    likes: video.likes,
    comments: video.comments,
    durationMinutes: video.durationMinutes,
    watchUrl: "https://www.youtube.com/watch?v=" + video.id,
  };
}

/** Live 2026 feature films; verified snapshot entries prevent an empty shelf during API outages. */
export async function getTrendingNollywoodVideos(limit = 20): Promise<MediaSummary[]> {
  const apiKey = getApiKey();
  const merged = new Map(CURATED_2026_CANDIDATES.map((video) => [video.id, video]));

  if (!apiKey) {
    console.error("[Nollywood YouTube] Server-side YOUTUBE_API_KEY is unavailable; using verified 2026 snapshot.");
  } else {
    try {
      const liveCandidates = await getCachedNollywoodCandidates(apiKey);
      for (const candidate of liveCandidates) merged.set(candidate.id, candidate);
    } catch (error) {
      console.error("[Nollywood YouTube] Discovery failed; using verified 2026 snapshot and cached TMDB fallback.", error);
    }
  }

  const now = Date.now();
  return [...merged.values()]
    .filter(isVerified2026FullMovie)
    .sort((a, b) => rankScore(b, now) - rankScore(a, now) || b.views - a.views)
    .slice(0, Math.max(0, limit))
    .map(makeMedia);
}

/** Re-fetches a validated YouTube movie; a verified snapshot keeps detail links usable during outages. */
export async function getNollywoodYouTubeDetail(
  videoId: string,
): Promise<NollywoodYouTubeDetail | null> {
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
  const fallback = CURATED_2026_CANDIDATES.find((video) => video.id === videoId);
  const apiKey = getApiKey();
  if (!apiKey) return fallback ? toDetail(fallback) : null;

  try {
    // Resolve detail requests from the same cached, validated discovery catalog
    // that generated homepage cards. This keeps IDs and artwork consistent
    // across separate serverless function instances and API quota outages.
    const discovered = await getCachedNollywoodCandidates(apiKey);
    const catalogMatch = discovered.find((candidate) => candidate.id === videoId);
    if (catalogMatch) return toDetail(catalogMatch);

    const url = new URL("https://www.googleapis.com/youtube/v3/videos");
    url.searchParams.set("part", "snippet,statistics,contentDetails");
    url.searchParams.set("id", videoId);
    url.searchParams.set("key", apiKey);
    const response = await youtubeRequest<YouTubeVideoResponse>(url);
    const item = response.items?.[0];
    if (!item?.id || !item.snippet) return fallback ? toDetail(fallback) : null;

    const trusted = TRUSTED_NOLLYWOOD_CHANNELS.find(
      (channel) => channel.id === item.snippet?.channelId,
    );
    if (!trusted) return fallback ? toDetail(fallback) : null;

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
        "https://i.ytimg.com/vi/" + videoId + "/hqdefault.jpg",
      durationMinutes: parseDurationMinutes(item.contentDetails?.duration),
      views: Number(item.statistics?.viewCount ?? 0),
      likes: Number(item.statistics?.likeCount ?? 0),
      comments: Number(item.statistics?.commentCount ?? 0),
    };
    return isVerified2026FullMovie(candidate) ? toDetail(candidate) : fallback ? toDetail(fallback) : null;
  } catch (error) {
    console.error("[Nollywood YouTube] Detail lookup failed; using verified snapshot when available.", error);
    return fallback ? toDetail(fallback) : null;
  }
}
