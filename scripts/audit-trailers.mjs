/**
 * SosoNet Safe Trailer Coverage Audit & Enrichment Tool
 *
 * Audits:
 * 1. Local managed catalog (`data/sosonet-catalog.json`) when present (preserving manual overrides)
 * 2. Live TMDB movie & TV series catalog records when TMDB credentials and network are available
 *
 * Validates YouTube IDs & HTTP(S) URLs, rejects unrelated/fan-made/reaction/review/duplicate clips,
 * implements rate limiting, retries, and response caching, and never fabricates trailer URLs.
 *
 * Usage:
 *   node scripts/audit-trailers.mjs
 *   node scripts/audit-trailers.mjs --enrich   # fills missing trailers on local catalog records
 *   node scripts/audit-trailers.mjs --pages 2  # number of TMDB discover pages per media type (default: 2)
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const DATA_DIR = process.env.SOSONET_DATA_DIR?.trim() || path.join(process.cwd(), "data");
const CATALOG_PATH = path.join(DATA_DIR, "sosonet-catalog.json");
const REPORT_PATH = path.join(DATA_DIR, "trailer-audit-report.json");
const CACHE_PATH = path.join(DATA_DIR, "trailer-audit-cache.json");
const SHOULD_ENRICH = process.argv.includes("--enrich");

function getArgInt(flag, fallback) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || !process.argv[idx + 1]) return fallback;
  const parsed = Number.parseInt(process.argv[idx + 1], 10);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 10 ? parsed : fallback;
}

const DISCOVER_PAGES = getArgInt("--pages", 2);

const DISALLOWED = [
  /\breview\b/i,
  /\breaction\b/i,
  /\bbreakdown\b/i,
  /\bexplained\b/i,
  /\brecap\b/i,
  /\bparody\b/i,
  /\bfan[\s-]?made\b/i,
  /\bconcept trailer\b/i,
  /\bfake trailer\b/i,
  /\bfeaturette\b/i,
  /\bbehind the scenes\b/i,
  /\binterview\b/i,
];

async function loadDotEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  try {
    const content = await readFile(envPath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // .env.local not present
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractYouTubeKey(input) {
  if (!input || typeof input !== "string") return null;
  const trimmed = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = parsed.pathname.slice(1).split("/")[0];
      return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      const v = parsed.searchParams.get("v");
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const parts = parsed.pathname.split("/").filter(Boolean);
      const idx = parts.findIndex((p) => p === "embed" || p === "shorts");
      if (idx >= 0 && parts[idx + 1] && /^[A-Za-z0-9_-]{11}$/.test(parts[idx + 1])) {
        return parts[idx + 1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

function isValidHttpUrl(input) {
  if (!input || typeof input !== "string") return false;
  try {
    const parsed = new URL(input);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function selectPrimaryTrailerFromVideos(results) {
  const seenKeys = new Set();
  const valid = [];

  for (const v of Array.isArray(results) ? results : []) {
    const site = String(v?.site || "").toLowerCase();
    const type = String(v?.type || "").toLowerCase();
    const key = String(v?.key || "").trim();
    const name = String(v?.name || "");

    if (site !== "youtube" || type !== "trailer") continue;
    if (!/^[A-Za-z0-9_-]{11}$/.test(key)) continue;
    if (DISALLOWED.some((re) => re.test(name))) continue;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    valid.push(v);
  }

  if (valid.length === 0) return null;

  valid.sort((a, b) => {
    const score = (v) => {
      let s = 0;
      if (v.official) s += 100;
      if (/\btheatrical\b/i.test(v.name || "")) s += 40;
      else if (/\bofficial trailer\b/i.test(v.name || "")) s += 30;
      else if (/\bmain trailer\b/i.test(v.name || "")) s += 25;
      else if (/\binternational trailer\b/i.test(v.name || "")) s += 15;
      if (/\bteaser\b/i.test(v.name || "")) s -= 20;
      return s;
    };
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return String(b.published_at || "").localeCompare(String(a.published_at || ""));
  });

  const best = valid[0];
  return {
    key: best.key,
    name: best.name || "Official Trailer",
    official: Boolean(best.official),
    url: `https://www.youtube.com/watch?v=${best.key}`,
  };
}

async function tmdbRequest(endpoint, params = {}) {
  const bearer = process.env.TMDB_READ_ACCESS_TOKEN?.trim();
  const apiKey = process.env.TMDB_API_KEY?.trim();
  if (!bearer && !apiKey) {
    throw new Error("TMDB_UNCONFIGURED");
  }

  const url = new URL(`https://api.themoviedb.org/3${endpoint}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  }

  const headers = { Accept: "application/json" };
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  else url.searchParams.set("api_key", apiKey);

  for (let attempt = 0; attempt <= 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, { headers, signal: controller.signal });
      clearTimeout(timer);
      if (res.status === 429) {
        await sleep(500 * (attempt + 1));
        continue;
      }
      if (!res.ok) {
        throw new Error(`HTTP_${res.status}`);
      }
      return await res.json();
    } catch (err) {
      clearTimeout(timer);
      if (attempt === 2) throw err;
      await sleep(300 * (attempt + 1));
    }
  }
}

async function loadCache() {
  try {
    const raw = await readFile(CACHE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

async function saveCache(cache) {
  try {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(CACHE_PATH, JSON.stringify(cache, null, 2), "utf8");
  } catch {
    // Non-fatal
  }
}

async function main() {
  await loadDotEnvLocal();
  const cache = await loadCache();
  const hasTmdbCredentials = Boolean(
    process.env.TMDB_READ_ACCESS_TOKEN?.trim() || process.env.TMDB_API_KEY?.trim(),
  );

  let catalog = { version: 1, titles: [] };
  let catalogExists = true;
  try {
    const raw = await readFile(CATALOG_PATH, "utf8");
    catalog = JSON.parse(raw);
  } catch (err) {
    if (err && err.code === "ENOENT") {
      catalogExists = false;
    } else {
      throw err;
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    catalogPath: CATALOG_PATH,
    catalogExists,
    tmdbConfigured: hasTmdbCredentials,
    tmdbReachable: null,
    totalMoviesInspected: 0,
    totalSeriesInspected: 0,
    totalRecords: 0,
    validOfficialTrailers: 0,
    missingTrailers: [],
    invalidTrailerIds: [],
    enrichedCount: 0,
    manualReviewRequired: [],
    sourcesInspected: [],
    note: "",
  };

  let modified = false;
  const inspectedKeys = new Set();
  const localOverridesByTmdb = new Map();

  // 1. Audit local managed catalog records
  if (catalogExists && Array.isArray(catalog.titles) && catalog.titles.length > 0) {
    report.sourcesInspected.push("data/sosonet-catalog.json");
    for (const entry of catalog.titles) {
      const isMovie = entry.mediaType === "movie";
      if (isMovie) report.totalMoviesInspected += 1;
      else report.totalSeriesInspected += 1;
      report.totalRecords += 1;
      if (entry.tmdbId) {
        const tmdbKey = `${entry.mediaType}:${entry.tmdbId}`;
        inspectedKeys.add(tmdbKey);
        localOverridesByTmdb.set(tmdbKey, entry);
      }

      const url = entry.trailerUrl;
      if (url) {
        const ytKey = extractYouTubeKey(url);
        if (ytKey || isValidHttpUrl(url)) {
          report.validOfficialTrailers += 1;
          continue;
        }
        report.invalidTrailerIds.push({
          source: "local_catalog",
          id: entry.id,
          tmdbId: entry.tmdbId ?? null,
          mediaType: entry.mediaType,
          title: entry.title,
          trailerUrl: url,
        });
        report.manualReviewRequired.push({
          source: "local_catalog",
          id: entry.id,
          title: entry.title,
          reason: "Invalid trailer URL or YouTube ID",
        });
        continue;
      }

      if (SHOULD_ENRICH && entry.tmdbId && hasTmdbCredentials) {
        try {
          const videosJson = await tmdbRequest(`/${entry.mediaType}/${entry.tmdbId}/videos`);
          const best = selectPrimaryTrailerFromVideos(videosJson?.results);
          if (best) {
            entry.trailerUrl = best.url;
            entry.updatedAt = new Date().toISOString();
            report.enrichedCount += 1;
            report.validOfficialTrailers += 1;
            modified = true;
            await sleep(80);
            continue;
          }
        } catch {
          // Recorded below as missing/manual review
        }
      }

      report.missingTrailers.push({
        source: "local_catalog",
        id: entry.id,
        tmdbId: entry.tmdbId ?? null,
        mediaType: entry.mediaType,
        title: entry.title,
      });
      report.manualReviewRequired.push({
        source: "local_catalog",
        id: entry.id,
        title: entry.title,
        reason: "No verified official trailer found",
      });
    }
  }

  // 2. Audit live TMDB catalog (popular/trending movies & TV series)
  if (hasTmdbCredentials) {
    try {
      const liveItems = [];
      for (let page = 1; page <= DISCOVER_PAGES; page += 1) {
        const movieList = await tmdbRequest("/discover/movie", {
          page,
          sort_by: "popularity.desc",
          include_adult: false,
          "primary_release_date.gte": "2026-01-01",
        });
        for (const m of Array.isArray(movieList?.results) ? movieList.results : []) {
          const key = `movie:${m.id}`;
          if (!inspectedKeys.has(key)) {
            inspectedKeys.add(key);
            liveItems.push({ mediaType: "movie", id: m.id, title: m.title || `Movie #${m.id}` });
          }
        }

        const tvList = await tmdbRequest("/discover/tv", {
          page,
          sort_by: "popularity.desc",
          include_adult: false,
          "first_air_date.gte": "2026-01-01",
        });
        for (const s of Array.isArray(tvList?.results) ? tvList.results : []) {
          const key = `tv:${s.id}`;
          if (!inspectedKeys.has(key)) {
            inspectedKeys.add(key);
            liveItems.push({ mediaType: "tv", id: s.id, title: s.name || `Series #${s.id}` });
          }
        }
        await sleep(100);
      }

      report.tmdbReachable = true;
      report.sourcesInspected.push(`TMDB live discover (${DISCOVER_PAGES} pages each)`);

      const nowMs = Date.now();
      const cacheTtlMs = 24 * 60 * 60 * 1000;

      for (const item of liveItems) {
        if (item.mediaType === "movie") report.totalMoviesInspected += 1;
        else report.totalSeriesInspected += 1;
        report.totalRecords += 1;

        const cacheKey = `${item.mediaType}:${item.id}`;
        const cached = cache[cacheKey];
        let trailer = null;

        if (cached && nowMs - (cached.checkedAt || 0) < cacheTtlMs) {
          trailer = cached.trailer;
        } else {
          try {
            const videosJson = await tmdbRequest(`/${item.mediaType}/${item.id}/videos`);
            trailer = selectPrimaryTrailerFromVideos(videosJson?.results);
            cache[cacheKey] = { checkedAt: nowMs, trailer };
            await sleep(75); // Gentle rate limit
          } catch (err) {
            report.manualReviewRequired.push({
              source: "tmdb_live",
              id: item.id,
              mediaType: item.mediaType,
              title: item.title,
              reason: `Failed to fetch videos (${err?.message || "network error"})`,
            });
            continue;
          }
        }

        if (trailer && extractYouTubeKey(trailer.key)) {
          report.validOfficialTrailers += 1;
        } else if (trailer) {
          report.invalidTrailerIds.push({
            source: "tmdb_live",
            id: item.id,
            mediaType: item.mediaType,
            title: item.title,
            trailerKey: trailer.key,
          });
          report.manualReviewRequired.push({
            source: "tmdb_live",
            id: item.id,
            mediaType: item.mediaType,
            title: item.title,
            reason: "Invalid YouTube trailer ID returned",
          });
        } else {
          report.missingTrailers.push({
            source: "tmdb_live",
            id: item.id,
            mediaType: item.mediaType,
            title: item.title,
          });
        }
      }

      await saveCache(cache);
      report.note = `Audited ${report.totalMoviesInspected} movies and ${report.totalSeriesInspected} series (${report.validOfficialTrailers} valid official trailers).`;
    } catch (err) {
      report.tmdbReachable = false;
      report.note = `Local catalog exists: ${catalogExists}. Live TMDB audit could not reach api.themoviedb.org (${err?.message || "network unavailable"}). Run this script outside a restricted network environment for full live TMDB coverage metrics.`;
    }
  } else {
    report.tmdbReachable = false;
    report.note = catalogExists
      ? "Audited local catalog only; TMDB credentials not configured."
      : "No local data/sosonet-catalog.json file and no TMDB credentials found.";
  }

  await mkdir(DATA_DIR, { recursive: true });
  if (modified) {
    await writeFile(CATALOG_PATH, JSON.stringify(catalog, null, 2), "utf8");
  }
  await writeFile(REPORT_PATH, JSON.stringify(report, null, 2), "utf8");
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error("Trailer audit failed:", err);
  process.exit(1);
});
