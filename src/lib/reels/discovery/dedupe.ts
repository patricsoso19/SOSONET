import { createHash } from "node:crypto";
import type { StoredShortVideo } from "../types";
import type { DiscoveryCandidate, DuplicateCheckResult } from "./types";

const STOP_WORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "you", "your", "are", "was", "were",
  "movie", "scene", "clip", "film", "short", "shorts", "reels", "reel", "viral", "fyp",
  "best", "part", "edit", "watch", "now", "full", "video", "hd", "4k", "official",
]);

function extractCanonicalYouTubeId(parsed: URL): string | null {
  const host = parsed.hostname.toLowerCase().replace(/^(www|m)\./, "");
  if (host === "youtu.be") {
    const id = parsed.pathname.slice(1).split("/")[0];
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const vParam = parsed.searchParams.get("v");
    if (vParam && /^[A-Za-z0-9_-]{11}$/.test(vParam)) return vParam;
    const parts = parsed.pathname.split("/").filter(Boolean);
    const idx = parts.findIndex((p) => p === "embed" || p === "shorts" || p === "live");
    if (idx >= 0) {
      const id = parts[idx + 1];
      return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
  }
  return null;
}

function extractCanonicalSocialIdentity(parsed: URL, depth = 0): string | null {
  if (depth > 1) return null;
  const host = parsed.hostname.toLowerCase().replace(/^(www|m)\./, "");
  if (host === "tiktok.com") {
    const pathMatch = parsed.pathname.match(/\/video\/(\d+)/) ??
      parsed.pathname.match(/\/player\/v1\/(\d+)/) ??
      parsed.pathname.match(/\/embed\/v2\/(\d+)/);
    if (pathMatch?.[1]) return `tiktok:${pathMatch[1]}`;
  }
  if (host === "instagram.com") {
    const match = parsed.pathname.match(/^\/(?:reel|reels|p|tv)\/([A-Za-z0-9_-]+)/);
    if (match?.[1]) return `instagram:${match[1]}`;
  }
  if (host === "facebook.com" || host === "fb.watch") {
    const nested = parsed.searchParams.get("href");
    if (nested) {
      try {
        const nestedUrl = new URL(nested);
        const nestedIdentity = extractCanonicalSocialIdentity(nestedUrl, depth + 1);
        if (nestedIdentity) return nestedIdentity;
      } catch {
        // Ignore malformed nested embed hrefs and continue with the outer URL.
      }
    }
    const queryId = parsed.searchParams.get("v");
    if (queryId && /^\d+$/.test(queryId)) return `facebook:${queryId}`;
    const match = parsed.pathname.match(/\/(?:videos|reel|watch)\/(?:[^/]+\/)?(\d+)/);
    if (match?.[1]) return `facebook:${match[1]}`;
  }
  return null;
}

/**
 * Normalizes a playback or embed URL so tracking params (?si=, ?utm_*, etc.)
 * and alternate URL formats (youtu.be, /shorts/, /embed/) do not defeat duplicate detection.
 */
export function normalizeMediaUrl(raw: string | null | undefined): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (trimmed.startsWith("/")) return trimmed.toLowerCase().split("?")[0] ?? trimmed;
  try {
    const parsed = new URL(trimmed);
    const ytId = extractCanonicalYouTubeId(parsed);
    if (ytId) {
      return `https://youtube.canonical/video/${ytId}`;
    }
    const socialIdentity = extractCanonicalSocialIdentity(parsed);
    if (socialIdentity) return socialIdentity;
    const trackingParams = [
      "si",
      "feature",
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "ref",
      "rel",
      "playsinline",
      "modestbranding",
      "autoplay",
      "mute",
    ];
    for (const p of trackingParams) parsed.searchParams.delete(p);
    parsed.hash = "";
    const sorted = [...parsed.searchParams.entries()].sort(([a], [b]) => a.localeCompare(b));
    parsed.search = "";
    for (const [k, v] of sorted) parsed.searchParams.append(k, v);
    const host = parsed.hostname.toLowerCase().replace(/^m\./, "www.");
    const pathname = parsed.pathname.replace(/\/+$/, "") || "/";
    return `${parsed.protocol}//${host}${pathname}${parsed.search}`;
  } catch {
    return trimmed.toLowerCase();
  }
}

export function computeContentFingerprint(
  videoUrl: string | null | undefined,
  embedUrl: string | null | undefined,
): string {
  const canonical = normalizeMediaUrl(embedUrl || videoUrl || "");
  return createHash("sha256").update(canonical).digest("hex").slice(0, 32);
}

export function tokenizeForSimilarity(text: string): Set<string> {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length >= 3 && !STOP_WORDS.has(tok));
  return new Set(cleaned);
}

export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Computes Hamming distance between two equal-length hex perceptual hashes.
 * Used when frame hashes are supplied by a video-processing worker.
 */
export function perceptualHashDistance(a: string, b: string): number | null {
  const left = a.trim().toLowerCase();
  const right = b.trim().toLowerCase();
  if (!left || left.length !== right.length || !/^[0-9a-f]+$/.test(left) || !/^[0-9a-f]+$/.test(right)) {
    return null;
  }
  let dist = 0;
  for (let i = 0; i < left.length; i++) {
    let xor = Number.parseInt(left[i]!, 16) ^ Number.parseInt(right[i]!, 16);
    while (xor > 0) {
      dist += xor & 1;
      xor >>= 1;
    }
  }
  return dist;
}

/**
 * Checks a discovered candidate against existing Reels using:
 * 1. Exact source platform + sourceVideoId
 * 2. Canonical normalized URL SHA-256 fingerprint
 * 3. Perceptual frame hash Hamming distance (<= 6 bits)
 * 4. High caption/title token Jaccard similarity (>= 0.85)
 */
export function checkDuplicateReel(
  candidate: Pick<
    DiscoveryCandidate,
    "sourcePlatform" | "sourceVideoId" | "videoUrl" | "embedUrl" | "perceptualHash" | "title" | "caption"
  >,
  existing: StoredShortVideo[],
): DuplicateCheckResult {
  const candidateFingerprint = computeContentFingerprint(candidate.videoUrl, candidate.embedUrl);
  const candidateTokens = tokenizeForSimilarity(`${candidate.title} ${candidate.caption}`);

  for (const item of existing) {
    // 1. Exact source ID match
    if (
      item.sourcePlatform &&
      item.sourceVideoId &&
      item.sourcePlatform === candidate.sourcePlatform &&
      item.sourceVideoId === candidate.sourceVideoId
    ) {
      return {
        isDuplicate: true,
        reason: "source_id",
        matchedReelId: item.id,
        similarity: 1,
      };
    }

    // 2. Canonical URL fingerprint match
    const itemFingerprint =
      item.contentFingerprint || computeContentFingerprint(item.videoUrl, item.embedUrl);
    if (candidateFingerprint && itemFingerprint && candidateFingerprint === itemFingerprint) {
      return {
        isDuplicate: true,
        reason: "url_fingerprint",
        matchedReelId: item.id,
        similarity: 1,
      };
    }

    // 3. Perceptual frame hash similarity (for re-encoded / re-uploaded scenes)
    if (candidate.perceptualHash && item.perceptualHash) {
      const dist = perceptualHashDistance(candidate.perceptualHash, item.perceptualHash);
      if (dist !== null && dist <= 6) {
        const similarity = Math.max(0, 1 - dist / (candidate.perceptualHash.length * 4));
        return {
          isDuplicate: true,
          reason: "perceptual_hash",
          matchedReelId: item.id,
          similarity,
        };
      }
    }

    // 4. High caption/title overlap (detects renamed / slightly altered duplicate uploads)
    const itemTokens = tokenizeForSimilarity(`${item.title} ${item.caption}`);
    if (candidateTokens.size >= 3 && itemTokens.size >= 3) {
      const sim = jaccardSimilarity(candidateTokens, itemTokens);
      if (sim >= 0.85) {
        return {
          isDuplicate: true,
          reason: "caption_similarity",
          matchedReelId: item.id,
          similarity: sim,
        };
      }
    }
  }

  return {
    isDuplicate: false,
    reason: null,
    matchedReelId: null,
    similarity: 0,
  };
}
