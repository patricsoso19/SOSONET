import { NextRequest, NextResponse } from "next/server";
import { getReelsViewerContext, setReelsViewerCookie } from "@/lib/reels/viewer";
import { getRequestUser } from "@/lib/auth/session";
import { getReelsFeed } from "@/lib/reels/feed";
import { normalizeReelGenre, REEL_GENRES } from "@/lib/reels/types";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";

export const dynamic = "force-dynamic";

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
