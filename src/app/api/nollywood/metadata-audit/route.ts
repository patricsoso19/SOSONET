import { NextResponse } from "next/server";
import { getMediaProvider } from "@/lib/media-provider";
import type { MovieDetail, MediaSummary } from "@/lib/media-provider/types";
import { auditNollywoodMetadata } from "@/lib/nollywood/metadata-audit";
import {
  getNollywoodCatalogSnapshot,
  getNollywoodDiscoveryAudit,
  getNollywoodYouTubeDetail,
} from "@/lib/nollywood/youtube-discovery";
import { normalizeNollywoodYouTubeMovie } from "@/lib/nollywood/standard-detail";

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

export async function GET() {
  const provider = getMediaProvider();
  const [discovered, discovery] = await Promise.all([
    getNollywoodCatalogSnapshot(),
    getNollywoodDiscoveryAudit(),
  ]);

  const details: MovieDetail[] = [];
  const failedDetailLookups: Array<{ id: number; title: string; reason: string }> = [];
  let tmdbMatchedRecords = 0;

  // Sequential batches keep provider pressure bounded while still iterating every
  // discovered record; failed items remain visible in the report.
  for (let offset = 0; offset < discovered.length; offset += 4) {
    const batch = discovered.slice(offset, offset + 4);
    const results = await Promise.all(
      batch.map(async (record) => {
        const videoId = record.href?.match(/\/movie\/yt-([A-Za-z0-9_-]{11})$/)?.[1];
        if (!videoId) {
          return { record: unresolvedDetail(record), failed: "Missing validated YouTube source identifier." };
        }
        try {
          const video = await getNollywoodYouTubeDetail(videoId);
          if (!video) {
            return { record: unresolvedDetail(record), failed: "YouTube detail lookup returned no validated movie." };
          }
          const detail = await normalizeNollywoodYouTubeMovie(video, provider, "en-US");
          return { record: detail, matched: detail.id !== record.id };
        } catch (error) {
          return {
            record: unresolvedDetail(record),
            failed: error instanceof Error ? error.message : "Unknown detail lookup failure.",
          };
        }
      }),
    );

    for (const result of results) {
      details.push(result.record);
      if ("matched" in result && result.matched) tmdbMatchedRecords += 1;
      if ("failed" in result) {
        failedDetailLookups.push({
          id: result.record.id,
          title: result.record.title,
          reason: result.failed,
        });
      }
    }
  }

  const fieldAudit = auditNollywoodMetadata(details);
  const completeSourceScan = discovery.configured &&
    discovery.sources.length > 0 &&
    discovery.sources.every((source) => source.exhausted && source.failedPages === 0) &&
    discovery.failedVideoBatches === 0 &&
    discovery.missingVideoDetails.length === 0;

  return NextResponse.json(
    {
      generatedAt: new Date().toISOString(),
      scope: "Every unique movie returned by the currently configured trusted-channel discovery pipeline and curated fallback records. This is not a census of all Nollywood releases or a persistent database inventory.",
      sourceAudit: discovery,
      completeSourceScan,
      totalDiscoveredRecords: discovered.length,
      totalUniqueRecords: new Set(discovered.map((record) => record.id)).size,
      persistedCatalogRecordCount: discovery.persistedRecordCount,
      successfullyEnrichedRecords: tmdbMatchedRecords,
      failedDetailLookupCount: failedDetailLookups.length,
      failedDetailLookups,
      ...fieldAudit,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
