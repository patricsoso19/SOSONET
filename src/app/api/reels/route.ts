import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/auth/session";
import { getReelsFeed } from "@/lib/reels/feed";
import { getShortVideoStorageDiagnostics } from "@/lib/reels/videos-store";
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
  const excludedIds = new Set(
    (request.nextUrl.searchParams.get("exclude") ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter((id) => /^[a-zA-Z0-9_-]{2,80}$/.test(id))
      .slice(0, 500),
  );

  try {
    const [reels, storageStatus] = await Promise.all([
      getReelsFeed(genre, user?.id ?? clientId, excludedIds),
      getShortVideoStorageDiagnostics(),
    ]);
    return NextResponse.json(
      {
        genre,
        genres: REEL_GENRES.map(({ slug, label }) => ({ slug, label })),
        reels,
        hasMore: reels.length === 100,
        storageStatus,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      {
        error: "Unable to load Reels feed right now.",
        genre,
        genres: REEL_GENRES.map(({ slug, label }) => ({ slug, label })),
        reels: [],
        hasMore: false,
        storageStatus: await getShortVideoStorageDiagnostics(),
      },
      { status: 500 },
    );
  }
}
