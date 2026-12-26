import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRequestUser } from "@/lib/auth/session";
import { getReelsViewerContext, setReelsViewerCookie } from "@/lib/reels/viewer";
import { recordReelAnalyticsEvent } from "@/lib/reels/discovery/analytics";
import { reelIdSchema } from "@/lib/reels/types";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";

export const dynamic = "force-dynamic";

const eventSchema = z.object({
  reelId: reelIdSchema,
  event: z.enum(["view", "watch_now_click", "download_click", "playback_error"]),
});

export async function POST(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`reels-events:${clientId}`, 120, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many events." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid event payload." }, { status: 400 });
  }

  const user = await getRequestUser(request);
  const viewer = getReelsViewerContext(request, user?.id ?? null);
  await recordReelAnalyticsEvent({
    reelId: parsed.data.reelId,
    event: parsed.data.event,
    viewerId: viewer.viewerId,
  });

  const response = NextResponse.json({ ok: true });
  setReelsViewerCookie(response, viewer.cookieValue);
  return response;
}
