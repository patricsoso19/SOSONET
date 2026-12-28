import { NextResponse } from "next/server";
import { getMediaProvider } from "@/lib/media-provider";
import { enrichNollywoodYouTubeSummary } from "@/lib/nollywood/standard-detail";
import { auditNollywoodMetadata } from "@/lib/nollywood/metadata-audit";
import { getTrendingNollywoodVideos } from "@/lib/nollywood/youtube-discovery";

export const dynamic = "force-dynamic";

export async function GET() {
  const provider = getMediaProvider();
  const discovered = await getTrendingNollywoodVideos(Number.MAX_SAFE_INTEGER);
  const enriched = [];
  // Keep metadata-provider requests bounded to avoid flooding TMDB on an audit request.
  for (let offset = 0; offset < discovered.length; offset += 4) {
    const batch = discovered.slice(offset, offset + 4);
    enriched.push(
      ...(await Promise.all(
        batch.map((record) =>
          enrichNollywoodYouTubeSummary(record, provider, "en-US"),
        ),
      )),
    );
  }

  return NextResponse.json(
    {
      generatedAt: new Date().toISOString(),
      scope: "All records returned by the configured trusted-channel Nollywood discovery pipeline (currently up to 50 YouTube search results per trusted channel, plus curated records). This audits the full returned discovery set, not every Nigerian film ever released or every page of YouTube search results.",
      ...auditNollywoodMetadata(enriched),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
