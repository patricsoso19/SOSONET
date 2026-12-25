import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRequestUser } from "@/lib/auth/session";
import { reelIdSchema } from "@/lib/reels/types";
import { toggleReelLike } from "@/lib/reels/store";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";

export const dynamic = "force-dynamic";

const likeSchema = z.object({
  reelId: reelIdSchema,
  forceLike: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`reels-like:${clientId}`, 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to save your likes across devices." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = likeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid reel identifier." }, { status: 400 });
  }

  const result = await toggleReelLike(parsed.data.reelId, user.id, parsed.data.forceLike);
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
