import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdminRequestAuthenticated } from "@/lib/catalog/auth";
import { getSourceEnabledMap, setSourceEnabled } from "@/lib/reels/discovery/sources-config";
import { getIntegrationStatuses } from "@/lib/reels/discovery/sources";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";

export const dynamic = "force-dynamic";

const toggleSchema = z.object({
  platform: z.enum([
    "youtube_shorts_api",
    "tiktok_official_api",
    "instagram_graph_api",
    "facebook_video_api",
    "licensed_provider",
    "creator_upload",
    "admin_curated",
  ]),
  enabled: z.boolean(),
});

export async function GET(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }
  const [enabledMap, integrations] = await Promise.all([
    getSourceEnabledMap(),
    Promise.resolve(getIntegrationStatuses()),
  ]);
  return NextResponse.json(
    { enabledMap, integrations },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`admin-reels-sources:${clientId}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid source toggle payload." }, { status: 400 });
  }

  const enabledMap = await setSourceEnabled(parsed.data.platform, parsed.data.enabled);
  return NextResponse.json({ enabledMap }, { headers: { "Cache-Control": "no-store" } });
}
