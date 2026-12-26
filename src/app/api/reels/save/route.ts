import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRequestUser } from "@/lib/auth/session";
import { buildCanonicalMediaHref, isSafeInternalMediaHref, reelIdSchema } from "@/lib/reels/types";
import { toggleSavedReel } from "@/lib/reels/store";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";

export const dynamic = "force-dynamic";

const saveSchema = z.object({
  id: reelIdSchema,
  movieId: z.number().int().nonnegative().default(0),
  mediaType: z.enum(["movie", "tv"]).default("movie"),
  title: z.string().trim().min(1).max(240),
  year: z.string().trim().max(12).default("TBA"),
  rating: z.number().min(0).max(10).default(0),
  posterPath: z.string().max(400).nullable().default(null),
  backdropPath: z.string().max(400).nullable().default(null),
  href: z.string().trim().min(1).max(240),
});

export async function POST(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`reels-save:${clientId}`, 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to save Reels to your account." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = saveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid reel payload." }, { status: 400 });
  }

  const rawHref = parsed.data.href.trim();
  const safeHref = isSafeInternalMediaHref(rawHref)
    ? rawHref
    : parsed.data.movieId > 0
      ? buildCanonicalMediaHref(parsed.data.mediaType, parsed.data.movieId)
      : "/reels";
  const result = await toggleSavedReel(user.id, { ...parsed.data, href: safeHref });
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
