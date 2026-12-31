"use client";

export default function TranslatedMoviesError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-border bg-surface px-5 py-14 text-center">
      <h1 className="font-display text-xl font-bold text-text">Imeshindikana kupakia katalogi</h1>
      <p className="mt-2 text-sm text-text-muted">Tafadhali jaribu tena.</p>
      <button type="button" onClick={() => reset()} className="mt-4 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-contrast">Jaribu tena</button>
    </div>
  );
}
