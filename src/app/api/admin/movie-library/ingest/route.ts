import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdminRequestAuthenticated } from "@/lib/catalog/auth";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";
import { discoverInternetArchiveMovies } from "@/lib/movie-library/internet-archive";
import { storeAuthorizedMovie } from "@/lib/movie-library/storage";
import { findStoredMovieAsset, getMovieLibraryCounts, saveStoredMovieAsset } from "@/lib/movie-library/repository";

export const dynamic = "force-dynamic";
export const maxDuration = 900;

const requestSchema = z.object({
  action: z.enum(["discover", "ingest"]).default("discover"),
  query: z.string().trim().min(2).max(100).default("feature film"),
  page: z.number().int().min(1).max(10_000).default(1),
  rows: z.number().int().min(1).max(10).default(5),
  sourceId: z.string().regex(/^[a-zA-Z0-9._-]{1,160}$/).optional(),
});

export async function GET(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  try {
    const counts = await getMovieLibraryCounts();
    return NextResponse.json({ storageConfigured: true, ...counts }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ storageConfigured: false, error: error instanceof Error ? error.message : "Storage unavailable" }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  const rate = checkRateLimit(`movie-ingest:${getClientIdentifier(request.headers)}`, 3, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Ingestion rate limit reached." }, { status: 429 });

  const parsed = requestSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid ingestion request.", details: parsed.error.flatten().fieldErrors }, { status: 400 });

  try {
    const result = await discoverInternetArchiveMovies({ query: parsed.data.query, page: parsed.data.page, rows: parsed.data.rows });
    if (parsed.data.action === "discover") {
      return NextResponse.json({
        action: "discover", page: result.page, totalSourceResults: result.total,
        discovered: result.movies.length,
        eligible: result.movies.length,
        movies: result.movies.map(({ files, ...movie }) => ({
          ...movie, availableVideoFiles: files.length,
          bestFile: files[0] ? { name: files[0].name, format: files[0].format, sizeBytes: files[0].sizeBytes, runtimeSeconds: files[0].durationSeconds } : null,
        })),
      }, { headers: { "Cache-Control": "no-store" } });
    }

    const candidates = parsed.data.sourceId
      ? result.movies.filter((movie) => movie.sourceId === parsed.data.sourceId)
      : result.movies;
    if (!candidates.length) return NextResponse.json({ error: "No eligible licensed full-length movie found on this page." }, { status: 404 });

    const report = { discovered: result.movies.length, eligible: candidates.length, acquired: 0, verified: 0, failed: 0, skippedDuplicates: 0, errors: [] as Array<{ sourceId: string; reason: string }> };
    for (const movie of candidates) {
      try {
        const existing = await findStoredMovieAsset(movie.sourceId);
        if (existing) { report.skippedDuplicates += 1; continue; }
        const file = movie.files[0];
        if (!file) continue;
        const asset = await storeAuthorizedMovie(movie, file);
        await saveStoredMovieAsset(asset);
        report.acquired += 1;
        report.verified += 1;
      } catch (error) {
        report.failed += 1;
        report.errors.push({ sourceId: movie.sourceId, reason: error instanceof Error ? error.message : "Unknown ingestion failure" });
      }
    }
    return NextResponse.json({ action: "ingest", report, library: await getMovieLibraryCounts() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Movie ingestion failed." }, { status: 502 });
  }
}
