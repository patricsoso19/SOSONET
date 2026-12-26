import "server-only";
import { z } from "zod";
import { getAiProviderConfig } from "@/lib/ai/config";
import { getMediaProvider } from "@/lib/media-provider";
import type { ReelGenreTag } from "../types";
import { classifyDefaultRights, isLikelyTrailerText } from "./rights";
import type { DiscoveryCandidate, IntegrationStatus, SourcePlatform } from "./types";

export interface SourceDiscoveryResult {
  candidates: DiscoveryCandidate[];
  quotaUsed: number;
  error: string | null;
  retryable: boolean;
}

export interface DiscoverySourceAdapter {
  platform: SourcePlatform;
  discover(input: {
    query: string;
    genre?: ReelGenreTag | "all";
    maxResults?: number;
  }): Promise<SourceDiscoveryResult>;
}

const sourceRegistry = new Map<SourcePlatform, DiscoverySourceAdapter>();

/**
 * Registers an authorized discovery source adapter so new platforms can be
 * integrated later without rewriting the discovery pipeline.
 */
export function registerDiscoverySource(adapter: DiscoverySourceAdapter): void {
  sourceRegistry.set(adapter.platform, adapter);
}

export function getRegisteredDiscoverySources(): SourcePlatform[] {
  return [...sourceRegistry.keys()];
}

function getMetaGraphApiVersion(): string {
  const configured = process.env.META_GRAPH_API_VERSION?.trim();
  return configured && /^v\d+\.\d+$/.test(configured) ? configured : "v27.0";
}

interface TikTokAccountConfig {
  accessToken: string;
  creatorName?: string;
  creatorHandle?: string;
}

interface FacebookPageAccountConfig {
  pageId: string;
  accessToken: string;
  pageName?: string;
}

function getTikTokAccounts(): TikTokAccountConfig[] {
  const raw = process.env.TIKTOK_ACCESS_TOKENS_JSON?.trim();
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed
          .map((item): TikTokAccountConfig | null => {
            if (typeof item === "string" && item.trim()) return { accessToken: item.trim() };
            if (!item || typeof item !== "object") return null;
            const record = item as Record<string, unknown>;
            if (typeof record.accessToken !== "string" || !record.accessToken.trim()) return null;
            return {
              accessToken: record.accessToken.trim(),
              creatorName: typeof record.creatorName === "string" ? record.creatorName.trim().slice(0, 80) : undefined,
              creatorHandle: typeof record.creatorHandle === "string" ? record.creatorHandle.trim().slice(0, 60) : undefined,
            };
          })
          .filter((item): item is TikTokAccountConfig => Boolean(item))
          .slice(0, 5);
      }
    } catch {
      return [];
    }
  }
  const single = process.env.TIKTOK_ACCESS_TOKEN?.trim();
  return single ? [{ accessToken: single }] : [];
}

function getFacebookPageAccounts(): FacebookPageAccountConfig[] {
  const raw = process.env.FACEBOOK_PAGE_ACCOUNTS_JSON?.trim();
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed
          .map((item): FacebookPageAccountConfig | null => {
            if (!item || typeof item !== "object") return null;
            const record = item as Record<string, unknown>;
            if (
              typeof record.pageId !== "string" ||
              !record.pageId.trim() ||
              typeof record.accessToken !== "string" ||
              !record.accessToken.trim()
            ) return null;
            return {
              pageId: record.pageId.trim(),
              accessToken: record.accessToken.trim(),
              pageName: typeof record.pageName === "string" ? record.pageName.trim().slice(0, 80) : undefined,
            };
          })
          .filter((item): item is FacebookPageAccountConfig => Boolean(item))
          .slice(0, 5);
      }
    } catch {
      return [];
    }
  }
  const token = process.env.FACEBOOK_PAGE_ACCESS_TOKEN?.trim();
  const pageId = process.env.FACEBOOK_PAGE_ID?.trim();
  return token && pageId ? [{ pageId, accessToken: token }] : [];
}

function missingVars(vars: string[]): string[] {
  return vars.filter((name) => !process.env[name]?.trim());
}

/**
 * Parses an ISO-8601 duration such as "PT1M12S" or "PT45S" into seconds.
 */
export function parseIsoDurationSeconds(raw: string | undefined): number | null {
  if (!raw) return null;
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(raw.trim());
  if (!match) return null;
  const hours = Number.parseInt(match[1] ?? "0", 10);
  const mins = Number.parseInt(match[2] ?? "0", 10);
  const secs = Number.parseInt(match[3] ?? "0", 10);
  const total = hours * 3600 + mins * 60 + secs;
  return total > 0 ? total : null;
}

/**
 * Returns truthful configuration status of every external integration.
 * NEVER leaks secret values.
 */
export function getIntegrationStatuses(): IntegrationStatus[] {
  const youtubeMissing = missingVars(["YOUTUBE_API_KEY"]);
  const tiktokMissing = getTikTokAccounts().length ? [] : ["TIKTOK_ACCESS_TOKEN or TIKTOK_ACCESS_TOKENS_JSON"];
  const igMissing = missingVars(["INSTAGRAM_GRAPH_ACCESS_TOKEN", "INSTAGRAM_IG_USER_ID"]);
  const fbMissing = getFacebookPageAccounts().length ? [] : ["FACEBOOK_PAGE_ACCESS_TOKEN + FACEBOOK_PAGE_ID or FACEBOOK_PAGE_ACCOUNTS_JSON"];
  const licensedMissing = missingVars(["LICENSED_VIDEO_FEED_URL"]);
  const dbMissing = missingVars(["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]);
  const aiConfig = getAiProviderConfig();
  const tmdbConfigured = getMediaProvider().isConfigured();

  return [
    {
      id: "youtube_shorts_api",
      name: "YouTube Data API v3 (Shorts / Clips)",
      category: "video_source",
      configured: youtubeMissing.length === 0,
      mode: youtubeMissing.length === 0 ? "embed_only" : "unconfigured",
      requiredEnvVars: ["YOUTUBE_API_KEY"],
      missingEnvVars: youtubeMissing,
      notes:
        youtubeMissing.length === 0
          ? "Configured. Searches embeddable short clips and embeds via youtube-nocookie.com only."
          : "Add YOUTUBE_API_KEY to discover official embeddable short movie scenes via YouTube Data API v3.",
    },
    {
      id: "tiktok_official_api",
      name: "TikTok Official Developer / Embed API",
      category: "video_source",
      configured: tiktokMissing.length === 0,
      mode: tiktokMissing.length === 0 ? "live" : "unconfigured",
      requiredEnvVars: ["TIKTOK_ACCESS_TOKEN or TIKTOK_ACCESS_TOKENS_JSON"],
      missingEnvVars: tiktokMissing,
      notes:
        "Reads videos from up to five authorized TikTok creator accounts using the official Display API video.list scope; it cannot search arbitrary public accounts.",
    },
    {
      id: "instagram_graph_api",
      name: "Instagram Graph API (Permitted Accounts)",
      category: "video_source",
      configured: igMissing.length === 0,
      mode: igMissing.length === 0 ? "live" : "unconfigured",
      requiredEnvVars: ["INSTAGRAM_GRAPH_ACCESS_TOKEN", "INSTAGRAM_IG_USER_ID"],
      missingEnvVars: igMissing,
      notes:
        "Reads connected account Reels and optional allowlisted public professional profiles via Business Discovery (requires Meta approval). It cannot access private/personal profiles or crawl arbitrary feeds.",
    },
    {
      id: "facebook_video_api",
      name: "Facebook Graph API (Authorized Page Video Posts)",
      category: "video_source",
      configured: fbMissing.length === 0,
      mode: fbMissing.length === 0 ? "live" : "unconfigured",
      requiredEnvVars: ["FACEBOOK_PAGE_ACCESS_TOKEN + FACEBOOK_PAGE_ID or FACEBOOK_PAGE_ACCOUNTS_JSON"],
      missingEnvVars: fbMissing,
      notes:
        "Reads video attachments from up to five authorized Page post feeds. Facebook does not expose a readable Page Reels listing through this API; no public-feed scraping.",
    },
    {
      id: "licensed_provider",
      name: "Licensed Video Provider Feed",
      category: "video_source",
      configured: licensedMissing.length === 0,
      mode: licensedMissing.length === 0 ? "live" : "unconfigured",
      requiredEnvVars: ["LICENSED_VIDEO_FEED_URL"],
      missingEnvVars: licensedMissing,
      notes:
        licensedMissing.length === 0
          ? "Configured. Pulls validated JSON feed items; rights default to pending_verification unless explicitly licensed."
          : "Optional: set LICENSED_VIDEO_FEED_URL (and optional LICENSED_VIDEO_FEED_TOKEN) for partner-licensed clip feeds.",
    },
    {
      id: "creator_upload",
      name: "Authorized Creator Submissions",
      category: "video_source",
      configured: true,
      mode: "live",
      requiredEnvVars: [],
      missingEnvVars: [],
      notes: "Available via admin curation workflow. Submissions default to pending_verification rights.",
    },
    {
      id: "admin_curated",
      name: "Administrator-Curated Short Scenes",
      category: "video_source",
      configured: true,
      mode: "live",
      requiredEnvVars: [],
      missingEnvVars: [],
      notes: "Available in /admin/reels with TMDB lookup and explicit rights tracking.",
    },
    {
      id: "tmdb",
      name: "TMDB Metadata API",
      category: "metadata",
      configured: tmdbConfigured,
      mode: tmdbConfigured ? "live" : "unconfigured",
      requiredEnvVars: ["TMDB_READ_ACCESS_TOKEN"],
      missingEnvVars: tmdbConfigured ? [] : ["TMDB_READ_ACCESS_TOKEN or TMDB_API_KEY"],
      notes: "Grounds AI movie scene matches in real TMDB IDs, posters, genres, and overviews.",
    },
    {
      id: "ai_identifier",
      name: "Movie Scene AI Identifier (Gemini / OpenAI)",
      category: "ai",
      configured: Boolean(aiConfig),
      mode: aiConfig ? "live" : "unconfigured",
      requiredEnvVars: ["GEMINI_API_KEY"],
      missingEnvVars: aiConfig ? [] : ["GEMINI_API_KEY (or OPENAI_API_KEY)"],
      notes: aiConfig
        ? `Using ${aiConfig.provider} (${aiConfig.model}) for scene identification and caption suggestions.`
        : "Without an LLM key, identification uses conservative metadata matching against TMDB only.",
    },
    {
      id: "database",
      name: "Supabase PostgreSQL Persistence",
      category: "database",
      configured: dbMissing.length === 0,
      mode: dbMissing.length === 0 ? "live" : "unconfigured",
      requiredEnvVars: ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"],
      missingEnvVars: dbMissing,
      notes:
        dbMissing.length === 0
          ? "Supabase PostgREST is configured for the Reels catalog, discovery history, engagement, analytics, and viewer watch history. Apply docs/database/schema.sql before publishing."
          : "Using local JSON fallback under ./data (ephemeral on Netlify serverless functions). Configure Supabase URL and service-role key for durable Reels storage.",
    },
  ];
}

interface YouTubeSearchResponse {
  items?: {
    id?: { videoId?: string };
    snippet?: {
      title?: string;
      description?: string;
      channelTitle?: string;
      publishedAt?: string;
      thumbnails?: {
        high?: { url?: string };
        medium?: { url?: string };
      };
    };
  }[];
  error?: { message?: string };
}

interface YouTubeVideosResponse {
  items?: {
    id?: string;
    contentDetails?: {
      duration?: string;
      regionRestriction?: { allowed?: string[]; blocked?: string[] };
    };
    status?: { embeddable?: boolean; privacyStatus?: string; uploadStatus?: string; madeForKids?: boolean };
  }[];
}

async function verifyYouTubeEmbedPlayable(videoId: string): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5_000);
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`;
    const res = await fetch(oembedUrl, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Official YouTube Data API v3 short-clip search.
 * - Strictly embeddable public processed videos (verified via videos.list + oEmbed)
 * - Short duration (10s - 180s)
 * - Filters out promotional movie trailers, teasers, TV spots, ads, reviews & reactions
 * - Prioritizes recent 2022-2026 movie scenes
 * - Uses official youtube-nocookie.com embed only (no copying/downloading)
 */
export async function discoverFromYouTubeShortsApi(input: {
  query: string;
  genre?: ReelGenreTag | "all";
  maxResults?: number;
}): Promise<SourceDiscoveryResult> {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    return {
      candidates: [],
      quotaUsed: 0,
      error: "YOUTUBE_API_KEY is not configured. Add it to enable YouTube Data API v3 discovery.",
      retryable: false,
    };
  }

  const genreHint = input.genre && input.genre !== "all" ? ` ${input.genre}` : "";
  const searchQuery = `${input.query}${genreHint} movie scene -trailer -teaser -review -reaction -explained`.trim();
  const maxResults = Math.min(Math.max(input.maxResults ?? 8, 1), 20);

  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.searchParams.set("part", "snippet");
  url.searchParams.set("type", "video");
  url.searchParams.set("videoEmbeddable", "true");
  url.searchParams.set("videoDuration", "short");
  url.searchParams.set("safeSearch", "moderate");
  url.searchParams.set("publishedAfter", "2022-01-01T00:00:00Z");
  url.searchParams.set("maxResults", String(maxResults));
  url.searchParams.set("q", searchQuery);
  url.searchParams.set("key", apiKey);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  let quotaUsed = 0;

  try {
    const res = await fetch(url.toString(), { signal: controller.signal });
    quotaUsed += 100;
    const data = (await res.json().catch(() => null)) as YouTubeSearchResponse | null;
    if (!res.ok) {
      const retryable = res.status === 429 || res.status >= 500;
      return {
        candidates: [],
        quotaUsed,
        error: data?.error?.message ?? `YouTube Data API returned HTTP ${res.status}.`,
        retryable,
      };
    }

    const rawItems = (data?.items ?? []).filter((it) => Boolean(it.id?.videoId && it.snippet?.title));
    const videoIds = rawItems.map((it) => it.id!.videoId!).slice(0, 20);

    // Optional second lookup (1 quota unit) to confirm embeddability & exact duration
    const metaById = new Map<string, { duration: number | null; embeddable: boolean }>();
    if (videoIds.length > 0) {
      try {
        const metaUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
        metaUrl.searchParams.set("part", "contentDetails,status");
        metaUrl.searchParams.set("id", videoIds.join(","));
        metaUrl.searchParams.set("key", apiKey);
        const metaRes = await fetch(metaUrl.toString(), { signal: controller.signal });
        quotaUsed += 1;
        if (metaRes.ok) {
          const metaJson = (await metaRes.json()) as YouTubeVideosResponse;
          for (const v of metaJson.items ?? []) {
            if (!v.id) continue;
            metaById.set(v.id, {
              duration: parseIsoDurationSeconds(v.contentDetails?.duration),
              embeddable:
                v.status?.embeddable === true &&
                v.status?.privacyStatus === "public" &&
                (v.status?.uploadStatus === undefined || v.status.uploadStatus === "processed") &&
                !(v.contentDetails?.regionRestriction?.blocked?.length ?? 0),
            });
          }
        }
      } catch {
        // Proceed with search snippet data if detail lookup fails transiently
      }
    }

    const rights = classifyDefaultRights("youtube_shorts_api");
    const candidates: DiscoveryCandidate[] = [];

    for (const item of rawItems) {
      const videoId = item.id!.videoId!;
      const snippet = item.snippet!;
      const meta = metaById.get(videoId);
      if (!meta || !meta.embeddable || !meta.duration || meta.duration < 10 || meta.duration > 180) continue;

      const title = snippet.title!;
      const caption = snippet.description ?? "";
      const hashtags = [...caption.matchAll(/#([a-z0-9_]+)/gi)].map((m) => m[1]!).slice(0, 10);

      // Explicitly drop movie trailers, ads, reviews, reactions, teasers, etc.
      if (isLikelyTrailerText(title, caption, hashtags).isTrailer) continue;

      // Confirm live embeddability via official YouTube oEmbed endpoint
      const oembedOk = await verifyYouTubeEmbedPlayable(videoId);
      if (!oembedOk) continue;

      candidates.push({
        sourcePlatform: "youtube_shorts_api",
        sourceVideoId: videoId,
        sourceType: "youtube_shorts",
        videoUrl: null,
        embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?enablejsapi=1&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3`,
        thumbnailUrl: snippet.thumbnails?.high?.url ?? snippet.thumbnails?.medium?.url ?? null,
        creatorName: snippet.channelTitle ?? "YouTube",
        creatorHandle: null,
        creatorAvatarUrl: null,
        title,
        caption: caption.slice(0, 300),
        hashtags,
        durationSeconds: meta?.duration ?? 60,
        rightsStatus: rights.rightsStatus,
        rightsBasis: rights.rightsBasis,
        publishedAt: snippet.publishedAt,
        explicitGenres: input.genre && input.genre !== "all" ? [input.genre] : undefined,
      });
    }

    return { candidates, quotaUsed, error: null, retryable: false };
  } catch (err) {
    return {
      candidates: [],
      quotaUsed,
      error: `YouTube Data API request failed: ${(err as Error).message}`,
      retryable: true,
    };
  } finally {
    clearTimeout(timeout);
  }
}

const licensedFeedItemSchema = z.object({
  id: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(200),
  caption: z.string().trim().max(1000).optional().default(""),
  videoUrl: z.string().trim().url().nullable().optional().default(null),
  embedUrl: z.string().trim().url().nullable().optional().default(null),
  thumbnailUrl: z.string().trim().url().nullable().optional().default(null),
  creatorName: z.string().trim().min(1).max(80).default("Licensed Partner"),
  creatorHandle: z.string().trim().max(60).nullable().optional().default(null),
  hashtags: z.array(z.string().trim().min(1).max(40)).max(12).optional().default([]),
  durationSeconds: z.number().int().min(1).max(600).nullable().optional().default(null),
  rightsStatus: z
    .enum([
      "authorized_host",
      "official_embed_only",
      "pending_verification",
      "permission_required",
      "rights_expired",
      "unauthorized_blocked",
    ])
    .optional(),
  rightsBasis: z.string().trim().max(300).optional(),
  rightsExpiresAt: z.string().trim().nullable().optional().default(null),
  transcript: z.string().trim().max(2000).nullable().optional().default(null),
  publishedAt: z.string().trim().optional(),
});

export async function discoverFromLicensedFeed(input: {
  query: string;
  genre?: ReelGenreTag | "all";
  maxResults?: number;
}): Promise<SourceDiscoveryResult> {
  const feedUrl = process.env.LICENSED_VIDEO_FEED_URL?.trim();
  if (!feedUrl) {
    return {
      candidates: [],
      quotaUsed: 0,
      error: "LICENSED_VIDEO_FEED_URL is not configured.",
      retryable: false,
    };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(feedUrl);
    if (parsedUrl.protocol !== "https:") {
      return {
        candidates: [],
        quotaUsed: 0,
        error: "LICENSED_VIDEO_FEED_URL must use HTTPS.",
        retryable: false,
      };
    }
  } catch {
    return {
      candidates: [],
      quotaUsed: 0,
      error: "LICENSED_VIDEO_FEED_URL is not a valid URL.",
      retryable: false,
    };
  }

  parsedUrl.searchParams.set("q", input.query);
  if (input.genre && input.genre !== "all") parsedUrl.searchParams.set("genre", input.genre);
  parsedUrl.searchParams.set("limit", String(Math.min(Math.max(input.maxResults ?? 8, 1), 20)));

  const token = process.env.LICENSED_VIDEO_FEED_TOKEN?.trim();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetch(parsedUrl.toString(), {
      signal: controller.signal,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) {
      return {
        candidates: [],
        quotaUsed: 1,
        error: `Licensed feed returned HTTP ${res.status}.`,
        retryable: res.status === 429 || res.status >= 500,
      };
    }
    const rawJson = (await res.json().catch(() => null)) as { items?: unknown[] } | unknown[] | null;
    const rawItems = Array.isArray(rawJson)
      ? rawJson
      : Array.isArray(rawJson?.items)
        ? rawJson.items
        : [];
    const defaultRights = classifyDefaultRights("licensed_provider");
    const candidates: DiscoveryCandidate[] = [];
    for (const rawItem of rawItems) {
      const parsed = licensedFeedItemSchema.safeParse(rawItem);
      if (!parsed.success) continue;
      const item = parsed.data;
      if (isLikelyTrailerText(item.title, item.caption, item.hashtags).isTrailer) continue;
      candidates.push({
        sourcePlatform: "licensed_provider",
        sourceVideoId: item.id,
        sourceType: item.videoUrl ? "direct_video" : "youtube_shorts",
        videoUrl: item.videoUrl,
        embedUrl: item.embedUrl,
        thumbnailUrl: item.thumbnailUrl,
        creatorName: item.creatorName,
        creatorHandle: item.creatorHandle,
        creatorAvatarUrl: null,
        title: item.title,
        caption: item.caption,
        transcript: item.transcript,
        hashtags: item.hashtags,
        durationSeconds: item.durationSeconds,
        rightsStatus: item.rightsStatus ?? defaultRights.rightsStatus,
        rightsBasis: item.rightsBasis ?? defaultRights.rightsBasis,
        rightsExpiresAt: item.rightsExpiresAt,
        publishedAt: item.publishedAt,
        explicitGenres: input.genre && input.genre !== "all" ? [input.genre] : undefined,
      });
    }
    return { candidates, quotaUsed: 1, error: null, retryable: false };
  } catch (err) {
    return {
      candidates: [],
      quotaUsed: 0,
      error: `Licensed provider feed failed: ${(err as Error).message}`,
      retryable: true,
    };
  } finally {
    clearTimeout(timeout);
  }
}

// Register built-in authorized adapters
registerDiscoverySource({
  platform: "youtube_shorts_api",
  discover: discoverFromYouTubeShortsApi,
});
registerDiscoverySource({
  platform: "licensed_provider",
  discover: discoverFromLicensedFeed,
});
interface SocialApiResult {
  candidates: DiscoveryCandidate[];
  quotaUsed: number;
  error: string | null;
  retryable: boolean;
}

function apiFailure(platform: string, status: number): SocialApiResult {
  return {
    candidates: [],
    quotaUsed: 1,
    error: `[${platform}] Official API returned HTTP ${status}. Check token permissions, account access, and API approval.`,
    retryable: status === 429 || status >= 500,
  };
}

function buildInstagramEmbed(permalink: string): string | null {
  try {
    const url = new URL(permalink);
    if (url.protocol !== "https:" || !["instagram.com", "www.instagram.com"].includes(url.hostname)) {
      return null;
    }
    const match = url.pathname.match(/^\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)\/?$/);
    if (!match) return null;
    return `https://www.instagram.com/${match[1]}/${match[2]}/embed/`;
  } catch {
    return null;
  }
}

/**
 * TikTok Display API: videos owned by the authenticated TikTok user only.
 * Requires an access token granted the video.list scope.
 */
export async function discoverFromTikTokDisplayApi(input: {
  maxResults?: number;
}): Promise<SourceDiscoveryResult> {
  const accounts = getTikTokAccounts();
  if (!accounts.length) {
    return { candidates: [], quotaUsed: 0, error: "Configure TIKTOK_ACCESS_TOKEN or TIKTOK_ACCESS_TOKENS_JSON with authorized creator tokens.", retryable: false };
  }
  const pageSize = Math.min(Math.max(input.maxResults ?? 15, 1), 20);
  const maxPages = 3;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  const candidates: DiscoveryCandidate[] = [];
  const errors: string[] = [];
  let apiCalls = 0;
  try {
    for (const [accountIndex, account] of accounts.entries()) {
      const items: {
        id?: string;
        title?: string;
        video_description?: string;
        duration?: number;
        cover_image_url?: string;
        share_url?: string;
        embed_link?: string;
        create_time?: number;
      }[] = [];
      let cursor: number | undefined;
      for (let page = 0; page < maxPages; page += 1) {
        const response = await fetch(
          "https://open.tiktokapis.com/v2/video/list/?fields=id,title,video_description,duration,cover_image_url,share_url,embed_link,create_time",
          {
            method: "POST",
            signal: controller.signal,
            headers: { Authorization: `Bearer ${account.accessToken}`, "Content-Type": "application/json" },
            body: JSON.stringify({ max_count: pageSize, ...(cursor !== undefined ? { cursor } : {}) }),
          },
        );
        apiCalls += 1;
        if (!response.ok) {
          errors.push(`TikTok creator account ${accountIndex + 1} returned HTTP ${response.status}; check token and video.list scope.`);
          break;
        }
        const payload = (await response.json()) as {
          error?: { code?: string; message?: string };
          data?: { videos?: typeof items; cursor?: number; has_more?: boolean };
        };
        if (payload.error?.code && payload.error.code !== "ok") {
          errors.push(`TikTok creator account ${accountIndex + 1}: ${payload.error.message ?? payload.error.code}.`);
          break;
        }
        items.push(...(payload.data?.videos ?? []));
        if (!payload.data?.has_more || payload.data.cursor === undefined) break;
        cursor = payload.data.cursor;
      }

      const rights = classifyDefaultRights("tiktok_official_api");
      const seen = new Set<string>();
      for (const item of items) {
        if (!item.id || seen.has(item.id)) continue;
        seen.add(item.id);
        const title = (item.title || item.video_description || "TikTok video").trim();
        const caption = (item.video_description || item.title || "").trim();
        const duration = Number(item.duration ?? 0);
        if (duration > 600 || isLikelyTrailerText(title, caption, []).isTrailer) continue;
        const embedUrl = item.embed_link?.startsWith("https://www.tiktok.com/")
          ? item.embed_link
          : `https://www.tiktok.com/player/v1/${encodeURIComponent(item.id)}`;
        candidates.push({
          sourcePlatform: "tiktok_official_api",
          sourceVideoId: item.id,
          sourceType: "tiktok_embed",
          videoUrl: null,
          embedUrl,
          thumbnailUrl: null,
          creatorName: account.creatorName || `Connected TikTok creator ${accountIndex + 1}`,
          creatorHandle: account.creatorHandle ?? null,
          creatorAvatarUrl: null,
          title: title.slice(0, 160),
          caption: caption.slice(0, 500),
          hashtags: [...caption.matchAll(/#([a-z0-9_]+)/gi)].map((m) => m[1]!).slice(0, 10),
          durationSeconds: duration > 0 ? duration : null,
          rightsStatus: rights.rightsStatus,
          rightsBasis: rights.rightsBasis,
          publishedAt: item.create_time ? new Date(item.create_time * 1000).toISOString() : undefined,
        });
      }
    }
    return { candidates, quotaUsed: apiCalls, error: errors.length ? errors.join(" ") : null, retryable: false };
  } catch {
    return { candidates, quotaUsed: apiCalls, error: "TikTok Display API request failed or timed out.", retryable: true };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Instagram Graph API: Reels/videos owned by the connected professional account.
 */
export async function discoverFromInstagramGraphApi(input: {
  maxResults?: number;
}): Promise<SourceDiscoveryResult> {
  const token = process.env.INSTAGRAM_GRAPH_ACCESS_TOKEN?.trim();
  const accountId = process.env.INSTAGRAM_IG_USER_ID?.trim();
  if (!token || !accountId) {
    return {
      candidates: [],
      quotaUsed: 0,
      error: "INSTAGRAM_GRAPH_ACCESS_TOKEN and INSTAGRAM_IG_USER_ID are required for the connected professional account.",
      retryable: false,
    };
  }
  const pageSize = Math.min(Math.max(input.maxResults ?? 15, 1), 50);
  const maxPages = 3;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  const mediaItems: {
    id?: string;
    caption?: string;
    media_type?: string;
    media_product_type?: string;
    permalink?: string;
    thumbnail_url?: string;
    timestamp?: string;
    username?: string;
  }[] = [];
  const errors: string[] = [];
  let apiCalls = 0;
  let after: string | undefined;
  try {
    // First collect the connected professional account's own media.
    for (let page = 0; page < maxPages; page += 1) {
      const url = new URL(`https://graph.facebook.com/${getMetaGraphApiVersion()}/${encodeURIComponent(accountId)}/media`);
      url.searchParams.set("fields", "id,caption,media_type,media_product_type,permalink,thumbnail_url,timestamp,username");
      url.searchParams.set("limit", String(pageSize));
      url.searchParams.set("access_token", token);
      if (after) url.searchParams.set("after", after);
      const response = await fetch(url, { signal: controller.signal });
      apiCalls += 1;
      if (!response.ok) return apiFailure("Instagram Graph API", response.status);
      const payload = (await response.json()) as {
        error?: { message?: string };
        data?: typeof mediaItems;
        paging?: { cursors?: { after?: string } };
      };
      if (payload.error) {
        return { candidates: [], quotaUsed: apiCalls, error: `Instagram Graph API: ${payload.error.message ?? "request rejected"}`, retryable: false };
      }
      mediaItems.push(...(payload.data ?? []));
      const nextAfter = payload.paging?.cursors?.after;
      if (!nextAfter || nextAfter === after || !(payload.data?.length)) break;
      after = nextAfter;
    }

    // Optional Business Discovery allowlist: public professional profiles only.
    // This is not a public-feed crawler and cannot access private/personal profiles.
    const discoveryUsernames = (process.env.INSTAGRAM_DISCOVERY_USERNAMES ?? "")
      .split(",")
      .map((value) => value.trim().replace(/^@/, ""))
      .filter((value) => /^[A-Za-z0-9._]{1,30}$/.test(value))
      .slice(0, 5);

    for (const username of discoveryUsernames) {
      const url = new URL(`https://graph.facebook.com/${getMetaGraphApiVersion()}/${encodeURIComponent(accountId)}`);
      const fields = `business_discovery.username(${username}){username,media.limit(${pageSize}){id,caption,media_type,media_product_type,permalink,thumbnail_url,timestamp,username}}`;
      url.searchParams.set("fields", fields);
      url.searchParams.set("access_token", token);
      const response = await fetch(url, { signal: controller.signal });
      apiCalls += 1;
      if (!response.ok) {
        errors.push(`Business Discovery could not read @${username} (HTTP ${response.status}).`);
        continue;
      }
      const payload = (await response.json()) as {
        error?: { message?: string };
        business_discovery?: {
          username?: string;
          media?: { data?: typeof mediaItems };
        };
      };
      if (payload.error) {
        errors.push(`Business Discovery skipped @${username}: ${payload.error.message ?? "permission or profile error"}.`);
        continue;
      }
      const targetUsername = payload.business_discovery?.username ?? username;
      mediaItems.push(
        ...(payload.business_discovery?.media?.data ?? []).map((item) => ({
          ...item,
          username: item.username ?? targetUsername,
        })),
      );
    }

    const rights = classifyDefaultRights("instagram_graph_api");
    const candidates: DiscoveryCandidate[] = [];
    const seen = new Set<string>();
    for (const item of mediaItems) {
      if (!item.id || seen.has(item.id) || item.media_type !== "VIDEO") continue;
      seen.add(item.id);
      if (item.media_product_type && item.media_product_type !== "REELS") continue;
      if (!item.permalink) continue;
      const embedUrl = buildInstagramEmbed(item.permalink);
      if (!embedUrl) continue;
      const caption = item.caption ?? "";
      const title = caption.split("\n")[0]?.trim().slice(0, 160) || "Instagram Reel";
      if (isLikelyTrailerText(title, caption, []).isTrailer) continue;
      candidates.push({
        sourcePlatform: "instagram_graph_api",
        sourceVideoId: item.id,
        sourceType: "instagram_embed",
        videoUrl: null,
        embedUrl,
        thumbnailUrl: item.thumbnail_url ?? null,
        creatorName: item.username ?? "Connected Instagram creator",
        creatorHandle: item.username ? `@${item.username}` : null,
        creatorAvatarUrl: null,
        title,
        caption: caption.slice(0, 500),
        hashtags: [...caption.matchAll(/#([a-z0-9_]+)/gi)].map((m) => m[1]!).slice(0, 10),
        durationSeconds: null,
        rightsStatus: rights.rightsStatus,
        rightsBasis: rights.rightsBasis,
        publishedAt: item.timestamp,
      });
    }
    return {
      candidates,
      quotaUsed: apiCalls,
      error: errors.length ? errors.join(" ") : null,
      retryable: false,
    };
  } catch {
    return { candidates: [], quotaUsed: apiCalls, error: "Instagram Graph API request failed or timed out.", retryable: true };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Facebook Graph API: videos published by a Page the operator is authorized to manage.
 */
export async function discoverFromFacebookPageApi(input: {
  maxResults?: number;
}): Promise<SourceDiscoveryResult> {
  const accounts = getFacebookPageAccounts();
  if (!accounts.length) {
    return {
      candidates: [],
      quotaUsed: 0,
      error: "Configure FACEBOOK_PAGE_ACCESS_TOKEN + FACEBOOK_PAGE_ID or FACEBOOK_PAGE_ACCOUNTS_JSON for authorized Pages.",
      retryable: false,
    };
  }
  const pageSize = Math.min(Math.max(input.maxResults ?? 15, 1), 50);
  const maxPages = 3;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  const candidates: DiscoveryCandidate[] = [];
  const errors: string[] = [];
  let apiCalls = 0;
  try {
    for (const account of accounts) {
      const posts: {
        id?: string;
        message?: string;
        full_picture?: string;
        permalink_url?: string;
        created_time?: string;
        attachments?: {
          data?: {
            media_type?: string;
            type?: string;
            target?: { id?: string };
            url?: string;
          }[];
        };
      }[] = [];
      let after: string | undefined;
      for (let page = 0; page < maxPages; page += 1) {
        const url = new URL(`https://graph.facebook.com/${getMetaGraphApiVersion()}/${encodeURIComponent(account.pageId)}/posts`);
        url.searchParams.set("fields", "id,message,full_picture,permalink_url,created_time,attachments{media_type,type,target,url}");
        url.searchParams.set("limit", String(pageSize));
        url.searchParams.set("access_token", account.accessToken);
        if (after) url.searchParams.set("after", after);
        const response = await fetch(url, { signal: controller.signal });
        apiCalls += 1;
        if (!response.ok) {
          errors.push(`Facebook Page ${account.pageName ?? account.pageId} returned HTTP ${response.status}.`);
          break;
        }
        const payload = (await response.json()) as {
          error?: { message?: string };
          data?: typeof posts;
          paging?: { cursors?: { after?: string } };
        };
        if (payload.error) {
          errors.push(`Facebook Page ${account.pageName ?? account.pageId}: ${payload.error.message ?? "request rejected"}.`);
          break;
        }
        posts.push(...(payload.data ?? []));
        const nextAfter = payload.paging?.cursors?.after;
        if (!nextAfter || nextAfter === after || !(payload.data?.length)) break;
        after = nextAfter;
      }

      const rights = classifyDefaultRights("facebook_video_api");
      const seen = new Set<string>();
      for (const item of posts) {
        if (!item.id || !item.permalink_url) continue;
        const videoAttachment = (item.attachments?.data ?? []).find((attachment) =>
          [attachment.media_type, attachment.type].some((value) =>
            value?.toLowerCase().includes("video"),
          ),
        );
        const videoId = videoAttachment?.target?.id ?? item.id;
        if (!videoAttachment || seen.has(videoId)) continue;
        seen.add(videoId);
        const caption = item.message ?? "";
        const title = caption.split("\n")[0]?.trim().slice(0, 160) || "Facebook Page video";
        if (isLikelyTrailerText(title, caption, []).isTrailer) continue;
        const embedUrl = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(item.permalink_url)}&show_text=false&width=560`;
        candidates.push({
          sourcePlatform: "facebook_video_api",
          sourceVideoId: videoId,
          sourceType: "facebook_embed",
          videoUrl: null,
          embedUrl,
          thumbnailUrl: item.full_picture ?? null,
          creatorName: account.pageName || `Facebook Page ${account.pageId}`,
          creatorHandle: null,
          creatorAvatarUrl: null,
          title,
          caption: caption.slice(0, 500),
          hashtags: [...caption.matchAll(/#([a-z0-9_]+)/gi)].map((m) => m[1]!).slice(0, 10),
          durationSeconds: null,
          rightsStatus: rights.rightsStatus,
          rightsBasis: rights.rightsBasis,
          publishedAt: item.created_time,
        });
      }
    }
    return { candidates, quotaUsed: apiCalls, error: errors.length ? errors.join(" ") : null, retryable: false };
  } catch {
    return { candidates: [], quotaUsed: apiCalls, error: "Facebook Graph API request failed or timed out.", retryable: true };
  } finally {
    clearTimeout(timeout);
  }
}

registerDiscoverySource({
  platform: "tiktok_official_api",
  discover: discoverFromTikTokDisplayApi,
});
registerDiscoverySource({
  platform: "instagram_graph_api",
  discover: discoverFromInstagramGraphApi,
});
registerDiscoverySource({
  platform: "facebook_video_api",
  discover: discoverFromFacebookPageApi,
});

export async function discoverCandidatesFromPlatforms(input: {
  platforms: SourcePlatform[];
  query: string;
  genre?: ReelGenreTag | "all";
  maxResultsPerPlatform?: number;
}): Promise<{
  candidates: DiscoveryCandidate[];
  errors: string[];
  quotaUsed: number;
  retryable: boolean;
}> {
  const results = await Promise.all(
    input.platforms.map(async (platform) => {
      const adapter = sourceRegistry.get(platform);
      if (!adapter) {
        return {
          platform,
          candidates: [] as DiscoveryCandidate[],
          errors: [`[${platform}] No authorized discovery adapter registered for this platform.`],
          quotaUsed: 0,
          retryable: false,
        };
      }
      try {
        const result = await adapter.discover({
          query: input.query,
          genre: input.genre,
          maxResults: input.maxResultsPerPlatform,
        });
        return {
          platform,
          candidates: result.candidates,
          errors: result.error ? [`[${platform}] ${result.error}`] : [],
          quotaUsed: result.quotaUsed,
          retryable: result.retryable,
        };
      } catch {
        return {
          platform,
          candidates: [] as DiscoveryCandidate[],
          errors: [`[${platform}] Source adapter failed unexpectedly.`],
          quotaUsed: 0,
          retryable: true,
        };
      }
    }),
  );

  return {
    candidates: results.flatMap((result) => result.candidates),
    errors: results.flatMap((result) => result.errors),
    quotaUsed: results.reduce((total, result) => total + result.quotaUsed, 0),
    retryable: results.some((result) => result.retryable),
  };
}
