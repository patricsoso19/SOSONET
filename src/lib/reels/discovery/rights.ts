import type { ConfidenceLevel, ReviewStatus, RightsStatus, SourcePlatform } from "./types";

const TRAILER_PATTERNS: RegExp[] = [
  /\bofficial\s+(main\s+|teaser\s+|final\s+|red\s*band\s+|international\s+)?trailer\b/i,
  /\bfull\s+trailer\b/i,
  /\bmovie\s+trailer\b/i,
  /\bteaser\s+trailer\b/i,
  /\btrailer\s*(?:#?\d|20\d{2})\b/i,
  /(?:^|\s)#(?:officialtrailer|trailer|teasertrailer|moviepromo|tvspot)\b/i,
  /\btv\s*spot\b/i,
  /\bofficial\s+teaser\b/i,
  /\bin\s+theaters\s+soon\b/i,
  /\bcoming\s+soon\s+(?:only\s+)?to\s+(?:theaters|cinemas)\b/i,
  /\bbehind\s+the\s+scenes\b/i,
  /\bblooper(?:s)?\b/i,
  /\bgag\s+reel\b/i,
  /\bmovie\s+review\b/i,
  /\breaction\b/i,
  /\bexplained\b/i,
  /\bbreakdown\b/i,
  /\binterview\b/i,
  /\bpodcast\b/i,
  /\bfull\s+movie\b/i,
  /\bmusic\s+video\b/i,
  /\bofficial\s+audio\b/i,
  /\bsoundtrack\b/i,
  /\btop\s+10\b/i,
  /\beaster\s+eggs?\b/i,
  /\bsneak\s+peek\b/i,
  /\bpromo\s+(?:clip|video)\b/i,
  /\bcommercial\b/i,
  /\badvertisement\b/i,
  /\b(?:reaction|review|recap|summary)\s+(?:to|of)\b/i,
];

/**
 * Rejects promotional movie trailers, teasers, TV spots, ads, reviews, reactions,
 * breakdowns, interviews, behind-the-scenes, music videos, and full-movie uploads
 * so SosoNet Reels strictly holds genuine movie scenes.
 */
export function isLikelyTrailerText(
  title: string,
  caption = "",
  hashtags: string[] = [],
): { isTrailer: boolean; matchedRule: string | null } {
  const combined = `${title} ${caption} ${hashtags.map((h) => `#${h.replace(/^#/, "")}`).join(" ")}`;
  for (const pattern of TRAILER_PATTERNS) {
    if (pattern.test(combined)) {
      return { isTrailer: true, matchedRule: pattern.source };
    }
  }
  return { isTrailer: false, matchedRule: null };
}

/**
 * Extracts a likely movie release year (1950–2027) from title/caption/upload date.
 */
export function extractReleaseYear(
  title: string,
  caption = "",
  publishedAt?: string | null,
): number | null {
  const combined = `${title} ${caption.slice(0, 300)}`;
  const matches = [...combined.matchAll(/\b(19[5-9]\d|20[0-2]\d)\b/g)];
  if (matches.length > 0) {
    const years = matches
      .map((m) => Number.parseInt(m[1]!, 10))
      .filter((y) => y >= 1950 && y <= 2027);
    if (years.length > 0) {
      return Math.max(...years);
    }
  }
  if (publishedAt) {
    const parsed = Number.parseInt(publishedAt.slice(0, 4), 10);
    if (Number.isFinite(parsed) && parsed >= 2005 && parsed <= 2027) {
      return parsed;
    }
  }
  return null;
}

/**
 * Priority tier for pure movie scenes:
 *   0 = 2024, 2025, 2026 (highest priority)
 *   1 = 2022, 2023 (second priority)
 *   2 = unknown year
 *   3 = older than 2022 (avoided by default)
 */
export function getReleaseYearPriority(year: number | null | undefined): number {
  if (typeof year !== "number" || !Number.isFinite(year)) return 2;
  if (year >= 2024 && year <= 2027) return 0;
  if (year === 2022 || year === 2023) return 1;
  return 3;
}

/**
 * Classifies default usage rights for each supported source platform.
 * Never claims redistribution rights when permission is unknown.
 */
export function classifyDefaultRights(
  platform: SourcePlatform,
  hasExplicitHostLicense = false,
): { rightsStatus: RightsStatus; rightsBasis: string } {
  if (hasExplicitHostLicense && (platform === "creator_upload" || platform === "licensed_provider")) {
    return {
      rightsStatus: "authorized_host",
      rightsBasis: "Explicit license or creator upload authorization provided.",
    };
  }

  switch (platform) {
    case "youtube_shorts_api":
      return {
        rightsStatus: "official_embed_only",
        rightsBasis: "YouTube Data API v3 embeddable video — official iframe embed only, no re-hosting.",
      };
    case "tiktok_official_api":
      return {
        rightsStatus: "official_embed_only",
        rightsBasis: "Official TikTok embed/API integration — official playback only, no re-hosting.",
      };
    case "instagram_graph_api":
      return {
        rightsStatus: "official_embed_only",
        rightsBasis: "Official Instagram Graph API / embed — no unauthorized re-hosting.",
      };
    case "facebook_video_api":
      return {
        rightsStatus: "official_embed_only",
        rightsBasis: "Official Facebook Video embed/API — no unauthorized re-hosting.",
      };
    case "licensed_provider":
      return {
        rightsStatus: "pending_verification",
        rightsBasis: "Licensed provider clip awaiting written redistribution confirmation.",
      };
    case "creator_upload":
      return {
        rightsStatus: "pending_verification",
        rightsBasis: "Creator-submitted video awaiting rights verification.",
      };
    case "admin_curated":
      return {
        rightsStatus: "pending_verification",
        rightsBasis: "Admin-curated clip requires explicit rights status confirmation.",
      };
  }
}

export function isRightsExpired(
  rightsExpiresAt: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!rightsExpiresAt) return false;
  const parsed = Date.parse(rightsExpiresAt);
  if (!Number.isFinite(parsed)) return false;
  return parsed <= now.getTime();
}

export function canPublishWithRights(
  rightsStatus: RightsStatus | undefined,
  rightsExpiresAt?: string | null,
  now: Date = new Date(),
): boolean {
  if (isRightsExpired(rightsExpiresAt, now)) return false;
  if (!rightsStatus) return false;
  return rightsStatus === "authorized_host" || rightsStatus === "official_embed_only";
}

export function getRightsStatusLabel(status: RightsStatus | undefined): string {
  switch (status) {
    case "authorized_host":
      return "Authorized to host";
    case "official_embed_only":
      return "Authorized embed only";
    case "pending_verification":
      return "Pending verification";
    case "permission_required":
      return "Permission required";
    case "rights_expired":
      return "Rights expired";
    case "unauthorized_blocked":
      return "Rejected / unauthorized";
    default:
      return "Pending verification";
  }
}

/**
 * Enforces strict publishing gates:
 * - Duplicate clips -> duplicate (never published)
 * - Unauthorized / trailer -> rejected (never published)
 * - Expired / permission_required / pending_verification -> rights_required (admin must verify)
 * - Low / none AI confidence -> unidentified (never published as verified movie Reel)
 * - Medium AI confidence -> pending_review (admin must confirm movie match)
 * - High AI confidence + valid rights + healthy playback -> published (if autoPublishEnabled) or approved
 */
export function evaluatePublishingRule(input: {
  rightsStatus: RightsStatus;
  rightsExpiresAt?: string | null;
  confidenceLevel: ConfidenceLevel;
  isDuplicate: boolean;
  isTrailer: boolean;
  playbackHealthy: boolean;
  autoPublishEnabled: boolean;
  now?: Date;
}): { reviewStatus: ReviewStatus; shouldPublish: boolean; reason: string } {
  if (input.isTrailer) {
    return {
      reviewStatus: "rejected",
      shouldPublish: false,
      reason: "Rejected: detected as a promotional movie trailer rather than a short scene.",
    };
  }
  if (input.isDuplicate) {
    return {
      reviewStatus: "duplicate",
      shouldPublish: false,
      reason: "Flagged as duplicate of an existing Reel.",
    };
  }
  if (input.rightsStatus === "unauthorized_blocked") {
    return {
      reviewStatus: "rejected",
      shouldPublish: false,
      reason: "Rejected: source is not authorized for display or embedding.",
    };
  }
  if (input.rightsStatus === "rights_expired" || isRightsExpired(input.rightsExpiresAt, input.now)) {
    return {
      reviewStatus: "rights_required",
      shouldPublish: false,
      reason: "Held: usage rights have expired and must be renewed or removed.",
    };
  }
  if (
    input.rightsStatus === "pending_verification" ||
    input.rightsStatus === "permission_required"
  ) {
    return {
      reviewStatus: "rights_required",
      shouldPublish: false,
      reason:
        input.rightsStatus === "permission_required"
          ? "Held: explicit permission is required before publishing."
          : "Held for administrator rights verification before publishing.",
    };
  }
  if (!input.playbackHealthy) {
    return {
      reviewStatus: "pending_review",
      shouldPublish: false,
      reason: "Playback URL/embed requires administrator verification.",
    };
  }
  if (input.confidenceLevel === "low" || input.confidenceLevel === "none") {
    return {
      reviewStatus: "unidentified",
      shouldPublish: false,
      reason: "Movie match confidence too low; marked unidentified until reviewed.",
    };
  }
  if (input.confidenceLevel === "medium") {
    return {
      reviewStatus: "pending_review",
      shouldPublish: false,
      reason: "Medium AI match confidence; routed to administrator review.",
    };
  }
  if (input.autoPublishEnabled) {
    return {
      reviewStatus: "published",
      shouldPublish: true,
      reason: "High confidence match with verified rights and healthy playback — auto-published.",
    };
  }
  return {
    reviewStatus: "approved",
    shouldPublish: false,
    reason: "High confidence match with verified rights — approved and awaiting publish.",
  };
}
