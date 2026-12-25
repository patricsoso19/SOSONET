import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

async function loadEnvKey(name) {
  if (process.env[name]?.trim()) return process.env[name].trim();
  try {
    const raw = await readFile(path.join(process.cwd(), ".env.local"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && m[1] === name) {
        return m[2].replace(/^['"]|['"]$/g, "").trim();
      }
    }
  } catch {
    // ignore
  }
  return "";
}

const REJECT_PATTERNS = [
  /\bofficial\s+(main\s+|teaser\s+|final\s+|red\s*band\s+|international\s+)?trailer\b/i,
  /\bfull\s+trailer\b/i,
  /\bmovie\s+trailer\b/i,
  /\bteaser\b/i,
  /\btrailer\b/i,
  /\btv\s*spot\b/i,
  /\bin\s+theaters\s+soon\b/i,
  /\bcoming\s+soon\b/i,
  /\bbehind\s+the\s+scenes\b/i,
  /\bblooper(?:s)?\b/i,
  /\bgag\s+reel\b/i,
  /\breview\b/i,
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
  /\bpromo\b/i,
  /\bcommercial\b/i,
  /\badvertisement\b/i,
  /\bshort\s+film\b/i,
  /\ba\.?i\.?\s*(?:generated|movie|film|short)\b/i,
  /\bgameplay\b/i,
  /\bminecraft\b/i,
  /\broblox\b/i,
  /\bgta\b/i,
  /\bfortnite\b/i,
  /\brecap\b/i,
  /\bmemes?\b/i,
  /\bfunk\b/i,
  /\bslowed\b/i,
  /\bmash(?:up|mp3)\b/i,
  /\bedit(?:s)?\b/i,
  /\bamv\b/i,
  /\btry\s+(?:not\s+)?to\s+laugh\b/i,
  /\bfunny\s+video\b/i,
  /\bpart\.\s*\d+/i,
  /\b#viral(?:shorts|video)?\b/i,
  /\b#shorts\b/i,
  /\b#edit\b/i,
  /\b#fyp\b/i,
  /\b#trending\b/i,
  /\b#explains\b/i,
  /\bexplains?\b/i,
  /\bsong\b/i,
  /\bdo\s+actors\b/i,
  /\bnormal\s+photo\b/i,
  /\bvr360\b/i,
  /\bcow\b/i,
  /\banimals\b/i,
  /\bmovie\s+recap\b/i,
  /\bmovies?\s+you\s+can['’]?t\s+miss\b/i,
  /\bnews\b/i,
  /\bpremiere\b/i,
  /\bred\s+carpet\b/i,
  /\bbox\s+office\b/i,
  /\bfeaturette\b/i,
  /\bmaking\s+of\b/i,
  /\bdeleted\s+scene\b/i,
  /\bpost[\s-]?credit\b/i,
  /\bvs\.?\s*compilation\b/i,
  /\bbest\s+moments?\s+compilation\b/i,
];

const REQUIRE_CLIP_PATTERN = /\b(movie\s+clip|official\s+clip|fight\s+scene|chase\s+scene|opening\s+scene|final\s+scene|scary\s+scene|funny\s+scene|action\s+scene|clip\s*\(|scene\s*\(|hd\s+clip|4k\s+clip|4k\s+hdr|movieclips)\b/i;

function isGenuineMovieScene(title, description) {
  const combined = `${title} ${description.slice(0, 300)}`;
  if (REJECT_PATTERNS.some((p) => p.test(combined))) return false;
  return REQUIRE_CLIP_PATTERN.test(title);
}

function parseIsoDurationSeconds(raw) {
  if (!raw) return null;
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(raw.trim());
  if (!m) return null;
  return (
    Number.parseInt(m[1] ?? "0", 10) * 3600 +
    Number.parseInt(m[2] ?? "0", 10) * 60 +
    Number.parseInt(m[3] ?? "0", 10)
  );
}

function extractExplicitYear(title) {
  // Prefer parenthesized release year e.g. "(2024)" or "(2025)"
  const paren = [...title.matchAll(/\((\d{4})\)/g)]
    .map((m) => Number.parseInt(m[1], 10))
    .filter((y) => y >= 1950 && y <= 2027);
  if (paren.length > 0) return paren[paren.length - 1];
  const any = [...title.matchAll(/\b(19[5-9]\d|20[0-2]\d)\b/g)]
    .map((m) => Number.parseInt(m[1], 10))
    .filter((y) => y >= 1950 && y <= 2027);
  return any.length > 0 ? Math.max(...any) : null;
}

const CURATED_QUERIES = [
  { genre: "action", q: '"2025" "Movie Clip" action fight scene' },
  { genre: "action", q: '"2024" "Movie Clip" action scene' },
  { genre: "sci-fi", q: '"2024" OR "2025" "Movie Clip" sci-fi scene' },
  { genre: "horror", q: '"2024" OR "2025" "Movie Clip" horror scary scene' },
  { genre: "comedy", q: '"2024" OR "2025" "Movie Clip" comedy funny scene' },
  { genre: "thriller", q: '"2024" OR "2025" "Movie Clip" thriller suspense scene' },
  { genre: "animation", q: '"2024" OR "2025" "Movie Clip" animated scene' },
  { genre: "romance", q: '"2024" OR "2025" "Movie Clip" romance scene' },
  { genre: "drama", q: '"2024" OR "2025" "Movie Clip" drama scene' },
  { genre: "action", q: '"2023" "Movie Clip" action scene' },
  { genre: "horror", q: '"2023" "Movie Clip" horror scene' },
  { genre: "animation", q: '"2023" "Movie Clip" animated scene' },
  { genre: "comedy", q: '"2022" OR "2023" "Movie Clip" comedy scene' },
];

async function verifyOembed(videoId) {
  try {
    const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`;
    const res = await fetch(url);
    return res.ok;
  } catch {
    return false;
  }
}

async function main() {
  const apiKey = await loadEnvKey("YOUTUBE_API_KEY");
  if (!apiKey) {
    console.error("ERROR: YOUTUBE_API_KEY not found in environment or .env.local");
    process.exit(1);
  }

  const seenIds = new Set();
  const seenTitles = new Set();
  const accepted = [];

  for (const spec of CURATED_QUERIES) {
    if (accepted.length >= 24) break;

    const searchUrl = new URL("https://www.googleapis.com/youtube/v3/search");
    searchUrl.searchParams.set("part", "snippet");
    searchUrl.searchParams.set("type", "video");
    searchUrl.searchParams.set("videoEmbeddable", "true");
    searchUrl.searchParams.set("videoDuration", "short");
    searchUrl.searchParams.set("safeSearch", "moderate");
    searchUrl.searchParams.set("publishedAfter", "2022-01-01T00:00:00Z");
    searchUrl.searchParams.set("relevanceLanguage", "en");
    searchUrl.searchParams.set("maxResults", "12");
    searchUrl.searchParams.set("q", spec.q);
    searchUrl.searchParams.set("key", apiKey);

    const searchRes = await fetch(searchUrl.toString());
    if (!searchRes.ok) {
      const errJson = await searchRes.json().catch(() => null);
      console.error(`Search failed for ${spec.genre}: HTTP ${searchRes.status}`, errJson?.error?.message ?? "");
      continue;
    }

    const searchData = await searchRes.json();
    const items = (searchData.items ?? []).filter((it) => it?.id?.videoId && it?.snippet?.title);
    const ids = items.map((it) => it.id.videoId).filter((id) => !seenIds.has(id));
    if (ids.length === 0) continue;

    const videosUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
    videosUrl.searchParams.set("part", "contentDetails,status,snippet");
    videosUrl.searchParams.set("id", ids.join(","));
    videosUrl.searchParams.set("key", apiKey);

    const videosRes = await fetch(videosUrl.toString());
    if (!videosRes.ok) continue;
    const videosData = await videosRes.json();

    let addedForQuery = 0;
    for (const v of videosData.items ?? []) {
      if (addedForQuery >= 3) break;
      const id = v.id;
      if (!id || seenIds.has(id)) continue;

      const title = v.snippet?.title ?? "";
      const description = v.snippet?.description ?? "";
      const channel = v.snippet?.channelTitle ?? "YouTube";
      const duration = parseIsoDurationSeconds(v.contentDetails?.duration);
      const embeddable = v.status?.embeddable === true;
      const isPublic = v.status?.privacyStatus === "public";
      const processed = !v.status?.uploadStatus || v.status.uploadStatus === "processed";
      const blockedCountries = v.contentDetails?.regionRestriction?.blocked ?? [];
      const explicitYear = extractExplicitYear(title);
      const uploadYear = Number.parseInt((v.snippet?.publishedAt ?? "").slice(0, 4), 10) || null;
      const year = explicitYear ?? uploadYear;

      if (!embeddable || !isPublic || !processed) continue;
      if (blockedCountries.length > 0) continue;
      if (!duration || duration < 25 || duration > 240) continue;
      // Require an explicit 2022-2026 movie release year OR reject old films explicitly tagged < 2022
      if (!explicitYear || explicitYear < 2022 || explicitYear > 2027) continue;
      if (!isGenuineMovieScene(title, description)) continue;

      const normTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 55);
      if (seenTitles.has(normTitle)) continue;

      const oembedOk = await verifyOembed(id);
      if (!oembedOk) continue;

      seenIds.add(id);
      seenTitles.add(normTitle);
      addedForQuery += 1;

      const now = new Date().toISOString();
      const fingerprint = createHash("sha256")
        .update(`https://youtube.canonical/video/${id}`)
        .digest("hex")
        .slice(0, 32);

      accepted.push({
        id: `yt-${id}`,
        sourceType: "youtube_shorts",
        sourcePlatform: "youtube_shorts_api",
        sourceVideoId: id,
        videoUrl: null,
        embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?enablejsapi=1&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3`,
        thumbnailUrl: null,
        creatorName: channel,
        creatorHandle: null,
        creatorAvatarUrl: null,
        title,
        caption: "",
        hashtags: [],
        genreSlugs: [spec.genre],
        linkedMedia: null,
        durationSeconds: duration,
        releaseYear: year,
        status: "published",
        publishedAt: v.snippet?.publishedAt || now,
        createdAt: now,
        rightsStatus: "official_embed_only",
        rightsBasis:
          "YouTube Data API v3 verified public embeddable movie clip (oEmbed HTTP 200) — official youtube-nocookie.com iframe embed only.",
        reviewStatus: "published",
        contentFingerprint: fingerprint,
        perceptualHash: null,
        aiConfidence: 0,
        aiConfidenceLevel: "none",
        aiVerificationStatus: "unidentified",
        aiReasoning:
          "Verified playable 2022-2026 movie scene via YouTube Data API v3 + oEmbed. TMDB_API_KEY is not currently set in .env.local, so no Watch Now movie link was fabricated.",
        aiEvidence: [
          `YouTube Data API v3 id=${id}`,
          `releaseYear=${year}`,
          `duration=${duration}s`,
          "embeddable=true",
          "oEmbed=200",
        ],
        aiCandidateMatches: [],
        detectedLanguage: "en",
        playbackStatus: "ok",
        processingError: null,
        duplicateOfReelId: null,
      });
    }
  }

  // Sort 2024-2026 first, then 2022-2023
  accepted.sort((a, b) => {
    const aTier = a.releaseYear >= 2024 ? 0 : 1;
    const bTier = b.releaseYear >= 2024 ? 0 : 1;
    if (aTier !== bTier) return aTier - bTier;
    return (b.releaseYear ?? 0) - (a.releaseYear ?? 0);
  });

  const dataDir = path.join(process.cwd(), "data");
  await mkdir(dataDir, { recursive: true });
  const outPath = path.join(dataDir, "sosonet-reels-videos.json");
  await writeFile(outPath, JSON.stringify({ version: 1, videos: accepted }, null, 2), "utf8");

  console.log(`Saved ${accepted.length} verified genuine 2022-2026 movie scene clips to ${outPath}`);
  for (const [i, v] of accepted.entries()) {
    console.log(
      `${i + 1}. [${v.genreSlugs[0]}] (${v.releaseYear}) ${v.durationSeconds}s | ${v.sourceVideoId} | ${v.creatorName} | ${v.title}`,
    );
  }
}

main().catch((err) => {
  console.error("FATAL:", err);
  process.exit(1);
});
