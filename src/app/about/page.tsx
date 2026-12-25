import type { Metadata } from "next";
import { ShieldCheck, Database, Sparkles } from "lucide-react";

export const metadata: Metadata = {
  title: "About & Attribution",
  description: "Learn about SosoNet architecture, security model, and TMDB data attribution.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-10 py-6">
      <header className="space-y-3">
        <h1 className="font-display text-3xl font-bold tracking-tight text-text sm:text-4xl">
          About SosoNet
        </h1>
        <p className="text-base leading-relaxed text-text-muted">
          SosoNet is a fast, modern movie and TV discovery platform designed for exploring curated
          catalogs, official trailers, and cast filmographies across smartphones, tablets, desktops,
          and Smart TVs.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-surface p-5 space-y-2">
          <Sparkles className="h-5 w-5 text-accent" />
          <h2 className="font-semibold text-text">Clean Discovery</h2>
          <p className="text-xs leading-relaxed text-text-muted">
            Focused, responsive editorial experience without clutter or distractions.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5 space-y-2">
          <ShieldCheck className="h-5 w-5 text-accent" />
          <h2 className="font-semibold text-text">Server-Side Security</h2>
          <p className="text-xs leading-relaxed text-text-muted">
            API credentials never leave the server; all inputs and responses are strictly validated.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5 space-y-2">
          <Database className="h-5 w-5 text-accent" />
          <h2 className="font-semibold text-text">Extensible Data</h2>
          <p className="text-xs leading-relaxed text-text-muted">
            Normalized adapter layer keeps UI independent from upstream metadata providers.
          </p>
        </div>
      </div>

      <section className="rounded-3xl border border-border bg-surface p-6 space-y-3">
        <h2 className="font-display text-xl font-bold text-text">Data Attribution & Policy</h2>
        <p className="text-sm leading-relaxed text-text-muted">
          This product uses the{" "}
          <a
            href="https://www.themoviedb.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-accent hover:underline"
          >
            TMDB API
          </a>{" "}
          but is not endorsed or certified by TMDB.
        </p>
        <p className="text-sm leading-relaxed text-text-muted">
          SosoNet provides discovery metadata and official trailers embedded via privacy-enhanced
          YouTube embeds, with verified Watch Now and Download actions shown as they become
          available.
        </p>
      </section>
    </div>
  );
}
