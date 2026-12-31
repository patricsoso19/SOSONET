import "server-only";

import { unstable_cache } from "next/cache";
import type { MediaSummary } from "@/lib/media-provider/types";
import {
  getReelsStorageStatus,
  readReelsDocument,
  writeReelsDocument,
} from "@/lib/reels/storage-adapter";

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
interface YouTubeSearchResponse { items?: YouTubeSearchItem[]; nextPageToken?: string; }
interface YouTubeVideoResponse { items?: YouTubeVideoItem[]; }
interface NollywoodCandidate {
  id: string;
  title: string;
  description: string;
  /** Independently verified film synopsis; never populated from YouTube upload captions. */
  synopsis?: string;
  synopsisSourceUrl?: string;
  /** Movie genres curated only when supported by the independently sourced synopsis. */
  genreIds?: number[];
  /** Independently verified movie release date/year; never inferred from upload publication date. */
  releaseDate?: string | null;
  releaseYear?: string | null;
  releaseDateSourceUrl?: string | null;
  releaseYearSourceUrl?: string | null;
  publishedAt: string;
  channelId: string;
  channelTitle: string;
  thumbnail: string;
  durationMinutes: number;
  views: number;
  likes: number;
  comments: number;
}

// Curated full-length uploads from a trusted channel. Upload timestamps are discovery evidence only and are never promoted to film release years.
// Snapshot metrics are a resilient fallback; live API data replaces them when available.
const CURATED_2026_UPLOAD_CANDIDATES: NollywoodCandidate[] = [
  {
    id: "-yVrN03f610", genreIds: [18], title: "MONICA - UCHE MONTANA, JOHN EKANEM, Latest 2026 Nigerian Movie",
    synopsis: "Monica is a firstborn daughter who gives up her education and personal ambitions to help support her struggling family. As the years pass, her sacrifices are taken for granted, and she faces emotional neglect, betrayal and difficult choices about love and independence. The story follows her struggle to reclaim her self-worth and build a life of her own.",
    synopsisSourceUrl: "https://africanfolder.com/monica-movie-review/",
    releaseDate: "2026-03-07", releaseYear: "2026",
    releaseDateSourceUrl: "https://ranksafrica.com/uche-montana-tv-among-nollywoods-5-star-youtube-channels-of-h1-2026/",
    releaseYearSourceUrl: "https://ranksafrica.com/uche-montana-tv-among-nollywoods-5-star-youtube-channels-of-h1-2026/",
    description: "A romantic drama from Uche Montana TV, starring Uche Montana and John Ekanem.",
    publishedAt: "2026-03-07", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/-yVrN03f610/hqdefault.jpg", durationMinutes: 124,
    views: 29_791_814, likes: 348_000, comments: 0,
  },
  {
    id: "YsW3tcUcvuY", genreIds: [18, 10751], title: "BEYOND BLOOD - UCHE MONTANA, EMEKA IKE, Latest 2026 Nigerian Movie",
    synopsis: "Chiaghanam is a successful defence lawyer whose marriage to Chimaroke, a widower with children, becomes increasingly controlling and abusive. When her husband brings another woman into their home, the conflict escalates into a painful fight for freedom and custody of the children she has helped raise. The courtroom battle challenges the meaning of motherhood, sacrifice and family beyond blood ties.",
    synopsisSourceUrl: "https://www.nollywood.com/movies/beyond-blood",
    releaseDate: "2026-11-07", releaseYear: "2026",
    releaseDateSourceUrl: "https://www.premiumtimesng.com/entertainment/nollywood/925271-movie-review-in-beyond-blood-the-law-sees-a-stepmother-the-children-see-their-mother.html",
    releaseYearSourceUrl: "https://www.premiumtimesng.com/entertainment/nollywood/925271-movie-review-in-beyond-blood-the-law-sees-a-stepmother-the-children-see-their-mother.html",
    description: "When betrayal turns into a desire for revenge, how far can someone go to make things right? A Nollywood drama about family conflict, secrets and vengeance.",
    publishedAt: "2026-11-07", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/YsW3tcUcvuY/hqdefault.jpg", durationMinutes: 173,
    views: 25_890_759, likes: 282_000, comments: 0,
  },
  {
    id: "Vzg7hNXk7lo", genreIds: [18, 10749], title: "THE MERGER - UCHE MONTANA, TIMINI EGBUSON, Latest 2026 Nigerian Movie",
    synopsis: "Theo and Natalie lead companies involved in a merger and are assigned to manage the deal together. What begins as a professional partnership develops into an unexpected romantic connection, forcing them to balance ambition, workplace responsibilities and feelings neither anticipated. Their relationship is tested by the public and personal consequences of mixing business with love.",
    synopsisSourceUrl: "https://www.zikoko.com/pop/the-10-best-nollywood-movies-to-watch-on-youtube-september-2026/",
    releaseDate: "2026-09-05", releaseYear: "2026",
    releaseDateSourceUrl: "https://www.nollywoodtimes.com/2026/09/the-merger-now-streaming-on-uche.html",
    releaseYearSourceUrl: "https://www.nollywoodtimes.com/2026/09/the-merger-now-streaming-on-uche.html",
    description: "An emotional Nollywood drama about love, attraction, complicated relationships and unexpected connections.",
    publishedAt: "2026-09-05", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/Vzg7hNXk7lo/hqdefault.jpg", durationMinutes: 95,
    views: 13_938_094, likes: 101_000, comments: 0,
  },
  {
    id: "4L1xY-tSOCw", genreIds: [18], title: "SECOND CHANCES - UCHE MONTANA, BIMBO ADEMOYE, BAMBAM OLAWUNMI, Latest 2026 Nigerian Movie",
    synopsis: "The film follows three women whose separate struggles bring them together around the need for a second chance. As they confront painful histories, family pressures and personal crises, they must find the strength to forgive, begin again and rebuild their lives. The story centres on resilience, solidarity and the possibility of a new beginning after loss.",
    synopsisSourceUrl: "https://www.nollywood.com/movies/second-chances",
    releaseDate: "2026-08-15", releaseYear: "2026",
    releaseDateSourceUrl: "https://nairametrics.com/2026/08/18/uche-montanas-second-chances-debuts-with-5-3-million-views-on-youtube/",
    releaseYearSourceUrl: "https://nairametrics.com/2026/08/18/uche-montanas-second-chances-debuts-with-5-3-million-views-on-youtube/",
    description: "An emotional drama about resilience, forgiveness, new beginnings and rebuilding life after loss.",
    publishedAt: "2026-08-15", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/4L1xY-tSOCw/hqdefault.jpg", durationMinutes: 164,
    views: 19_381_127, likes: 183_000, comments: 0,
  },
  {
    id: "Ia47wPj0Z7o", genreIds: [18, 10749], title: "A PLACE WITH YOU - UCHE MONTANA, CHIDI DIKE, Latest 2026 Nigerian Movie",
    synopsis: "A 25-year-old market woman who has been ridiculed for being unable to read decides to return to school and change her future. Adjusting to classroom life is difficult as she faces bullying from younger students, but new friendships and support help her gain confidence. As she makes progress and forms a romantic connection, unexpected challenges threaten the new life she is building.",
    synopsisSourceUrl: "https://www.nollywood.com/movies/a-place-with-you",
    releaseDate: "2026-01-31", releaseYear: "2026",
    releaseDateSourceUrl: "https://www.nollywood.com/movies/a-place-with-you",
    releaseYearSourceUrl: "https://www.nollywood.com/movies/a-place-with-you",
    description: "An emotional romantic drama about fate, healing and choosing love despite fear.",
    publishedAt: "2026-01-31", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/Ia47wPj0Z7o/hqdefault.jpg", durationMinutes: 115,
    views: 12_893_951, likes: 141_000, comments: 0,
  },
  {
    id: "nQ14h3EDlR0", genreIds: [18, 10749, 10751], title: "BEAUTY IS THE BEAST - UCHE MONTANA, KUNLE REMI, Latest 2026 Nigerian Movie",
    synopsis: "Anthena's carefully ordered life is disrupted when her estranged siblings secretly enter her household as domestic staff. Their arrival brings unresolved family history and hidden tensions into her home, while her relationship with Azuka, an heir to a real-estate business, becomes increasingly complicated. The film combines romance, family secrets and the challenge of confronting the past.",
    synopsisSourceUrl: "https://www.bellanaija.com/2026/08/5-uche-montana-films-to-watch-on-youtube-this-weekend/",
    releaseDate: "2026-02-14", releaseYear: "2026",
    releaseDateSourceUrl: "https://africanmoviedb.com/title/beauty-is-the-beast-2026",
    releaseYearSourceUrl: "https://africanmoviedb.com/title/beauty-is-the-beast-2026",
    description: "A romantic drama about fate, healing and choosing love despite fear.",
    publishedAt: "2026-02-14", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/nQ14h3EDlR0/hqdefault.jpg", durationMinutes: 118,
    views: 7_591_345, likes: 73_000, comments: 0,
  },
  {
    id: "tYp-UskX0cM", genreIds: [18, 10749], title: "THE LONG WAY HOME - UCHE MONTANA, MAURICE SAM, NADIA BUARI, Latest 2026 Nigerian Movie",
    synopsis: "A romance shaped by family secrets, unexpected pregnancy and betrayal puts long-standing relationships under severe strain. As buried truths come to light, the people at the centre of the story must face difficult choices about love, trust and the bonds that once held their families together.",
    synopsisSourceUrl: "https://www.nollywood.com/movies/the-long-way-home",
    releaseDate: "2026-07-04", releaseYear: "2026",
    releaseDateSourceUrl: "https://www.nollywood.com/movies/the-long-way-home",
    releaseYearSourceUrl: "https://www.nollywood.com/movies/the-long-way-home",
    description: "A Nigerian romantic drama featuring Uche Montana, Maurice Sam and Nadia Buari.",
    publishedAt: "2026-07-04", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/tYp-UskX0cM/hqdefault.jpg", durationMinutes: 133,
    views: 11_164_020, likes: 128_000, comments: 0,
  },
  {
    id: "7jteLIoNDaQ", genreIds: [18, 10751], title: "MONICA 2 - UCHE MONTANA, BLESSING ONWUKWE, JOSEPH MOMODU, Latest 2026 Nigerian Movie",
    synopsis: "Picking up after the first film, Monica tries to rebuild her life, grow her tailoring business and pursue her own future after years of sacrificing her dreams for her family. But her father's declining health and renewed family demands threaten to pull her back into the role of everyone else's caretaker. She must decide whether she can protect the progress she has made while still navigating love, grief and family responsibility.",
    synopsisSourceUrl: "https://www.premiumtimesng.com/entertainment/nollywood/877356-movie-review-monica-2-breaks-internet-with-a-story-many-nigerians-know-too-well.html",
    releaseDate: "2026-05-02", releaseYear: "2026",
    releaseDateSourceUrl: "https://www.premiumtimesng.com/entertainment/nollywood/877356-movie-review-monica-2-breaks-internet-with-a-story-many-nigerians-know-too-well.html",
    releaseYearSourceUrl: "https://www.premiumtimesng.com/entertainment/nollywood/877356-movie-review-monica-2-breaks-internet-with-a-story-many-nigerians-know-too-well.html",
    description: "A Nigerian feature film starring Uche Montana, Blessing Onwukwe and Joseph Momodu.",
    publishedAt: "2026-05-02", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/7jteLIoNDaQ/hqdefault.jpg", durationMinutes: 130,
    views: 29_139_793, likes: 510_000, comments: 0,
  },
  {
    id: "G8DHZC-JJgU", genreIds: [18, 10749], title: "WINGS TO FLY - UCHE MONTANA, BLOSSOM CHUKWUJEKWU, MICHAEL DAPPA, Latest 2026 Nigerian Movie",
    synopsis: "Chiamaka is an ambitious architect whose professional success creates tension in her relationship with a partner who resents the attention and opportunities she receives. A career milestone introduces a new professional connection, opening the possibility of a different future. As jealousy and insecurity collide with her ambitions, she must decide what kind of love and respect she will accept.",
    synopsisSourceUrl: "https://www.nollywood.com/movies/wings-to-fly",
    releaseDate: "2026-03-22", releaseYear: "2026",
    releaseDateSourceUrl: "https://africanmoviedb.com/title/wings-to-fly-2026",
    releaseYearSourceUrl: "https://africanmoviedb.com/title/wings-to-fly-2026",
    description: "A romantic drama about passion, betrayal and life-changing decisions.",
    publishedAt: "2026-03-22", channelId: "UCGRC6hm8mD8WqeY0auwrCrQ", channelTitle: "Uche Montana TV",
    thumbnail: "https://i.ytimg.com/vi/G8DHZC-JJgU/hqdefault.jpg", durationMinutes: 114,
    views: 7_764_441, likes: 92_000, comments: 0,
  },
  {
    id: "CKkuFOL0LSk", genreIds: [18, 10751], title: "OKOSISI - UCHE MONTANA, YUL EDOCHIE, Latest 2026 Nigerian Full Movie",
    synopsis: "A man's traditional title places growing pressure on his marriage and threatens the happiness of his family. As marital struggles intensify, his wife must weigh the demands of tradition and her husband's status against her own well-being and decide how much she can continue to endure.",
    synopsisSourceUrl: "https://www.nollywood.com/movies/okosisi-2026",
    releaseDate: "2026-12-12", releaseYear: "2026",
    releaseDateSourceUrl: "https://www.nollywood.com/movies/okosisi-2026",
    releaseYearSourceUrl: "https://www.nollywood.com/movies/okosisi-2026",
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
    // Only independently verified synopsis text is exposed as movie metadata.
    // YouTube upload descriptions are deliberately never used as the synopsis.
    overview: video.synopsis?.trim() ?? "",
    metadataEnrichmentStatus: video.synopsis?.trim() ? "verified" : "needs_synopsis",
    synopsisSourceUrl: video.synopsisSourceUrl,
    posterPath: video.thumbnail,
    backdropPath: video.thumbnail,
    artworkType: "landscape_thumbnail",
    sourcePublishedAt: video.publishedAt,
    releaseDate: video.releaseDate ?? null,
    releaseYear: video.releaseYear ?? video.releaseDate?.slice(0, 4) ?? null,
    releaseDateSourceUrl: video.releaseDateSourceUrl ?? null,
    releaseYearSourceUrl: video.releaseYearSourceUrl ?? video.releaseDateSourceUrl ?? null,
    // Upload duration is not an independently verified theatrical/runtime metadata field.
    runtime: null,
    runtimeSourceUrl: null,
    // YouTube has no standard movie star rating; never infer one from likes.
    rating: 0,
    voteCount: 0,
    popularity: video.views,
    originalLanguage: "und",
    genreIds: video.genreIds ?? [],
    adult: false,
    href: "/movie/yt-" + video.id,
    badgeLabel: "Nollywood",
  };
}

function getUploadEligibilityFailureReason(video: NollywoodCandidate): string | null {
  if (!video.publishedAt || !Number.isFinite(Date.parse(video.publishedAt))) {
    return "Missing or invalid YouTube upload timestamp; no movie release year is inferred.";
  }
  if (!TRUSTED_NOLLYWOOD_CHANNELS.some((channel) => channel.id === video.channelId)) {
    return "Uploader is not in the configured trusted-channel allowlist.";
  }
  if (EXCLUDED_TITLE.test(video.title)) {
    return "Title identifies a trailer, teaser, clip, review, reaction, episode or other excluded format.";
  }
  if (video.durationMinutes < 60) {
    return "YouTube video is shorter than 60 minutes and is not accepted as a full-length movie.";
  }
  if (video.views <= 0) return "Public view count is unavailable or zero.";
  if (!video.thumbnail) return "No usable source artwork URL was returned.";
  return null;
}

function isEligibleFullLengthNollywoodUpload(video: NollywoodCandidate): boolean {
  return getUploadEligibilityFailureReason(video) === null;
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
  for (let attempt = 0; attempt < 3; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(url.toString(), {
        next: { revalidate: CACHE_SECONDS },
        signal: AbortSignal.timeout(12_000),
      });
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
      continue;
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      const retryable = response.status === 408 || response.status === 429 || response.status >= 500;
      if (retryable && attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
        continue;
      }
      console.error("[Nollywood YouTube] API request failed", {
        status: response.status,
        detail: detail.slice(0, 500),
        attempts: attempt + 1,
      });
      throw new Error("YouTube API returned HTTP " + response.status);
    }

    return (await response.json()) as T;
  }
  throw new Error("YouTube API request exhausted its retry attempts.");
}

function getApiKey(): string | null {
  return process.env.YOUTUBE_API_KEY?.trim() || null;
}

interface NollywoodSourceAudit {
  channelId: string;
  channelTitle: string;
  pagesFetched: number;
  exhausted: boolean;
  failedPages: number;
  searchResultsReturned: number;
}

interface NollywoodDiscoveryResult {
  candidates: NollywoodCandidate[];
  sources: NollywoodSourceAudit[];
  failedVideoBatches: number;
  rawSearchResultCount: number;
  uniqueSearchCandidateCount: number;
  missingVideoDetails: string[];
  rejectedRecords: Array<{ id: string; title: string; reason: string }>;
}

interface NollywoodCatalogDocument {
  version: 1;
  updatedAt: string;
  records: NollywoodCandidate[];
  sourceAudit: NollywoodSourceAudit[];
}

interface CachedNollywoodDiscovery extends NollywoodDiscoveryResult {
  catalogRecords: NollywoodCandidate[];
  persistence: {
    persisted: boolean;
    durableStorageConfigured: boolean;
    storageBackend: string;
  };
}

async function readPersistedNollywoodCatalogDocument(): Promise<NollywoodCatalogDocument | null> {
  try {
    return await readReelsDocument<NollywoodCatalogDocument>("nollywood-catalog-v1");
  } catch (error) {
    console.error("[Nollywood catalog] Could not read the durable catalog document.", error);
    return null;
  }
}

async function readPersistedNollywoodCandidates(): Promise<NollywoodCandidate[]> {
  const document = await readPersistedNollywoodCatalogDocument();
  return Array.isArray(document?.records)
    ? document.records.filter((record) =>
        Boolean(record && typeof record.id === "string" && typeof record.title === "string"),
      )
    : [];
}

function mergeCandidate(existing: NollywoodCandidate | undefined, incoming: NollywoodCandidate): NollywoodCandidate {
  if (!existing) return incoming;
  return {
    ...existing,
    ...incoming,
    releaseDate: incoming.releaseDate ?? existing.releaseDate ?? null,
    releaseYear: incoming.releaseYear ?? existing.releaseYear ?? incoming.releaseDate?.slice(0, 4) ?? null,
    releaseDateSourceUrl: incoming.releaseDateSourceUrl ?? existing.releaseDateSourceUrl ?? null,
    releaseYearSourceUrl: incoming.releaseYearSourceUrl ?? existing.releaseYearSourceUrl ?? incoming.releaseDateSourceUrl ?? null,
    synopsis: incoming.synopsis?.trim() ? incoming.synopsis : existing.synopsis,
    synopsisSourceUrl: incoming.synopsisSourceUrl ?? existing.synopsisSourceUrl,
    genreIds: incoming.genreIds?.length ? incoming.genreIds : existing.genreIds,
  };
}

async function getNollywoodDiscoverySnapshot(apiKey: string): Promise<CachedNollywoodDiscovery> {
  // Keep the network scan inside Next's cache, but perform Supabase no-store reads/writes
  // outside unstable_cache as required by the Next.js data-cache contract.
  const discovered = await getCachedNollywoodCandidates(apiKey);
  const storage = getReelsStorageStatus();
  const previousDocument = await readPersistedNollywoodCatalogDocument();
  const records = new Map<string, NollywoodCandidate>();

  for (const candidate of previousDocument?.records ?? []) records.set(candidate.id, candidate);
  for (const candidate of CURATED_2026_UPLOAD_CANDIDATES) {
    records.set(candidate.id, mergeCandidate(records.get(candidate.id), candidate));
  }
  for (const candidate of discovered.candidates) {
    records.set(candidate.id, mergeCandidate(records.get(candidate.id), candidate));
  }

  const catalogRecords = [...records.values()];
  const nextDocument: NollywoodCatalogDocument = {
    version: 1,
    updatedAt: new Date().toISOString(),
    records: catalogRecords,
    sourceAudit: discovered.sources,
  };
  let persisted = false;
  if (storage.durableInServerless) {
    const unchanged = previousDocument &&
      JSON.stringify(previousDocument.records) === JSON.stringify(nextDocument.records) &&
      JSON.stringify(previousDocument.sourceAudit) === JSON.stringify(nextDocument.sourceAudit);
    if (unchanged) {
      persisted = true;
    } else {
      try {
        persisted = await writeReelsDocument<NollywoodCatalogDocument>("nollywood-catalog-v1", nextDocument);
      } catch (error) {
        console.error("[Nollywood catalog] Durable catalog write failed; live discovery remains available.", error);
      }
    }
  }

  return {
    ...discovered,
    catalogRecords,
    persistence: {
      persisted,
      durableStorageConfigured: storage.durableInServerless,
      storageBackend: storage.backend,
    },
  };
}

async function discoverCandidates(apiKey: string): Promise<NollywoodDiscoveryResult> {
  // Follow every provider continuation token. If quota or a transient error stops
  // a channel, report it explicitly instead of silently treating a partial page as complete.
  const channelResults = await Promise.all(
    TRUSTED_NOLLYWOOD_CHANNELS.map(async (channel) => {
      const items: NollywoodCandidate[] = [];
      let pageToken: string | undefined;
      let pagesFetched = 0;
      let failedPages = 0;
      let exhausted = false;
      const seenPageTokens = new Set<string>();

      do {
        if (pageToken && seenPageTokens.has(pageToken)) {
          failedPages += 1;
          console.error("[Nollywood YouTube] Repeated continuation token; stopping pagination.", { channelId: channel.id });
          break;
        }
        if (pageToken) seenPageTokens.add(pageToken);
        const url = new URL("https://www.googleapis.com/youtube/v3/search");
        url.searchParams.set("part", "snippet");
        url.searchParams.set("type", "video");
        url.searchParams.set("channelId", channel.id);
        url.searchParams.set("q", "Nigerian full movie");
        url.searchParams.set("videoDuration", "long");
        url.searchParams.set("order", "viewCount");
        url.searchParams.set("maxResults", "50");
        url.searchParams.set("key", apiKey);
        if (pageToken) url.searchParams.set("pageToken", pageToken);

        try {
          const result = await youtubeRequest<YouTubeSearchResponse>(url);
          pagesFetched += 1;
          for (const item of result.items ?? []) {
            const id = item.id?.videoId ?? "";
            const snippet = item.snippet;
            if (!/^[A-Za-z0-9_-]{11}$/.test(id) || !snippet?.title) continue;
            items.push({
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
            });
          }
          pageToken = result.nextPageToken;
          exhausted = !pageToken;
        } catch (error) {
          failedPages += 1;
          console.error("[Nollywood YouTube] Search pagination stopped before exhaustion.", {
            channelId: channel.id,
            pagesFetched,
            error,
          });
          break;
        }
      } while (pageToken);

      return {
        items,
        audit: {
          channelId: channel.id,
          channelTitle: channel.name,
          pagesFetched,
          exhausted,
          failedPages,
          searchResultsReturned: items.length,
        } satisfies NollywoodSourceAudit,
      };
    }),
  );

  const sources = channelResults.map((result) => result.audit);
  const searchItems = channelResults.flatMap((result) => result.items);
  const candidates = [...new Map(searchItems.map((item) => [item.id, item])).values()];
  if (candidates.length === 0) {
    return {
      candidates: [], sources, failedVideoBatches: 0,
      rawSearchResultCount: searchItems.length, uniqueSearchCandidateCount: 0, missingVideoDetails: [], rejectedRecords: [],
    };
  }

  const videos: YouTubeVideoItem[] = [];
  let failedVideoBatches = 0;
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
      failedVideoBatches += 1;
      console.error("[Nollywood YouTube] Video metadata batch failed.", {
        offset,
        batchSize: batch.length,
        error,
      });
    }
  }

  const returnedVideoIds = new Set(videos.map((item) => item.id).filter((id): id is string => Boolean(id)));
  const missingVideoDetails = candidates.filter((candidate) => !returnedVideoIds.has(candidate.id)).map((candidate) => candidate.id);
  const byId = new Map(candidates.map((item) => [item.id, item]));
  const rejectedRecords: Array<{ id: string; title: string; reason: string }> = [];
  const validated = videos.flatMap((item) => {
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
    const reason = getUploadEligibilityFailureReason(candidate);
    if (reason) {
      rejectedRecords.push({ id, title: candidate.title, reason });
      return [];
    }
    return [candidate];
  });

  return {
    candidates: validated,
    sources,
    failedVideoBatches,
    rawSearchResultCount: searchItems.length,
    uniqueSearchCandidateCount: candidates.length,
    missingVideoDetails,
    rejectedRecords,
  };
}

/** Provider pagination, accumulated catalog and durable-storage state. */
export async function getNollywoodDiscoveryAudit() {
  const apiKey = getApiKey();
  const storage = getReelsStorageStatus();
  if (!apiKey) {
    const stored = await readPersistedNollywoodCandidates();
    const catalog = new Map(stored.map((candidate) => [candidate.id, candidate]));
    for (const candidate of CURATED_2026_UPLOAD_CANDIDATES) {
      catalog.set(candidate.id, mergeCandidate(catalog.get(candidate.id), candidate));
    }
    return {
      configured: false,
      reason: "YOUTUBE_API_KEY is unavailable; no live source pagination can run.",
      curatedFallbackRecords: CURATED_2026_UPLOAD_CANDIDATES.length,
      rawSearchResultCount: 0,
      uniqueSearchCandidateCount: 0,
      discoveredUniqueRecords: 0,
      catalogRecordCount: catalog.size,
      persistedRecordCount: stored.length,
      missingVideoDetails: [],
      rejectedRecords: [],
      failedVideoBatches: 0,
      persistence: {
        persisted: stored.length > 0,
        durableStorageConfigured: storage.durableInServerless,
        storageBackend: storage.backend,
      },
      sources: TRUSTED_NOLLYWOOD_CHANNELS.map((channel) => ({
        channelId: channel.id,
        channelTitle: channel.name,
        pagesFetched: 0,
        exhausted: false,
        failedPages: 1,
        searchResultsReturned: 0,
      })),
    };
  }

  const result = await getNollywoodDiscoverySnapshot(apiKey);
  return {
    configured: true,
    curatedFallbackRecords: CURATED_2026_UPLOAD_CANDIDATES.length,
    rawSearchResultCount: result.rawSearchResultCount,
    uniqueSearchCandidateCount: result.uniqueSearchCandidateCount,
    discoveredUniqueRecords: result.candidates.length,
    catalogRecordCount: result.catalogRecords.length,
    persistedRecordCount: result.persistence.persisted ? result.catalogRecords.length : 0,
    missingVideoDetails: result.missingVideoDetails,
    rejectedRecords: result.rejectedRecords,
    failedVideoBatches: result.failedVideoBatches,
    persistence: result.persistence,
    sources: result.sources,
  };
}

/** Returns the accumulated source catalog, including records seen on earlier successful scans. */
export async function getNollywoodCatalogSnapshot(): Promise<MediaSummary[]> {
  const records = new Map<string, NollywoodCandidate>();
  for (const candidate of await readPersistedNollywoodCandidates()) {
    records.set(candidate.id, candidate);
  }
  for (const candidate of CURATED_2026_UPLOAD_CANDIDATES) {
    records.set(candidate.id, mergeCandidate(records.get(candidate.id), candidate));
  }

  const apiKey = getApiKey();
  if (apiKey) {
    try {
      const discovery = await getNollywoodDiscoverySnapshot(apiKey);
      for (const candidate of discovery.catalogRecords) {
        records.set(candidate.id, mergeCandidate(records.get(candidate.id), candidate));
      }
    } catch (error) {
      console.error("[Nollywood catalog] Snapshot refresh failed; returning persisted records.", error);
    }
  }

  return [...records.values()].map(makeMedia);
}

const getCachedNollywoodCandidates = unstable_cache(
  async (apiKey: string) => discoverCandidates(apiKey),
  ["sosonet-nollywood-candidates-v4"],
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

/** Live full-length uploads from configured trusted channels; snapshots keep the shelf available during API outages. */
export async function getTrendingNollywoodVideos(limit = 20): Promise<MediaSummary[]> {
  const apiKey = getApiKey();
  const merged = new Map(CURATED_2026_UPLOAD_CANDIDATES.map((video) => [video.id, video]));

  if (!apiKey) {
    console.error("[Nollywood YouTube] Server-side YOUTUBE_API_KEY is unavailable; using curated fallback records.");
  } else {
    try {
      const liveResult = await getNollywoodDiscoverySnapshot(apiKey);
      for (const candidate of liveResult.candidates) {
        const curated = merged.get(candidate.id);
        // Keep independently researched synopsis data when live YouTube metadata refreshes a curated title.
        merged.set(
          candidate.id,
          curated?.synopsis
            ? {
                ...candidate,
                releaseYear: curated.releaseYear ?? candidate.releaseYear,
                synopsis: curated.synopsis,
                synopsisSourceUrl: curated.synopsisSourceUrl,
                genreIds: curated.genreIds ?? candidate.genreIds,
              }
            : candidate,
        );
      }
    } catch (error) {
      console.error("[Nollywood YouTube] Discovery failed; using curated fallback records and cached TMDB data.", error);
    }
  }

  const now = Date.now();
  return [...merged.values()]
    .filter(isEligibleFullLengthNollywoodUpload)
    .sort((a, b) => rankScore(b, now) - rankScore(a, now) || b.views - a.views)
    .slice(0, Math.max(0, limit))
    .map(makeMedia);
}

/** Re-fetches a validated YouTube movie; curated or persisted source records keep detail links usable during outages. */
export async function getNollywoodYouTubeDetail(
  videoId: string,
): Promise<NollywoodYouTubeDetail | null> {
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
  const curatedFallback = CURATED_2026_UPLOAD_CANDIDATES.find((video) => video.id === videoId);
  const apiKey = getApiKey();
  const storedFallback = apiKey ? undefined : (await readPersistedNollywoodCandidates()).find((video) => video.id === videoId);
  const fallback = curatedFallback ?? storedFallback;
  if (!apiKey) return fallback ? toDetail(fallback) : null;

  try {
    // Resolve detail requests from the same cached, validated discovery catalog
    // that generated homepage cards. This keeps IDs and artwork consistent
    // across separate serverless function instances and API quota outages.
    const discovered = await getNollywoodDiscoverySnapshot(apiKey);
    const catalogMatch = discovered.catalogRecords.find((candidate) => candidate.id === videoId);
    if (catalogMatch) {
      const mergedMatch = fallback?.synopsis
        ? {
            ...catalogMatch,
            synopsis: fallback.synopsis,
            synopsisSourceUrl: fallback.synopsisSourceUrl,
          }
        : catalogMatch;
      return toDetail(mergedMatch);
    }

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
    if (!isEligibleFullLengthNollywoodUpload(candidate)) return fallback ? toDetail(fallback) : null;
    const mergedCandidate = fallback?.synopsis
      ? {
          ...candidate,
          synopsis: fallback.synopsis,
          synopsisSourceUrl: fallback.synopsisSourceUrl,
        }
      : candidate;
    return toDetail(mergedCandidate);
  } catch (error) {
    console.error("[Nollywood YouTube] Detail lookup failed; using verified snapshot when available.", error);
    return fallback ? toDetail(fallback) : null;
  }
}
