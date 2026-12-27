import { z } from "zod";

export const mediaTypeSchema = z.enum(["movie", "tv"]);
export const sortBySchema = z.enum([
  "popularity.desc",
  "popularity.asc",
  "vote_average.desc",
  "vote_average.asc",
  "primary_release_date.desc",
  "primary_release_date.asc",
  "first_air_date.desc",
  "first_air_date.asc",
]);

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1).max(120),
  page: z.coerce.number().int().min(1).max(500).default(1),
  type: z.enum(["all", "movie", "tv", "person"]).default("all"),
});

export const discoverQuerySchema = z.object({
  type: mediaTypeSchema,
  page: z.coerce.number().int().min(1).max(500).default(1),
  genre: z
    .string()
    .regex(/^\d+([,|]\d+)*$/)
    .optional(),
  year: z.coerce.number().int().min(1900).max(2035).optional(),
  language: z
    .string()
    .regex(/^[a-z]{2}$/)
    .optional(),
  originCountry: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .optional(),
  releaseDateGte: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  releaseDateLte: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  voteCountGte: z.coerce.number().int().min(0).max(100_000).optional(),
  minRating: z.coerce.number().min(0).max(10).optional(),
  sortBy: sortBySchema.default("popularity.desc"),
  region: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .optional(),
});

export function parsePositiveInt(raw: string | null | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const value = Number.parseInt(raw, 10);
  if (!Number.isSafeInteger(value) || value <= 0) return null;
  return value;
}

export function isSafeExternalUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Movie actions must point to an actual supported streaming or file URL.
 * YouTube watch/embed pages and Google's video CDN are never treated as
 * SosoNet playback or direct-download sources.
 */
export function isSafeMovieActionUrl(url: string | null | undefined): boolean {
  if (!isSafeExternalUrl(url)) return false;
  try {
    const hostname = new URL(url!).hostname.toLowerCase();
    const blockedHosts = ["youtube.com", "youtube-nocookie.com", "youtu.be", "googlevideo.com"];
    return !blockedHosts.some((host) => hostname === host || hostname.endsWith("." + host));
  } catch {
    return false;
  }
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateLimitBucket>();

export function checkRateLimit(
  key: string,
  limit = 60,
  windowMs = 60_000,
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    // Keep map bounded for long-running processes
    if (buckets.size > 5_000) {
      for (const [k, v] of buckets) {
        if (v.resetAt <= now) buckets.delete(k);
      }
    }
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: limit - 1, resetAt };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  return { allowed: true, remaining: limit - existing.count, resetAt: existing.resetAt };
}

export function getClientIdentifier(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "anonymous";
}
