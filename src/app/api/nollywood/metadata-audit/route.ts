import { NextRequest, NextResponse } from "next/server";
import { isAdminRequestAuthenticated } from "@/lib/catalog/auth";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";
import { getMediaProvider } from "@/lib/media-provider";
import type { MovieDetail, MediaSummary } from "@/lib/media-provider/types";
import { auditNollywoodMetadata } from "@/lib/nollywood/metadata-audit";
import {
  getNollywoodCatalogSnapshot,
  getNollywoodDiscoveryAudit,
  getNollywoodYouTubeDetail,
} from "@/lib/nollywood/youtube-discovery";
import { normalizeNollywoodYouTubeMovie } from "@/lib/nollywood/standard-detail";
import { getReelsStorageStatus, writeReelsDocument } from "@/lib/reels/storage-adapter";
import {
  mergeVerifiedMovieDetail,
  readPersistedNollywoodDetails,
  type PersistedNollywoodDetail,
  type PersistedNollywoodDetailsDocument,
} from "@/lib/nollywood/persisted-details";

export const dynamic = "force-dynamic";

function unresolvedDetail(record: MediaSummary): MovieDetail {
  return {
    ...record,
    mediaType: "movie",
    tagline: null,
    runtime: null,
    status: "Unknown",
    budget: 0,
    revenue: 0,
    homepage: null,
    imdbId: null,
    genres: [],
    productionCompanies: [],
    productionCountries: [],
    collection: null,
    videos: [],
    cast: [],
    crew: [],
    watchProviders: null,
    recommendations: [],
    similar: [],
  };
}

function getFieldSources(detail: MovieDetail, tmdbMatched: boolean): Record<string, string | null> {
  return {
    title: tmdbMatched ? "TMDB exact-title Nigerian identity match" : "Trusted-channel upload title; identity unverified",
    releaseYear: detail.releaseYearSourceUrl ?? detail.releaseDateSourceUrl ?? (detail.releaseDate ? "TMDB release date" : null),
    poster: detail.artworkType === "portrait_poster" ? "TMDB poster" : null,
    backdrop: tmdbMatched && detail.backdropPath?.startsWith("/") ? "TMDB backdrop" : null,
    synopsis: detail.synopsisSourceUrl ?? (tmdbMatched && detail.overview ? "TMDB movie overview" : null),
    runtime: detail.runtimeSourceUrl ?? (detail.runtime && detail.runtime > 0 && tmdbMatched ? "TMDB full movie runtime" : null),
    genres: detail.genres.length ? "TMDB movie genres" : null,
    productionCountry: detail.productionCountries.length ? "TMDB production countries" : null,
    cast: detail.cast.length ? "TMDB credits" : null,
    director: detail.crew.some((person) => person.role.toLowerCase().includes("director")) ? "TMDB crew credits" : null,
    productionCompany: detail.productionCompanies.length ? "TMDB production companies" : null,
    officialTrailer: detail.videos.some((video) => video.site === "YouTube" && video.official) ? "TMDB official video listing" : null,
  };
}

export async function GET(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }
  const limit = checkRateLimit("nollywood-audit:" + getClientIdentifier(request.headers), 2, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Nollywood audit rate limit reached." }, { status: 429 });
  }

  const provider = getMediaProvider();
  const storage = getReelsStorageStatus();
  const [discovered, discovery] = await Promise.all([
    getNollywoodCatalogSnapshot(),
    getNollywoodDiscoveryAudit(),
  ]);

  const persisted = new Map<string, PersistedNollywoodDetail>(
    (await readPersistedNollywoodDetails())
      .filter((item) => item.videoId && item.detail)
      .map((item) => [item.videoId, item] as const),
  );

  const previouslyPersistedDetailCount = persisted.size;
  const failedDetailLookups: Array<{ videoId: string; id: number; title: string; reason: string }> = [];
  let tmdbMatchedRecords = 0;
  let successfulDetailLookups = 0;
  let writesSucceeded = false;

  // Process every accumulated record in bounded batches and checkpoint each batch
  // when durable storage is configured. Existing verified fields survive weaker refreshes.
  for (let offset = 0; offset < discovered.length; offset += 4) {
    const batch = discovered.slice(offset, offset + 4);
    const results = await Promise.all(batch.map(async (record) => {
      const videoId = record.href?.startsWith("/movie/yt-") ? record.href.slice(10) : undefined;
      if (!videoId || videoId.length !== 11) {
        return { record: unresolvedDetail(record), failed: "Missing validated YouTube source identifier." };
      }
      try {
        const video = await getNollywoodYouTubeDetail(videoId);
        if (!video) {
          return {
            record: persisted.get(videoId)?.detail ?? unresolvedDetail(record),
            failed: "YouTube detail lookup returned no validated movie.",
            videoId,
          };
        }
        const detail = await normalizeNollywoodYouTubeMovie(video, provider, "en-US");
        return { record: detail, videoId, matched: detail.id !== record.id };
      } catch (error) {
        return {
          record: persisted.get(videoId)?.detail ?? unresolvedDetail(record),
          failed: error instanceof Error ? error.message : "Unknown detail lookup failure.",
          videoId,
        };
      }
    }));

    for (const result of results) {
      const videoId = "videoId" in result ? result.videoId : undefined;
      const existing = videoId ? persisted.get(videoId) : undefined;
      const detail = mergeVerifiedMovieDetail(existing?.detail, result.record);
      if (videoId) {
        const matched = "matched" in result && result.matched;
        persisted.set(videoId, {
          videoId,
          detail,
          lastAuditedAt: new Date().toISOString(),
          identityConfidence: matched || existing?.identityConfidence === "high" ? "high" : "unverified",
          fieldSources: Object.fromEntries(
            Object.entries(getFieldSources(detail, matched || existing?.identityConfidence === "high"))
              .map(([field, source]) => [field, source ?? existing?.fieldSources[field] ?? null]),
          ),
        });
      }
      if ("matched" in result) {
        successfulDetailLookups += 1;
        if (result.matched) tmdbMatchedRecords += 1;
      }
      if ("failed" in result && typeof result.failed === "string") {
        failedDetailLookups.push({
          videoId: videoId ?? "unknown",
          id: detail.id,
          title: detail.title,
          reason: result.failed,
        });
      }
    }

    if (storage.durableInServerless) {
      try {
        writesSucceeded = await writeReelsDocument<PersistedNollywoodDetailsDocument>(
          "nollywood-enriched-details-v1",
          { version: 1, updatedAt: new Date().toISOString(), records: [...persisted.values()] },
        ) || writesSucceeded;
      } catch (error) {
        console.error("[Nollywood audit] Batch checkpoint could not be persisted.", { offset, error });
      }
    }
  }

  const fieldAudit = auditNollywoodMetadata([...persisted.values()].map((item) => item.detail));
  const completeSourceScan = discovery.configured &&
    discovery.sources.length > 0 &&
    discovery.sources.every((source) => source.exhausted && source.failedPages === 0) &&
    discovery.failedVideoBatches === 0 &&
    discovery.missingVideoDetails.length === 0;

  return NextResponse.json(
    {
      generatedAt: new Date().toISOString(),
      scope: "Accumulated unique movies from configured trusted-channel discovery and curated records. Provider pagination and durable persistence are reported separately; this is not a census of every Nollywood release.",
      sourceAudit: discovery,
      completeSourceScan,
      skippedRecords: [
        ...discovery.rejectedRecords.map((record) => ({
          sourceId: record.id,
          title: record.title,
          reason: record.reason,
        })),
        ...discovery.missingVideoDetails.map((sourceId) => ({
          sourceId,
          title: null,
          reason: "YouTube videos.list did not return this search result; metadata could not be verified.",
        })),
      ],
      totalDiscoveredRecords: discovered.length,
      totalUniqueRecords: new Set(discovered.map((record) => record.id)).size,
      persistedCatalogRecordCount: discovery.persistedRecordCount,
      auditedDetailRecordCount: persisted.size,
      persistedEnrichedRecordCount: writesSucceeded ? persisted.size : previouslyPersistedDetailCount,
      successfulDetailLookups,
      successfullyEnrichedRecords: tmdbMatchedRecords,
      failedDetailLookupCount: failedDetailLookups.length,
      failedDetailLookups,
      alreadyCompleteRecords: fieldAudit.totalMovies - fieldAudit.unresolvedRecords,
      recordsRequiringManualReview: fieldAudit.recordsRequiringReview,
      recordProvenance: [...persisted.values()].map((item) => ({
        videoId: item.videoId,
        title: item.detail.title,
        identityConfidence: item.identityConfidence,
        lastAuditedAt: item.lastAuditedAt,
        fieldSources: item.fieldSources,
      })),
      persistence: {
        durableStorageConfigured: storage.durableInServerless,
        storageBackend: storage.backend,
        checkpointWriteSucceeded: writesSucceeded,
        resumable: storage.durableInServerless && writesSucceeded,
      },
      ...fieldAudit,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
