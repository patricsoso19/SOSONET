const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

export type PosterSize = "w185" | "w342" | "w500" | "w780" | "original";
export type BackdropSize = "w780" | "w1280" | "original";
export type ProfileSize = "w185" | "h632" | "original";
export type LogoSize = "w92" | "w154" | "w185" | "original";

export function buildImageUrl(
  path: string | null | undefined,
  size: PosterSize | BackdropSize | ProfileSize | LogoSize,
): string | null {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${TMDB_IMAGE_BASE}/${size}${normalized}`;
}

export function formatYear(dateString: string | null | undefined): string {
  if (!dateString) return "TBA";
  const year = dateString.slice(0, 4);
  return /^\d{4}$/.test(year) ? year : "TBA";
}

export function formatDate(dateString: string | null | undefined, locale = "en-US"): string {
  if (!dateString) return "TBA";
  const parsed = new Date(`${dateString}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return "TBA";
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export function formatRuntime(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return "—";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatRating(rating: number | null | undefined): string {
  if (rating === null || rating === undefined || Number.isNaN(rating) || rating <= 0) {
    return "NR";
  }
  return rating.toFixed(1);
}

export function formatCurrency(amount: number | null | undefined): string {
  if (!amount || amount <= 0) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCompactNumber(value: number | null | undefined): string {
  if (!value || value <= 0) return "0";
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  es: "Spanish",
  fr: "French",
  de: "German",
  it: "Italian",
  ja: "Japanese",
  ko: "Korean",
  zh: "Chinese",
  hi: "Hindi",
  pt: "Portuguese",
  ru: "Russian",
  ar: "Arabic",
  tr: "Turkish",
  sv: "Swedish",
  da: "Danish",
  no: "Norwegian",
  nl: "Dutch",
  pl: "Polish",
  th: "Thai",
};

export function getLanguageName(code: string | null | undefined): string {
  if (!code) return "Unknown";
  return LANGUAGE_LABELS[code.toLowerCase()] ?? code.toUpperCase();
}

export const MIN_HOMEPAGE_MOVIE_YEAR = 2026;
export const MIN_HOMEPAGE_MOVIE_DATE = "2026-01-01";

export function isReleased2026OrLater(dateString: string | null | undefined): boolean {
  if (!dateString || dateString.length < 4) return false;
  const year = Number.parseInt(dateString.slice(0, 4), 10);
  return Number.isFinite(year) && year >= MIN_HOMEPAGE_MOVIE_YEAR;
}

export function isTmdbImageUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.startsWith("/images/")) return true;
  return url.startsWith("https://image.tmdb.org/");
}

export function extractYouTubeKey(input: string | null | undefined): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = parsed.pathname.slice(1).split("/")[0];
      return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      const vParam = parsed.searchParams.get("v");
      if (vParam && /^[A-Za-z0-9_-]{11}$/.test(vParam)) return vParam;
      const parts = parsed.pathname.split("/").filter(Boolean);
      const embedIdx = parts.findIndex((p) => p === "embed" || p === "shorts");
      if (embedIdx >= 0) {
        const id = parts[embedIdx + 1];
        return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

const COUNTRY_LABELS: Record<string, string> = {
  US: "United States",
  GB: "United Kingdom",
  KR: "South Korea",
  JP: "Japan",
  FR: "France",
  DE: "Germany",
  CA: "Canada",
  AU: "Australia",
  IN: "India",
  ES: "Spain",
  IT: "Italy",
  CN: "China",
  HK: "Hong Kong",
  TW: "Taiwan",
  MX: "Mexico",
  BR: "Brazil",
  NG: "Nigeria",
  ZA: "South Africa",
  SE: "Sweden",
  NO: "Norway",
  DK: "Denmark",
  NL: "Netherlands",
  TR: "Turkey",
  TH: "Thailand",
  NZ: "New Zealand",
  IE: "Ireland",
};

export function getCountryName(code: string | null | undefined): string {
  if (!code) return "Unknown";
  return COUNTRY_LABELS[code.toUpperCase()] ?? code.toUpperCase();
}

export function getSafeMediaHref(type: "movie" | "tv" | "person" | "collection", id: number): string {
  return `/${type}/${id}`;
}
