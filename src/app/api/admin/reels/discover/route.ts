import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdminRequestAuthenticated } from "@/lib/catalog/auth";
import {
  listDiscoveryJobs,
  retryDiscoveryJob,
  runDiscoveryPipeline,
} from "@/lib/reels/discovery/pipeline";
import { getIntegrationStatuses } from "@/lib/reels/discovery/sources";
import type { SourcePlatform } from "@/lib/reels/discovery/types";
import { getReelsStorageStatus } from "@/lib/reels/storage-adapter";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";

export const dynamic = "force-dynamic";

const retrySchema = z.object({
  action: z.literal("retry"),
  jobId: z
    .string()
    .trim()
    .regex(/^job-[a-zA-Z0-9-]{4,40}$/, "Invalid job identifier."),
});

const discoverSchema = z.object({
  query: z.string().trim().min(2).max(100),
  genreFilter: z
    .enum([
      "all",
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
    ])
    .default("all"),
  platforms: z
    .array(
      z.enum([
        "youtube_shorts_api",
        "tiktok_official_api",
        "instagram_graph_api",
        "facebook_video_api",
        "licensed_provider",
      ]),
    )
    .min(1)
    .max(5)
    .default(["youtube_shorts_api"]),
  autoPublishEnabled: z.boolean().default(false),
  maxResultsPerPlatform: z.number().int().min(1).max(15).default(8),
});

function isAuthorizedCron(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || secret.length < 16) return false;
  const auth = request.headers.get("authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return false;
  const provided = auth.slice(7);
  if (provided.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(provided), Buffer.from(secret));
}

export async function GET(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }
  const [jobs, integrations] = await Promise.all([
    listDiscoveryJobs(30),
    Promise.resolve(getIntegrationStatuses()),
  ]);
  return NextResponse.json(
    { jobs, integrations, storageStatus: getReelsStorageStatus() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  const cronAllowed = isAuthorizedCron(request);
  const adminAllowed = isAdminRequestAuthenticated(request);
  if (!cronAllowed && !adminAllowed) {
    return NextResponse.json(
      { error: "Admin authentication or valid CRON_SECRET required." },
      { status: 401 },
    );
  }

  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(
    cronAllowed && !adminAllowed ? `reels-cron:${clientId}` : `reels-discover:${clientId}`,
    10,
    60_000,
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Discovery rate limit reached. Please wait a minute before retrying." },
      { status: 429 },
    );
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = { query: "popular movie scene" };
  }

  const maybeRetry = retrySchema.safeParse(body);
  if (maybeRetry.success) {
    const retried = await retryDiscoveryJob(maybeRetry.data.jobId);
    if (!retried.ok) {
      const status =
        retried.reason === "not_found" ? 404 : retried.reason === "max_retries" ? 409 : 400;
      const msg =
        retried.reason === "not_found"
          ? "Discovery job not found."
          : retried.reason === "max_retries"
            ? "Maximum retry limit reached for this job."
            : "Only failed or partial jobs can be retried.";
      return NextResponse.json({ error: msg }, { status });
    }
    return NextResponse.json({ job: retried.job }, { headers: { "Cache-Control": "no-store" } });
  }

  const parsed = discoverSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid discovery configuration.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const job = await runDiscoveryPipeline({
    trigger: cronAllowed && !adminAllowed ? "scheduled" : "manual",
    query: parsed.data.query,
    genreFilter: parsed.data.genreFilter,
    platforms: parsed.data.platforms as SourcePlatform[],
    autoPublishEnabled: parsed.data.autoPublishEnabled,
    maxResultsPerPlatform: parsed.data.maxResultsPerPlatform,
  });

  return NextResponse.json({ job }, { headers: { "Cache-Control": "no-store" } });
}
