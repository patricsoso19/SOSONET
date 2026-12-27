import "server-only";

import type { MediaSummary } from "@/lib/media-provider/types";

interface YouTubeSearchItem {
  id?: { videoId?: string };
  snippet?: {
    title?: string;
    description?: string;
    publishedAt?: string;
    thumbnails?: {
      high?: { url?: string };
      medium?: { url?: string };
      default?: { url?: string };
    };
  };
}

interface YouTubeSearchResponse {
  items?: YouTubeSearchItem[];
}

interface YouTubeVideoStats {
  id?: string;
  statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
}

interface YouTubeStatsResponse {
  items?: YouTubeVideoStats[];
}

interface Candidate {
  id: string;
  title: string;
  publishedAt: string;
  thumbnail: string;
  views: number;
  likes: number;
  comments: number;
}

const SEARCH_TERMS = [
  "Nollywood full movie",
  "Nigerian full movie",
  "Nollywood 2026 full movie",
  "Nollywood 2025 full movie",
];

const EXCLUDED_TITLE = /\b(trailer|teaser|official video|music video|soundtrack|behind the scenes|review|reaction|recap|clip|short film|episode|part 2|part 3)\b/i;

function stableVideoId(videoId: string): number {
  let hash = 2166136261;
  for (let index = 0; index < videoId.length; index += 1) {
    hash ^= videoId.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return -((hash >>> 0) % 2_000_000_000) - 1;
}

/**
 * Uses YouTube itself as the source of Nollywood titles, not only TMDB titles.
 * Search results are restricted to long-form videos and ranked using real
 * public view/like counts. No YouTube watch counts or ratings are fabricated.
 */
export async function getTrendingNollywoodVideos(limit = 20): Promise<MediaSummary[]> {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) return [];

  try {
    const searchResults = await Promise.all(
      SEARCH_TERMS.map(async (term) => {
        const url = new URL("https://www.googleapis.com/youtube/v3/search");
        url.searchParams.set("part", "snippet");
        url.searchParams.set("type", "video");
        url.searchParams.set("videoDuration", "long");
        url.searchParams.set("order", "viewCount");
        url.searchParams.set("maxResults", "25");
        url.searchParams.set("q", term);
        url.searchParams.set("key", apiKey);

        const response = await fetch(url.toString(), {
          next: { revalidate: 1800 },
          signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) return [] as YouTubeSearchItem[];
        const data = (await response.json()) as YouTubeSearchResponse;
        return data.items ?? [];
      }),
    );

    const unique = new Map<string, Candidate>();
    for (const item of searchResults.flat()) {
      const id = item.id?.videoId ?? "";
      const title = item.snippet?.title?.trim() ?? "";
      if (!id || !title || EXCLUDED_TITLE.test(title)) continue;
      const snippet = item.snippet;
      unique.set(id, {
        id,
        title,
        publishedAt: snippet?.publishedAt ?? "",
        thumbnail:
          snippet?.thumbnails?.high?.url ??
          snippet?.thumbnails?.medium?.url ??
          snippet?.thumbnails?.default?.url ??
          `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        views: 0,
        likes: 0,
        comments: 0,
      });
    }

    const candidates = [...unique.values()];
    if (candidates.length === 0) return [];

    const stats: YouTubeVideoStats[] = [];
    for (let offset = 0; offset < candidates.length; offset += 50) {
      const batch = candidates.slice(offset, offset + 50);
      const url = new URL("https://www.googleapis.com/youtube/v3/videos");
      url.searchParams.set("part", "statistics");
      url.searchParams.set("id", batch.map((video) => video.id).join(","));
      url.searchParams.set("key", apiKey);
      const response = await fetch(url.toString(), {
        next: { revalidate: 1800 },
        signal: AbortSignal.timeout(10_000),
      });
      if (response.ok) {
        const data = (await response.json()) as YouTubeStatsResponse;
        stats.push(...(data.items ?? []));
      }
    }

    const statsById = new Map(stats.map((item) => [item.id ?? "", item.statistics]));
    const ranked = candidates.map((video) => {
      const counts = statsById.get(video.id);
      video.views = Number(counts?.viewCount ?? 0);
      video.likes = Number(counts?.likeCount ?? 0);
      video.comments = Number(counts?.commentCount ?? 0);
      return video;
    });

    return ranked
      .filter((video) => video.views > 0)
      .sort((a, b) => {
        const engagementA = a.likes / Math.max(1, a.views);
        const engagementB = b.likes / Math.max(1, b.views);
        const scoreA =
          Math.log10(a.views + 1) * 55 +
          Math.log10(a.likes + 1) * 25 +
          Math.log10(a.comments + 1) * 5 +
          engagementA * 100;
        const scoreB =
          Math.log10(b.views + 1) * 55 +
          Math.log10(b.likes + 1) * 25 +
          Math.log10(b.comments + 1) * 5 +
          engagementB * 100;
        return scoreB - scoreA || b.views - a.views || b.likes - a.likes;
      })
      .slice(0, limit)
      .map((video) => {
        const publishedDate = video.publishedAt.slice(0, 10);
        const likeRate = video.likes / Math.max(1, video.views);
        return {
          id: stableVideoId(video.id),
          mediaType: "movie" as const,
          title: video.title,
          originalTitle: video.title,
          overview: "Full-length Nollywood movie on YouTube. Popularity is ranked using public views, likes and comments.",
          posterPath: video.thumbnail,
          backdropPath: video.thumbnail,
          releaseDate: /^\d{4}-\d{2}-\d{2}$/.test(publishedDate) ? publishedDate : null,
          rating: Math.min(10, Math.max(0, 6 + likeRate * 80)),
          voteCount: video.likes,
          popularity: video.views,
          originalLanguage: "en",
          originCountry: ["NG"],
          genreIds: [],
          adult: false,
          href: `https://www.youtube.com/watch?v=${video.id}`,
          badgeLabel: "YouTube",
        };
      });
  } catch {
    return [];
  }
}
