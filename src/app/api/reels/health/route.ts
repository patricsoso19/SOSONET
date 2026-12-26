import { NextResponse } from "next/server";
import { getIntegrationStatuses } from "@/lib/reels/discovery/sources";
import { isLikelyTrailerText, canPublishWithRights, isRightsExpired } from "@/lib/reels/discovery/rights";
import {
  isAllowedDirectVideoUrl,
  isAllowedSocialEmbedUrl,
} from "@/lib/reels/types";
import {
  getShortVideoStorageDiagnostics,
  listAllShortVideos,
} from "@/lib/reels/videos-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Read-only, secret-safe Reels diagnostics.
 * Never returns video URLs, credentials, filesystem paths, or private records.
 */
export async function GET() {
  try {
    const [storage, videos] = await Promise.all([
      getShortVideoStorageDiagnostics(),
      listAllShortVideos(),
    ]);
    const now = new Date();

    const counts = {
      total: videos.length,
      published: 0,
      draft: 0,
      reviewBlocked: 0,
      rightsBlocked: 0,
      expiredRights: 0,
      playbackFailed: 0,
      trailerFiltered: 0,
      invalidPlaybackUrl: 0,
      feedEligible: 0,
    };

    for (const video of videos) {
      const isPublished = video.status === "published" &&
        (!video.reviewStatus || video.reviewStatus === "published");
      if (isPublished) counts.published += 1;
      else counts.draft += 1;

      if (video.reviewStatus && video.reviewStatus !== "published") {
        counts.reviewBlocked += 1;
      }
      if (!canPublishWithRights(video.rightsStatus, video.rightsExpiresAt, now)) {
        counts.rightsBlocked += 1;
      }
      if (isRightsExpired(video.rightsExpiresAt, now)) counts.expiredRights += 1;
      if (video.playbackStatus === "failed") counts.playbackFailed += 1;
      if (isLikelyTrailerText(video.title, video.caption, video.hashtags).isTrailer) {
        counts.trailerFiltered += 1;
      }

      const playable = video.sourceType === "direct_video"
        ? isAllowedDirectVideoUrl(video.videoUrl)
        : isAllowedSocialEmbedUrl(video.embedUrl);
      if (!playable) counts.invalidPlaybackUrl += 1;

      if (
        isPublished &&
        canPublishWithRights(video.rightsStatus, video.rightsExpiresAt, now) &&
        video.playbackStatus !== "failed" &&
        !isLikelyTrailerText(video.title, video.caption, video.hashtags).isTrailer &&
        playable
      ) {
        counts.feedEligible += 1;
      }
    }

    const integrations = getIntegrationStatuses()
      .filter((item) => ["youtube_shorts_api", "tiktok_official_api", "instagram_graph_api", "facebook_video_api", "licensed_provider", "creator_upload", "admin_curated", "database"].includes(item.id))
      .map(({ id, name, category, configured, mode, notes }) => ({
        id, name, category, configured, mode, notes,
      }));

    const recommendations: string[] = [];
    if (storage.state !== "available") {
      recommendations.push("Restore or create the Reels catalog using persistent server storage.");
    }
    if (counts.feedEligible === 0) {
      recommendations.push("Publish at least one playable clip with verified rights through Admin → Reels.");
    }
    if (!integrations.some((item) => item.id === "youtube_shorts_api" && item.configured)) {
      recommendations.push("Configure YOUTUBE_API_KEY to enable official YouTube clip discovery.");
    }
    if (!integrations.some((item) => item.id === "database" && item.configured)) {
      recommendations.push("Configure durable production database storage; local JSON files are not persistent on serverless hosting.");
    }

    return NextResponse.json(
      {
        ok: storage.state === "available" && counts.feedEligible > 0,
        checkedAt: now.toISOString(),
        storage,
        counts,
        integrations,
        recommendations,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Reels health check could not complete." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
