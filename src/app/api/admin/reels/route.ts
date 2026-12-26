import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdminRequestAuthenticated } from "@/lib/catalog/auth";
import { processDiscoveryCandidate, reidentifyReelById } from "@/lib/reels/discovery/pipeline";
import type { AdminDecisionRecord, ReviewStatus, RightsStatus } from "@/lib/reels/discovery/types";
import { getReelsStorageStatus } from "@/lib/reels/storage-adapter";
import {
  buildCanonicalMediaHref,
  createShortVideoSchema,
  isSafeInternalMediaHref,
  reelIdSchema,
  reviewStatusSchema,
  rightsStatusSchema,
  type ReelGenreTag,
} from "@/lib/reels/types";
import {
  deleteShortVideo,
  getShortVideoStorageDiagnostics,
  listAllShortVideos,
  updateShortVideo,
} from "@/lib/reels/videos-store";
import { checkRateLimit, getClientIdentifier, isSafeExternalUrl } from "@/lib/security";

export const dynamic = "force-dynamic";

const VALID_REVIEW_FILTERS = new Set<string>([
  "pending_review",
  "approved",
  "published",
  "rejected",
  "unidentified",
  "duplicate",
  "rights_required",
]);

const patchSchema = z.object({
  id: reelIdSchema,
  action: z
    .enum([
      "approve",
      "reject",
      "publish",
      "unpublish",
      "verify_rights",
      "update_match",
      "update_genres",
      "reidentify",
      "flag_duplicate",
    ])
    .optional(),
  adminNote: z.string().trim().max(400).optional(),
  reviewStatus: reviewStatusSchema.optional(),
  rightsStatus: rightsStatusSchema.optional(),
  rightsBasis: z.string().trim().max(300).optional(),
  rightsExpiresAt: z.string().trim().max(64).nullable().optional(),
  title: z.string().trim().min(1).max(160).optional(),
  caption: z.string().trim().max(1000).optional(),
  status: z.enum(["published", "draft"]).optional(),
  genreSlugs: z
    .array(
      z.enum([
        "action",
        "comedy",
        "romance",
        "horror",
        "drama",
        "thriller",
        "sci-fi",
        "animation",
        "adventure",
        "fantasy",
        "documentary",
      ]),
    )
    .min(1)
    .max(5)
    .optional(),
  linkedMedia: z
    .object({
      mediaType: z.enum(["movie", "tv"]),
      movieId: z.number().int().positive(),
      title: z.string().trim().min(1).max(200),
      year: z.string().trim().max(12).default("TBA"),
      rating: z.number().min(0).max(10).default(0),
      posterPath: z.string().trim().nullable().default(null),
      backdropPath: z.string().trim().nullable().default(null),
      href: z
        .string()
        .trim()
        .min(1)
        .max(240)
        .refine((val) => isSafeInternalMediaHref(val), {
          message: "Linked media href must point to /movie/{id} or /tv/{id}.",
        })
        .optional(),
      watchNowUrl: z.string().trim().nullable().default(null),
      downloadUrl: z
        .string()
        .trim()
        .nullable()
        .optional()
        .transform((val) => (val && isSafeExternalUrl(val) ? val : null)),
    })
    .nullable()
    .optional(),
});

export async function GET(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  const filter = request.nextUrl.searchParams.get("filter") ?? "all";
  const all = await listAllShortVideos();
  const videos =
    filter !== "all" && VALID_REVIEW_FILTERS.has(filter)
      ? all.filter(
          (v) =>
            (v.reviewStatus ?? (v.status === "published" ? "published" : "pending_review")) ===
            filter,
        )
      : all;

  const counts = {
    all: all.length,
    pending_review: 0,
    unidentified: 0,
    rights_required: 0,
    approved: 0,
    published: 0,
    duplicate: 0,
    rejected: 0,
  };
  for (const v of all) {
    const rs = v.reviewStatus ?? (v.status === "published" ? "published" : "pending_review");
    if (rs in counts) {
      counts[rs as keyof typeof counts] += 1;
    }
  }

  return NextResponse.json(
    { videos, total: all.length, counts, storageStatus: getReelsStorageStatus(), contentStatus: await getShortVideoStorageDiagnostics() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`admin-reels-write:${clientId}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded. Wait a moment." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = createShortVideoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const rawBody = body as {
    rightsStatus?: string;
    rightsBasis?: string;
    rightsExpiresAt?: string | null;
    autoPublish?: boolean;
  };
  const rightsParsed = rightsStatusSchema.safeParse(rawBody.rightsStatus);
  const rightsStatus: RightsStatus = rightsParsed.success
    ? rightsParsed.data
    : parsed.data.sourceType === "direct_video"
      ? "pending_verification"
      : "official_embed_only";

  const linkedMedia = parsed.data.linkedMedia
    ? {
        ...parsed.data.linkedMedia,
        href: buildCanonicalMediaHref(
          parsed.data.linkedMedia.mediaType,
          parsed.data.linkedMedia.movieId,
        ),
        watchNowUrl: buildCanonicalMediaHref(
          parsed.data.linkedMedia.mediaType,
          parsed.data.linkedMedia.movieId,
        ),
        downloadUrl:
          parsed.data.linkedMedia.downloadUrl &&
          isSafeExternalUrl(parsed.data.linkedMedia.downloadUrl)
            ? parsed.data.linkedMedia.downloadUrl
            : null,
      }
    : null;

  const { video, outcome, skippedExisting } = await processDiscoveryCandidate(
    {
      sourcePlatform: parsed.data.sourceType === "direct_video" ? "creator_upload" : "admin_curated",
      sourceVideoId: parsed.data.id ?? `${Date.now()}`,
      sourceType: parsed.data.sourceType,
      videoUrl: parsed.data.videoUrl ?? null,
      embedUrl: parsed.data.embedUrl ?? null,
      thumbnailUrl: parsed.data.thumbnailUrl ?? null,
      creatorName: parsed.data.creatorName,
      creatorHandle: parsed.data.creatorHandle ?? null,
      creatorAvatarUrl: parsed.data.creatorAvatarUrl ?? null,
      title: parsed.data.title,
      caption: parsed.data.caption,
      hashtags: parsed.data.hashtags,
      durationSeconds: parsed.data.durationSeconds ?? null,
      rightsStatus,
      rightsBasis: rawBody.rightsBasis ?? "Manually curated by administrator.",
      rightsExpiresAt:
        typeof rawBody.rightsExpiresAt === "string" && rawBody.rightsExpiresAt.trim()
          ? rawBody.rightsExpiresAt.trim()
          : null,
      explicitGenres: parsed.data.genreSlugs as ReelGenreTag[],
      explicitLinkedMedia: linkedMedia,
    },
    { autoPublishEnabled: Boolean(rawBody.autoPublish && parsed.data.status === "published") },
  );

  return NextResponse.json(
    { video, outcome, skippedExisting: Boolean(skippedExisting) },
    { status: skippedExisting ? 200 : 201, headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`admin-reels-write:${clientId}`, 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded. Wait a moment." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  if (parsed.data.action === "reidentify") {
    const updated = await reidentifyReelById(parsed.data.id, "admin");
    if (!updated) {
      return NextResponse.json({ error: "Reel video not found." }, { status: 404 });
    }
    return NextResponse.json({ video: updated }, { headers: { "Cache-Control": "no-store" } });
  }

  const normalizedLinkedMedia =
    parsed.data.linkedMedia === undefined
      ? undefined
      : parsed.data.linkedMedia === null
        ? null
        : {
            ...parsed.data.linkedMedia,
            href: buildCanonicalMediaHref(
              parsed.data.linkedMedia.mediaType,
              parsed.data.linkedMedia.movieId,
            ),
            watchNowUrl: buildCanonicalMediaHref(
              parsed.data.linkedMedia.mediaType,
              parsed.data.linkedMedia.movieId,
            ),
            downloadUrl: parsed.data.linkedMedia.downloadUrl ?? null,
          };

  const inferredAction: AdminDecisionRecord["action"] =
    parsed.data.action ??
    (parsed.data.reviewStatus === "published"
      ? "publish"
      : parsed.data.reviewStatus === "approved"
        ? "approve"
        : parsed.data.reviewStatus === "rejected"
          ? "reject"
          : parsed.data.reviewStatus === "duplicate"
            ? "flag_duplicate"
            : parsed.data.linkedMedia !== undefined
              ? "update_match"
              : parsed.data.rightsStatus !== undefined
                ? "verify_rights"
                : parsed.data.genreSlugs !== undefined
                  ? "update_genres"
                  : "unpublish");

  try {
    const updated = await updateShortVideo(parsed.data.id, {
      reviewStatus: parsed.data.reviewStatus as ReviewStatus | undefined,
      rightsStatus: parsed.data.rightsStatus as RightsStatus | undefined,
      rightsBasis: parsed.data.rightsBasis,
      rightsExpiresAt: parsed.data.rightsExpiresAt,
      title: parsed.data.title,
      caption: parsed.data.caption,
      status: parsed.data.status,
      genreSlugs: parsed.data.genreSlugs as ReelGenreTag[] | undefined,
      linkedMedia: normalizedLinkedMedia,
      adminAction: {
        action: inferredAction,
        actor: "admin",
        note: parsed.data.adminNote ?? null,
      },
    });
    if (!updated) {
      return NextResponse.json({ error: "Reel video not found." }, { status: 404 });
    }
    return NextResponse.json({ video: updated }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if ((err as Error).message === "RIGHTS_REQUIRED_BEFORE_PUBLISH") {
      return NextResponse.json(
        {
          error:
            "Cannot publish before verifying unexpired usage rights (must be authorized_host or official_embed_only).",
        },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: "Unable to update Reel." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`admin-reels-write:${clientId}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!reelIdSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid reel identifier." }, { status: 400 });
  }

  const deleted = await deleteShortVideo(id);
  if (!deleted) {
    return NextResponse.json({ error: "Reel video not found." }, { status: 404 });
  }
  return NextResponse.json({ deleted: true }, { headers: { "Cache-Control": "no-store" } });
}
