import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/auth/session";
import { getMediaProvider, type MediaSummary } from "@/lib/media-provider";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const provider = getMediaProvider();
  if (!provider.isConfigured()) {
    return NextResponse.json(
      {
        recommended: [],
        becauseYouWatched: null,
        continueWatching: user.history.filter(
          (i) => !i.completed && (i.progressPercent ?? 0) > 0 && (i.progressPercent ?? 0) < 95,
        ),
        watchlist: user.watchlist,
        history: user.history.slice(0, 12),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const excludeKeys = new Set([
    ...user.history.map((i) => `${i.mediaType}-${i.id}`),
    ...user.favorites.map((i) => `${i.mediaType}-${i.id}`),
  ]);

  let recommended: MediaSummary[] = [];
  let becauseYouWatched: { title: string; items: MediaSummary[] } | null = null;

  try {
    const genreParam =
      user.preferences.favoriteGenres.length > 0
        ? user.preferences.favoriteGenres.slice(0, 3).join("|")
        : undefined;
    const langParam = user.preferences.preferredLanguages[0];

    const [movieRecs, tvRecs] = await Promise.allSettled([
      provider.discover({
        type: "movie",
        genre: genreParam,
        language: langParam && langParam !== "en" ? langParam : undefined,
        sortBy: "popularity.desc",
        page: 1,
      }),
      provider.discover({
        type: "tv",
        originCountry: user.preferences.preferredCategories.includes("k-drama")
          ? "KR"
          : undefined,
        sortBy: "popularity.desc",
        page: 1,
      }),
    ]);

    const pool: MediaSummary[] = [];
    if (movieRecs.status === "fulfilled") pool.push(...movieRecs.value.results);
    if (tvRecs.status === "fulfilled") pool.push(...tvRecs.value.results);

    recommended = pool
      .filter((item) => !excludeKeys.has(`${item.mediaType}-${item.id}`))
      .slice(0, 14);

    // "Because You Watched..." from most recent history or favorite entry
    const seed = user.history[0] ?? user.favorites[0] ?? null;
    if (seed) {
      if (seed.mediaType === "movie") {
        const detail = await provider.getMovieDetail(seed.id);
        const similar = (detail.recommendations.length > 0 ? detail.recommendations : detail.similar)
          .filter((item) => !excludeKeys.has(`${item.mediaType}-${item.id}`))
          .slice(0, 12);
        if (similar.length > 0) {
          becauseYouWatched = { title: seed.title, items: similar };
        }
      } else {
        const detail = await provider.getTvDetail(seed.id);
        const similar = (detail.recommendations.length > 0 ? detail.recommendations : detail.similar)
          .filter((item) => !excludeKeys.has(`${item.mediaType}-${item.id}`))
          .slice(0, 12);
        if (similar.length > 0) {
          becauseYouWatched = { title: seed.title, items: similar };
        }
      }
    }
  } catch {
    // Gracefully return local account lists if TMDB is unreachable
  }

  return NextResponse.json(
    {
      recommended,
      becauseYouWatched,
      continueWatching: user.history.filter(
        (i) => !i.completed && (i.progressPercent ?? 0) > 0 && (i.progressPercent ?? 0) < 95,
      ),
      watchlist: user.watchlist,
      history: user.history.slice(0, 12),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
