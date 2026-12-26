import { NextRequest, NextResponse } from "next/server";
import { getReelsViewerContext, setReelsViewerCookie } from "@/lib/reels/viewer";
import { getRequestUser } from "@/lib/auth/session";
import { getReelsFeed } from "@/lib/reels/feed";
import { normalizeReelGenre, REEL_GENRES } from "@/lib/reels/types";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";
import { z } from "zod";
import { reelIdSchema } from "@/lib/reels/types";

export const dynamic = "force-dynamic";

const paginationSchema = z.object({
  genre: z.enum([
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
  ]).default("all"),
  excludeIds: z.array(reelIdSchema).max(2000).default([]),
});

export async function GET(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`reels-feed:${clientId}`, 90, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429 },
    );
  }

  const rawGenre = request.nextUrl.searchParams.get("genre");
  const genre = normalizeReelGenre(rawGenre);
  const user = await getRequestUser(request);
  const viewer = getReelsViewerContext(request, user?.id ?? null);

  try {
    const reels = await getReelsFeed(genre, viewer.viewerId);
    const response = NextResponse.json(
      {
        genre,
        genres: REEL_GENRES.map(({ slug, label }) => ({ slug, label })),
        reels,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
    setReelsViewerCookie(response, viewer.cookieValue);
    return response;
  } catch {
    return NextResponse.json(
      {
        error: "Unable to load Reels feed right now.",
        genre,
        genres: REEL_GENRES.map(({ slug, label }) => ({ slug, label })),
        reels: [],
      },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`reels-feed-page:${clientId}`, 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many feed requests. Please slow down." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid feed pagination request." }, { status: 400 });
  }

  const parsed = paginationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid feed pagination parameters." }, { status: 400 });
  }

  const user = await getRequestUser(request);
  const viewer = getReelsViewerContext(request, user?.id ?? null);
  try {
    const reels = await getReelsFeed(parsed.data.genre, viewer.viewerId, new Set(parsed.data.excludeIds));
    const response = NextResponse.json(
      {
        genre: parsed.data.genre,
        genres: REEL_GENRES.map(({ slug, label }) => ({ slug, label })),
        reels,
        hasMore: reels.length > 0,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
    setReelsViewerCookie(response, viewer.cookieValue);
    return response;
  } catch {
    return NextResponse.json(
      { error: "Unable to load more Reels right now.", reels: [] },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
