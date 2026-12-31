import type { Metadata } from "next";
import { TranslatedMoviesBrowser } from "@/components/media/TranslatedMoviesBrowser";
import { getTranslatedMovies } from "@/lib/translated-movies";

export const metadata: Metadata = {
  title: "Movies za Kutafsiriwa",
  description: "Tazama na tafuta katalogi ya movies za kutafsiriwa ndani ya SosoNet.",
};

export default function TranslatedMoviesPage() {
  const movies = getTranslatedMovies();
  if (!movies.length) {
    return (
      <div className="rounded-2xl border border-border bg-surface px-5 py-14 text-center">
        <h1 className="font-display text-xl font-bold text-text">Katalogi haipatikani kwa sasa</h1>
        <p className="mt-2 text-sm text-text-muted">Tafadhali jaribu tena baadaye.</p>
      </div>
    );
  }
  return <TranslatedMoviesBrowser />;
}
