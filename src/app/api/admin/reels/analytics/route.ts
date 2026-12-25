import { NextRequest, NextResponse } from "next/server";
import { isAdminRequestAuthenticated } from "@/lib/catalog/auth";
import { buildReelsAnalyticsSummary, getReelStatsMap } from "@/lib/reels/discovery/analytics";
import { getReelEngagementSnapshot } from "@/lib/reels/store";
import { listAllShortVideos } from "@/lib/reels/videos-store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  const [allVideos, engagement, stats] = await Promise.all([
    listAllShortVideos(),
    getReelEngagementSnapshot(null),
    getReelStatsMap(),
  ]);

  const summary = buildReelsAnalyticsSummary({
    allVideos,
    likeCounts: engagement.likeCounts,
    commentCounts: engagement.commentCounts,
    saveCounts: engagement.saveCounts,
    stats,
  });

  return NextResponse.json({ summary }, { headers: { "Cache-Control": "no-store" } });
}
