import { NextRequest, NextResponse } from "next/server";
import { isAdminRequestAuthenticated } from "@/lib/catalog/auth";
import { buildImageUrl, formatYear } from "@/lib/format";
import { getMediaProvider, MediaProviderError } from "@/lib/media-provider";
import { mediaTypeSchema, parsePositiveInt } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const provider = getMediaProvider();
  if (!provider.isConfigured()) {
    return NextResponse.json({ error: "TMDB API is not configured." }, { status: 503 });
  }

  const sp = request.nextUrl.searchParams;
  const rawId = sp.get("id");
  const rawType = sp.get("type") ?? "movie";
  const parsedType = mediaTypeSchema.safeParse(rawType);

  if (!parsedType.success) {
    return NextResponse.json({ error: "Invalid media type." }, { status: 400 });
  }

  try {
    if (rawId) {
      const numericId = parsePositiveInt(rawId);
      if (!numericId) {
        return NextResponse.json({ error: "Invalid TMDB ID." }, { status: 400 });
      }

      if (parsedType.data === "movie") {
        const movie = await provider.getMovieDetail(numericId);
        return NextResponse.json({
          item: {
            tmdbId: movie.id,
            title: movie.title,
            mediaType: "movie",
            category: movie.originalLanguage === "ko" ? "k-drama" : "movie",
            releaseYear: Number.parseInt(formatYear(movie.releaseDate), 10) || 2026,
            releaseDate: movie.releaseDate,
            genres: movie.genres.map((g) => g.name),
            genreIds: movie.genres.map((g) => g.id),
            posterUrl: buildImageUrl(movie.posterPath, "w500"),
            backdropUrl: buildImageUrl(movie.backdropPath, "original"),
            overview: movie.overview,
            trailerUrl: movie.videos[0] ? `https://www.youtube.com/watch?v=${movie.videos[0].key}` : null,
            cast: movie.cast.slice(0, 12).map((c) => ({ name: c.name, role: c.role })),
            productionCountry: movie.productionCountries.join(", ") || null,
            rating: movie.rating,
          },
        });
      }

      const show = await provider.getTvDetail(numericId);
      return NextResponse.json({
        item: {
          tmdbId: show.id,
          title: show.title,
          mediaType: "tv",
          category: show.originalLanguage === "ko" ? "k-drama" : "tv",
          releaseYear: Number.parseInt(formatYear(show.releaseDate), 10) || 2026,
          releaseDate: show.releaseDate,
          genres: show.genres.map((g) => g.name),
          genreIds: show.genres.map((g) => g.id),
          posterUrl: buildImageUrl(show.posterPath, "w500"),
          backdropUrl: buildImageUrl(show.backdropPath, "original"),
          overview: show.overview,
          trailerUrl: show.videos[0] ? `https://www.youtube.com/watch?v=${show.videos[0].key}` : null,
          cast: show.cast.slice(0, 12).map((c) => ({ name: c.name, role: c.role })),
          productionCountry: show.productionCountries.join(", ") || null,
          rating: show.rating,
        },
      });
    }

    const q = (sp.get("q") ?? "").trim();
    if (q.length < 2) {
      return NextResponse.json({ results: [] });
    }

    const results = await provider.searchByType(parsedType.data, q, 1);
    return NextResponse.json({ results: results.results.slice(0, 8) });
  } catch (error) {
    if (error instanceof MediaProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "TMDB lookup failed." }, { status: 500 });
  }
}
