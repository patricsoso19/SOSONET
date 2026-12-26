import { NextResponse } from "next/server";
import { getIntegrationStatuses } from "@/lib/reels/discovery/sources";
import { isLikelyTrailerText, canPublishWithRights } from "@/lib/reels/discovery/rights";
import { isAllowedDirectVideoUrl, isAllowedSocialEmbedUrl } from "@/lib/reels/types";
import { getShortVideoStorageDiagnostics, listAllShortVideos } from "@/lib/reels/videos-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Read-only, secret-safe health report for the public Reels experience.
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
      if (video.status === "published") counts.published += 1;
      else counts.draft += 1;

      const reviewOk = !video.reviewStatus || video.reviewStatus === "published";
      const rightsExpired = Boolean(
        video.rightsExpiresAt && new Date(video.rightsExpiresAt).getTime() <= now.getTime(),
      );
      const rightsOk = canPublishWithRights(video.rightsStatus, video.rightsExpiresAt, now);
      const trailer = isLikelyTrailerText(video.title, video.caption, video.hashtags).isTrailer;
      const playbackOk =
        video.playbackStatus !== "failed" &&
        (video.sourceType === "direct_video"
          ? isAllowedDirectVideoUrl(video.videoUrl)
          : isAllowedSocialEmbedUrl(video.embedUrl));

      if (video.status !== "published" || !reviewOk) counts.reviewBlocked += 1;
      if (!rightsOk) counts.rightsBlocked += 1;
      if (rightsExpired) counts.expiredRights += 1;
      if (video.playbackStatus === "failed") counts.playbackFailed += 1;
      if (trailer) counts.trailerFiltered += 1;
      if (!playbackOk) counts.invalidPlaybackUrl += 1;

      if (
        video.status === "published" &&
        reviewOk &&
        rightsOk &&
        !trailer &&
        playbackOk
      ) {
        counts.feedEligible += 1;
      }
    }

    const integrations = getIntegrationStatuses()
      .filter((item) => item.category === "video_source" || item.category === "database")
      .map(({ id, name, category, configured, mode, notes }) => ({
        id,
        name,
        category,
        configured,
        mode,
        notes,
      }));

    const recommendations: string[] = [];
    if (storage.state !== "ready") {
      recommendations.push("Create or repair the Reels catalog on persistent server storage.");
    } else if (counts.total === 0) {
      recommendations.push("Add video records through Admin → Reels or run discovery with a configured source.");
    }
    if (counts.total > 0 && counts.feedEligible === 0) {
      recommendations.push("Review publication status, usage rights, trailer filtering, and playable embed/video URLs in Admin → Reels.");
    }
    if (!integrations.some((item) => item.id === "youtube_shorts_api" && item.configured)) {
      recommendations.push("Configure YOUTUBE_API_KEY in the deployment environment to enable YouTube discovery.");
    }
    if (!integrations.some((item) => item.id === "database" && item.configured)) {
      recommendations.push("Configure persistent production storage; local JSON files are not durable on ephemeral/serverless hosting.");
    }

    return NextResponse.json(
      {
        ok: storage.state === "ready" && counts.feedEligible > 0,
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
      {
        ok: false,
        checkedAt: new Date().toISOString(),
        error: "Reels health check failed. Inspect the deployment function logs.",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
