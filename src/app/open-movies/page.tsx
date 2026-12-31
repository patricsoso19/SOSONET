import Link from "next/link";
import { listStoredMovieAssets } from "@/lib/movie-library/repository";\nimport type { StoredMovieAsset } from "@/lib/movie-library/types";

export const dynamic = "force-dynamic";

export default async function OpenMoviesPage() {
  let movies: StoredMovieAsset[] = [];
  let unavailable = false;
  try { movies = await listStoredMovieAssets(200); } catch { unavailable = true; }
  return (
    <main className="mx-auto w-full max-w-7xl space-y-7 px-4 py-8 sm:px-6">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">SosoNet verified library</p>
        <h1 className="font-display text-3xl font-bold text-text sm:text-4xl">Open & licensed movies</h1>
        <p className="max-w-2xl text-sm text-text-muted">Full-length movies whose source licence and stored video file have been checked.</p>
      </header>
      {unavailable ? (
        <p className="rounded-xl border border-border bg-surface p-5 text-sm text-text-muted">The movie library database is not configured or is temporarily unavailable.</p>
      ) : movies.length === 0 ? (
        <p className="rounded-xl border border-border bg-surface p-5 text-sm text-text-muted">No verified full movie files have been ingested yet. Discover and ingest licensed films from the authenticated admin movie-library endpoint after configuring storage.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {movies.map((movie) => (
            <article key={movie.id} className="space-y-3 rounded-2xl border border-border bg-surface p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-text">{movie.title}</h2>
                <span className="shrink-0 rounded-full border border-emerald-500/30 px-2 py-1 text-[10px] font-bold uppercase text-emerald-500">Verified</span>
              </div>
              <p className="text-xs text-text-muted">{(movie.sizeBytes / (1024 * 1024)).toFixed(1)} MB · {movie.mimeType}</p>
              <p className="text-xs text-text-muted">Licence: {movie.licenseKind.replaceAll("_", " ")}</p>
              <div className="flex flex-wrap gap-3 text-sm font-semibold">
                <Link className="text-accent hover:underline" href={`/movie/ia-${movie.sourceId}`}>Watch movie</Link>
                <a className="text-accent hover:underline" href={movie.downloadUrl} download>Download</a>
                <a className="text-text-muted hover:underline" href={movie.sourcePageUrl} target="_blank" rel="noopener noreferrer">Source</a>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
